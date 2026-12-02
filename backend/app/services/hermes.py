"""Reading a photographed devotional through OpenRouter: each account brings its own API key; the model is the
server's (``NEXDIARY_HERMES_MODEL``, Gemini 3.8 Flash), the same for everybody. (The names in the code still say
"hermes", after the service this started with: the API is the same OpenAI-style one.)

* **The person's own access.** The key is sealed with the server's secret for this account (``HermesAccess``),
  never shown again and never logged; the address is the operator's (``NEXDIARY_HERMES_URL``, https only), so no
  account can point the server at another host.
* **Only on a press of a button**, and only the one photo asked for, of the person asking: the picture is read from
  the sealed store, made smaller (at most ``MAX_SIDE`` pixels, JPEG without metadata) and sent as an OpenAI-style
  ``image_url``. Nothing else goes along: no name, no date, no other entry.
* **The answer is a suggestion**: a transcription with the kind of entry and the reference the model saw, which the
  person reads and changes before saving it as an entry.
"""

from __future__ import annotations

import base64
import io
import json
import logging
import re
import threading
import time
from datetime import UTC, date, datetime, timedelta
from typing import Any
from urllib.parse import urlsplit

import httpx
from PIL import Image
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..errors import error
from ..models import HermesAccess, PhotoReading
from ..security import decrypt_secret, encrypt_secret
from . import diary, photos, pictures

logger = logging.getLogger("nexdiary.hermes")

#: The longest side of the picture sent: enough for handwriting, small enough for a quick request.
MAX_SIDE = 1600
#: The whole request, the answer read included: a vision model on a long page takes a while.
SECONDS = 120.0
#: The answer's room: the model thinks first (in its own channel, see ``_ask``), and the thinking counts too.
MAX_OUT = 12_000
#: How hard the model thinks before it answers: a page of handwriting needs little.
REASONING_EFFORT = "low"
#: The form the answer must have (structured output): no prose around it, nothing missing.
ANSWER_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "kind": {"type": "string", "enum": ["bible", "prayer", "sermon"]},
        "reference": {"type": "string"},
        "date": {"type": "string"},
        "text": {"type": "string"},
    },
    "required": ["kind", "reference", "date", "text"],
    "additionalProperties": False,
}
#: How much of a service's own words about an error the person sees.
SAID_CHARS = 300
#: One reading per person at a time.
_busy: set[int] = set()
_lock = threading.Lock()

PROMPT = (
    "You are reading a photo of a personal devotional note: something a person wrote after reading the Bible, after "
    "a time of prayer, or while listening to a sermon. Transcribe exactly what is written or printed in the picture, "
    "in its own language, keeping the line breaks that matter and leaving out nothing. Do not add commentary, do not "
    "correct the theology, do not invent words you cannot read: mark an unreadable word with [?].\n\n"
    "Answer with JSON only, no code fence, in this form:\n"
    '{"kind": "bible" | "prayer" | "sermon", "reference": "...", "date": "...", "text": "..."}\n'
    '"kind": "bible" for notes on a Bible passage, "prayer" for a prayer or prayer list, "sermon" for notes on '
    "preaching. \"reference\": the Bible passage (e.g. \"John 3:16-21\"), or for a sermon the preacher and title as "
    'written; an empty string when the picture names none. "date": the date written on the page (of the reading or '
    'the sermon) as YYYY-MM-DD, or an empty string when the picture shows none. A date with slashes or dots is '
    "written day first, then month, then year (08/11/26 is 8 November 2026, 2026-11-08); a two-digit year is "
    '20YY. Decide at once and do not discuss it. "text": the transcription, without the passage and the date '
    "when they stand apart as a heading.\n\nThink in your reasoning, never in the answer: the answer is the JSON "
    "object and nothing else."
)


def _key_context(account_id: int) -> str:
    return f"hermes:{account_id}"


def base_url() -> str:
    url = get_settings().hermes_url.strip().rstrip("/")
    parts = urlsplit(url)
    if parts.scheme != "https" or not parts.hostname:
        raise error("hermes_unavailable", "The Hermes address of this server is not an https address.", 503)
    return url


def _row(db: Session, account_id: int) -> HermesAccess | None:
    return db.scalar(select(HermesAccess).where(HermesAccess.account_id == account_id))


def model() -> str:
    """The model that reads the photos: the server's, the same for everybody."""
    return get_settings().hermes_model.strip()


def view(db: Session, account_id: int) -> dict[str, Any]:
    """What the person may see of their access: whether a key is set, the model and the host. Never the key."""
    row = _row(db, account_id)
    return {"key_set": bool(row and row.key_enc), "model": model(), "to": urlsplit(base_url()).hostname}


def save(db: Session, account_id: int, *, key: str | None) -> dict[str, Any]:
    """``key``: a new key (empty: forget it; left out: keep it)."""
    row = _row(db, account_id)
    if row is None:
        row = HermesAccess(account_id=account_id, model="", key_enc="", updated_at=datetime.now(UTC))
        db.add(row)
    if key is not None:
        key = key.strip()
        if any(ord(c) < 33 or ord(c) > 126 for c in key):
            raise error("invalid_input", "The input is not valid.", 422, fields=["key"])
        row.key_enc = encrypt_secret(key, _key_context(account_id)) if key else ""
    row.updated_at = datetime.now(UTC)
    db.commit()
    return view(db, account_id)


def forget(db: Session, account_id: int) -> None:
    row = _row(db, account_id)
    if row is not None:
        db.delete(row)
        db.commit()


def _key(db: Session, account_id: int, given: str | None = None) -> str:
    if given:
        return given.strip()
    row = _row(db, account_id)
    key = decrypt_secret(row.key_enc, _key_context(account_id)) if row and row.key_enc else ""
    if not key:
        raise error("hermes_no_key", "Add your OpenRouter API key under Settings first.", 409)
    return key


def _said(response: httpx.Response) -> str:
    """The service's own words about an error, short, for the person."""
    try:
        body = response.json()
        message = body.get("error", {}).get("message") if isinstance(body.get("error"), dict) else body.get("error")
        message = message or body.get("message") or body.get("detail") or ""
    except (ValueError, AttributeError):
        message = ""
    return str(message)[:SAID_CHARS]


def _refused(response: httpx.Response) -> Exception:
    said = _said(response)
    logger.info("Hermes answered %s", response.status_code)
    if response.status_code == 402:
        return error("hermes_no_credit", "OpenRouter has no credit left on this key.", 502, said=said)
    if response.status_code in (401, 403):
        return error("hermes_key_refused", "Hermes did not accept the API token.", 502, said=said)
    if response.status_code == 429:
        return error("hermes_busy", "Hermes asks to wait a moment (too many requests or no credit left).", 502,
                     said=said)
    return error("hermes_failed", "Hermes could not answer.", 502, said=said, status=response.status_code)


def _picture(data: bytes) -> str:
    """The photo as a JPEG data URL, at most ``MAX_SIDE`` on its longest side, without metadata."""
    with Image.open(io.BytesIO(data)) as image:
        image = image.convert("RGB")
        image.thumbnail((MAX_SIDE, MAX_SIDE))
        out = io.BytesIO()
        image.save(out, "JPEG", quality=85)
    return "data:image/jpeg;base64," + base64.b64encode(out.getvalue()).decode("ascii")


_FENCE = re.compile(r"^```(?:json)?\s*|\s*```$", re.IGNORECASE)


def _reading(answer: str) -> dict[str, str]:
    """The model's JSON (in a code fence or not); anything else is ``hermes_failed``, never the words as the text."""
    cleaned = _FENCE.sub("", answer.strip())
    start, end = cleaned.find("{"), cleaned.rfind("}")
    parsed: Any = None
    if start != -1 and end > start:
        try:
            parsed = json.loads(cleaned[start:end + 1])
        except ValueError:
            parsed = None
    if not isinstance(parsed, dict):
        # Never the model's words as the entry: what is no answer of the form asked for (a model thinking aloud, an
        # answer cut off) would fill the page with something that is not the page.
        raise error("hermes_failed", "The photo could not be read.", 502, said="", status=200)
    kind = parsed.get("kind") if parsed.get("kind") in diary.KINDS else ""
    reference = str(parsed.get("reference") or "").strip()[:diary.REFERENCE_MAX]
    text = str(parsed.get("text") or "").strip()[:diary.NOTE_MAX]
    return {"kind": kind, "reference": reference, "date": _date_of(parsed.get("date")), "text": text}


def _date_of(value: Any) -> str:
    """The date the model read, as YYYY-MM-DD, or "" when it is none, not a real day, or after tomorrow (a misread
    year; the server says later whether the day may be written)."""
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value.strip()):
        return ""
    try:
        day = date.fromisoformat(value.strip())
    except ValueError:
        return ""
    return day.isoformat() if date(1900, 1, 1) <= day <= datetime.now(UTC).date() + timedelta(days=1) else ""


def _upload_picture(data: bytes) -> str:
    """A photo sent straight from the device (never kept): checked like any upload, turned upright, made smaller and
    sent as a JPEG data URL without metadata."""
    with pictures.opened(data, photos.KINDS) as image:
        image = image.convert("RGB")
        image.thumbnail((MAX_SIDE, MAX_SIDE))
        out = io.BytesIO()
        image.save(out, "JPEG", quality=85)
    return "data:image/jpeg;base64," + base64.b64encode(out.getvalue()).decode("ascii")


def read_photo(db: Session, account_id: int, dek: bytes, photo_id: str) -> dict[str, Any]:
    """Sends one of the person's own photos to Hermes and returns what it read: kind, reference, text."""
    token = _key(db, account_id)
    uid = diary.check_own_photo(db, account_id, photo_id)
    assert uid is not None
    return _ask(db, account_id, token, _picture(photos.read(db, account_id, dek, uid, preview=False)))


def read_upload(db: Session, account_id: int, data: bytes) -> dict[str, Any]:
    """Reads a photo sent straight from the device, which is not kept: the kind, the reference, the date written on
    it, and the text. ``pictures.PictureError`` for what is no photo."""
    token = _key(db, account_id)
    return _ask(db, account_id, token, _upload_picture(data))


def _usage_of(response: httpx.Response) -> dict[str, Any]:
    """The tokens and the cost OpenRouter names for one call (``usage``); what it leaves out is 0, the cost None."""
    try:
        usage = response.json().get("usage") or {}
    except (ValueError, AttributeError):
        usage = {}
    if not isinstance(usage, dict):
        usage = {}

    def whole(value: Any) -> int:
        return value if isinstance(value, int) and not isinstance(value, bool) and value >= 0 else 0

    cost = usage.get("cost")
    return {
        "prompt_tokens": whole(usage.get("prompt_tokens")),
        "completion_tokens": whole(usage.get("completion_tokens")),
        "cost": float(cost) if isinstance(cost, int | float) and not isinstance(cost, bool) and cost >= 0 else None,
    }


def _record(db: Session, account_id: int, reader: str, ok: bool, usage: dict[str, Any], seconds: float) -> None:
    """Counts one call that OpenRouter answered, read or not: it was paid either way."""
    db.add(PhotoReading(account_id=account_id, at=datetime.now(UTC), model=reader[:200], ok=ok,
                        prompt_tokens=usage["prompt_tokens"], completion_tokens=usage["completion_tokens"],
                        cost=usage["cost"], milliseconds=round(seconds * 1000)))
    db.commit()


#: How many calls the page lists, newest first.
USAGE_RECENT = 100


def usage(db: Session, account_id: int) -> dict[str, Any]:
    """The person's photo readings: all of them and this month's (UTC), each count with what it cost, and the newest
    calls one by one."""
    def totals(*where: Any) -> dict[str, Any]:
        row = db.execute(select(func.count(PhotoReading.id), func.coalesce(func.sum(PhotoReading.cost), 0.0),
                                func.coalesce(func.sum(PhotoReading.prompt_tokens + PhotoReading.completion_tokens), 0))
                         .where(PhotoReading.account_id == account_id, *where)).one()
        return {"calls": int(row[0]), "cost": float(row[1]), "tokens": int(row[2])}

    now = datetime.now(UTC)
    month = datetime(now.year, now.month, 1, tzinfo=UTC)
    rows = db.scalars(select(PhotoReading).where(PhotoReading.account_id == account_id)
                      .order_by(PhotoReading.at.desc(), PhotoReading.id.desc()).limit(USAGE_RECENT)).all()
    return {
        "all": totals(),
        "month": totals(PhotoReading.at >= month),
        "recent": [{"at": row.at.isoformat(), "model": row.model, "ok": row.ok, "prompt_tokens": row.prompt_tokens,
                    "completion_tokens": row.completion_tokens, "cost": row.cost,
                    "seconds": round(row.milliseconds / 1000, 1)} for row in rows],
    }


def _ask(db: Session, account_id: int, token: str, picture: str) -> dict[str, Any]:
    """One reading of one picture, with the server's model, one at a time per person. Every call OpenRouter answers
    is counted with its cost (``PhotoReading``); the reading comes back with that cost and how long it took."""
    reader = model()
    if not reader:
        raise error("hermes_unavailable", "No model to read photos is set on this server.", 503)
    with _lock:
        if account_id in _busy:
            raise error("hermes_busy_self", "A photo is being read already.", 429)
        _busy.add(account_id)
    try:
        body = {
            "model": reader,
            "max_tokens": MAX_OUT,
            "messages": [{"role": "user", "content": [
                {"type": "text", "text": PROMPT},
                {"type": "image_url", "image_url": {"url": picture}},
            ]}],
            # The thinking goes into its own channel, and is not sent back; the answer is the JSON alone.
            "reasoning": {"effort": REASONING_EFFORT, "exclude": True},
            "response_format": {"type": "json_schema",
                                "json_schema": {"name": "devotional_page", "strict": True, "schema": ANSWER_SCHEMA}},
            # OpenRouter names the tokens and the cost of the call in its answer.
            "usage": {"include": True},
        }
        started = time.monotonic()
        try:
            response = httpx.post(f"{base_url()}/chat/completions", json=body,
                                  headers={"Authorization": f"Bearer {token}"}, timeout=SECONDS,
                                  follow_redirects=False)
        except httpx.TimeoutException as exc:
            raise error("hermes_timeout", "Hermes took too long to read the photo.", 504) from exc
        except httpx.HTTPError as exc:
            logger.info("Hermes could not be reached: %s", type(exc).__name__)
            raise error("hermes_unreachable", "Hermes could not be reached.", 502) from exc
        if response.status_code != 200:
            raise _refused(response)
        took = time.monotonic() - started
        spent = _usage_of(response)
        ok = False
        try:
            reading = _answer_of(response, reader)
            ok = True
        finally:
            # Paid either way: counted whether the photo was read or not.
            _record(db, account_id, reader, ok, spent, took)
        return {**reading, "cost": spent["cost"], "seconds": round(took, 1)}
    finally:
        with _lock:
            _busy.discard(account_id)


def _answer_of(response: httpx.Response, reader: str) -> dict[str, str]:
    """What the model read, from an answer of OpenRouter; ``hermes_failed`` or ``hermes_nothing`` when it is none."""
    try:
        choice = response.json()["choices"][0]
        answer = choice["message"]["content"]
        if isinstance(answer, list):
            answer = "".join(part.get("text", "") for part in answer if isinstance(part, dict))
    except (ValueError, KeyError, IndexError, TypeError) as exc:
        raise error("hermes_failed", "Hermes could not answer.", 502, said="", status=200) from exc
    finish = choice.get("finish_reason") if isinstance(choice, dict) else None
    logger.info("Hermes read a photo model=%s chars=%d finish=%s", reader, len(answer or ""), finish)
    if finish == "length":
        # Cut off before the answer was whole: whatever stands there is not the page.
        raise error("hermes_failed", "The photo could not be read.", 502, said="", status=200)
    reading = _reading(answer or "")
    if not reading["text"]:
        raise error("hermes_nothing", "Hermes found no text in the photo.", 422)
    return reading
