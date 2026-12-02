"""The devotional journal: entries with a kind and a reference, and reading a photographed entry with Hermes."""

from __future__ import annotations

import io
import json
import uuid
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import select

from app.db import SessionLocal
from app.models import Account, HermesAccess, Note
from app.services import hermes


def entry(client: TestClient, text: str, **extra: Any) -> dict[str, Any]:
    answer = client.post("/api/notes", json={"id": str(uuid.uuid4()), "text": text, **extra})
    assert answer.status_code == 201, answer.text
    return answer.json()


def test_an_entry_keeps_its_kind_and_its_reference_sealed(client: TestClient, account: Account) -> None:
    made = entry(client, "God so loved the world", kind="bible", reference="John 3:16")
    assert made["kind"] == "bible" and made["reference"] == "John 3:16"
    assert client.get("/api/today").json()["notes"][0]["reference"] == "John 3:16"
    with SessionLocal() as db:
        row = db.scalar(select(Note).where(Note.uid == made["id"]))
        assert row is not None and row.kind == "bible"
        assert row.reference_enc is not None and b"John" not in row.reference_enc


def test_an_entry_without_a_kind_is_still_an_entry(client: TestClient, account: Account) -> None:
    made = entry(client, "a thought")
    assert made["kind"] == "" and made["reference"] == ""


def test_a_kind_that_does_not_exist_is_refused(client: TestClient, account: Account) -> None:
    answer = client.post("/api/notes", json={"id": str(uuid.uuid4()), "text": "x", "kind": "poem"})
    assert answer.status_code == 422


def test_kind_and_reference_can_be_changed_and_left_alone(client: TestClient, account: Account) -> None:
    made = entry(client, "notes", kind="sermon", reference="Pastor Ana")
    kept = client.put(f"/api/notes/{made['id']}", json={"text": "notes, more"}).json()
    assert kept["kind"] == "sermon" and kept["reference"] == "Pastor Ana"
    changed = client.put(f"/api/notes/{made['id']}", json={"text": "notes", "kind": "prayer", "reference": ""}).json()
    assert changed["kind"] == "prayer" and changed["reference"] == ""


def test_the_reference_moves_along_with_its_entry(client: TestClient, account: Account) -> None:
    made = entry(client, "psalm", kind="bible", reference="Psalm 23", date="2026-10-01")
    moved = client.post(f"/api/notes/{made['id']}/move", json={"direction": "next"})
    assert moved.status_code == 200, moved.text
    assert moved.json()["date"] == "2026-10-02" and moved.json()["reference"] == "Psalm 23"


def test_the_token_is_never_shown_and_is_sealed(client: TestClient, account: Account) -> None:
    assert client.get("/api/me/hermes").json()["key_set"] is False
    saved = client.put("/api/me/hermes", json={"key": "sk-secret-123"}).json()
    assert saved == {"key_set": True, "model": "google/gemini-3.8-flash", "to": "openrouter.ai"}
    assert "sk-secret" not in json.dumps(client.get("/api/me/hermes").json())
    with SessionLocal() as db:
        row = db.scalar(select(HermesAccess).where(HermesAccess.account_id == account.id))
        assert row is not None and "sk-secret" not in row.key_enc
    assert client.delete("/api/me/hermes").status_code == 204
    assert client.get("/api/me/hermes").json()["key_set"] is False


def _photo(client: TestClient) -> str:
    out = io.BytesIO()
    Image.new("RGB", (64, 48), (200, 180, 150)).save(out, "JPEG")
    answer = client.post("/api/photos", params={"upload_id": str(uuid.uuid4()), "note": "true"},
                         content=out.getvalue(), headers={"Content-Type": "image/jpeg"})
    assert answer.status_code in (200, 201), answer.text
    return answer.json()["id"]


def test_reading_asks_for_a_token_first(client: TestClient, account: Account) -> None:
    photo = _photo(client)
    answer = client.post("/api/hermes/read", json={"photo_id": photo})
    assert answer.status_code == 409 and answer.json()["detail"]["code"] == "hermes_no_key"


def test_a_photo_is_read_into_kind_reference_and_text(client: TestClient, account: Account,
                                                      monkeypatch: pytest.MonkeyPatch) -> None:
    photo = _photo(client)
    client.put("/api/me/hermes", json={"key": "sk-secret-123"})
    sent: dict[str, Any] = {}

    def fake_post(url: str, **kwargs: Any) -> httpx.Response:
        sent["url"], sent["body"], sent["headers"] = url, kwargs["json"], kwargs["headers"]
        content = '```json\n{"kind": "bible", "reference": "Romans 8:28", "text": "All things work together"}\n```'
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(hermes.httpx, "post", fake_post)
    answer = client.post("/api/hermes/read", json={"photo_id": photo})
    assert answer.status_code == 200, answer.text
    read = answer.json()
    assert {key: read[key] for key in ("kind", "reference", "date", "text")} == {
        "kind": "bible", "reference": "Romans 8:28", "date": "", "text": "All things work together"}
    assert read["cost"] is None and isinstance(read["seconds"], float)
    assert sent["url"] == "https://openrouter.ai/api/v1/chat/completions"
    assert sent["headers"]["Authorization"] == "Bearer sk-secret-123"
    assert sent["body"]["model"] == "google/gemini-3.8-flash", "the server's model, the same for everybody"
    image = sent["body"]["messages"][0]["content"][1]["image_url"]["url"]
    assert image.startswith("data:image/jpeg;base64,")


def _jpeg() -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (64, 48), (200, 180, 150)).save(out, "JPEG")
    return out.getvalue()


def test_an_uploaded_photo_is_read_with_its_date_and_is_not_kept(client: TestClient, account: Account,
                                                                 monkeypatch: pytest.MonkeyPatch) -> None:
    client.put("/api/me/hermes", json={"key": "sk-secret-123"})
    sent: dict[str, Any] = {}

    def fake_post(url: str, **kwargs: Any) -> httpx.Response:
        sent["body"] = kwargs["json"]
        content = ('{"kind": "sermon", "reference": "Pastor Ana, Hope", "date": "2026-11-29", '
                   '"text": "Hope does not disappoint"}')
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(hermes.httpx, "post", fake_post)
    before = client.get("/api/photos/storage").json()["count"]
    answer = client.post("/api/hermes/read-upload", content=_jpeg(), headers={"Content-Type": "image/jpeg"})
    assert answer.status_code == 200, answer.text
    read = answer.json()
    assert {key: read[key] for key in ("kind", "reference", "date", "text")} == {
        "kind": "sermon", "reference": "Pastor Ana, Hope", "date": "2026-11-29", "text": "Hope does not disappoint"}
    assert sent["body"]["messages"][0]["content"][1]["image_url"]["url"].startswith("data:image/jpeg;base64,")
    assert client.get("/api/photos/storage").json()["count"] == before, "the photo is only read, never kept"


@pytest.mark.parametrize("said", ["2026-02-30", "30.11.2026", "2999-01-01", 20261130, "yesterday"])
def test_a_date_that_is_no_real_day_or_lies_ahead_is_left_empty(said: Any) -> None:
    content = json.dumps({"kind": "bible", "reference": "", "date": said, "text": "x"})
    assert hermes._reading(content)["date"] == ""


def test_an_upload_that_is_no_photo_is_refused_and_hermes_is_not_asked(client: TestClient, account: Account,
                                                                      monkeypatch: pytest.MonkeyPatch) -> None:
    client.put("/api/me/hermes", json={"key": "k"})
    monkeypatch.setattr(hermes.httpx, "post", lambda *a, **kw: pytest.fail("Hermes was asked"))
    answer = client.post("/api/hermes/read-upload", content=b"%PDF-1.7 not a photo" * 10,
                         headers={"Content-Type": "application/pdf"})
    assert answer.status_code == 422 and answer.json()["detail"]["code"] == "photo_not_a_picture"


def test_an_upload_asks_for_a_token_first(client: TestClient, account: Account) -> None:
    answer = client.post("/api/hermes/read-upload", content=_jpeg(), headers={"Content-Type": "image/jpeg"})
    assert answer.status_code == 409 and answer.json()["detail"]["code"] == "hermes_no_key"


def test_a_refused_token_says_so(client: TestClient, account: Account, monkeypatch: pytest.MonkeyPatch) -> None:
    photo = _photo(client)
    client.put("/api/me/hermes", json={"key": "wrong"})
    monkeypatch.setattr(hermes.httpx, "post",
                        lambda url, **kw: httpx.Response(401, json={"error": {"message": "invalid api key"}}))
    answer = client.post("/api/hermes/read", json={"photo_id": photo})
    assert answer.status_code == 502
    assert answer.json()["detail"]["code"] == "hermes_key_refused"
    assert answer.json()["detail"]["said"] == "invalid api key"


def test_a_model_cannot_be_chosen_any_more(client: TestClient, account: Account) -> None:
    answer = client.put("/api/me/hermes", json={"key": "k", "model": "other/model"})
    assert answer.status_code == 422
    assert client.post("/api/me/hermes/models", json={}).status_code in (404, 405)


def test_a_key_without_credit_says_so(client: TestClient, account: Account, monkeypatch: pytest.MonkeyPatch) -> None:
    client.put("/api/me/hermes", json={"key": "k"})
    monkeypatch.setattr(hermes.httpx, "post",
                        lambda url, **kw: httpx.Response(402, json={"error": {"message": "Insufficient credits"}}))
    answer = client.post("/api/hermes/read-upload", content=_jpeg(), headers={"Content-Type": "image/jpeg"})
    assert answer.status_code == 502 and answer.json()["detail"]["code"] == "hermes_no_credit"


def test_the_answer_is_asked_for_as_json_with_the_thinking_apart(client: TestClient, account: Account,
                                                                  monkeypatch: pytest.MonkeyPatch) -> None:
    client.put("/api/me/hermes", json={"key": "k"})
    sent: dict[str, Any] = {}

    def fake_post(url: str, **kwargs: Any) -> httpx.Response:
        sent["body"] = kwargs["json"]
        content = '{"kind": "bible", "reference": "Isaías 1", "date": "2026-11-08", "text": "É duro ver o Senhor"}'
        return httpx.Response(200, json={"choices": [{"message": {"content": content}, "finish_reason": "stop"}]})

    monkeypatch.setattr(hermes.httpx, "post", fake_post)
    answer = client.post("/api/hermes/read-upload", content=_jpeg(), headers={"Content-Type": "image/jpeg"})
    assert answer.status_code == 200 and answer.json()["date"] == "2026-11-08"
    assert sent["body"]["response_format"]["type"] == "json_schema"
    assert sent["body"]["response_format"]["json_schema"]["schema"]["required"] == ["kind", "reference", "date", "text"]
    assert sent["body"]["reasoning"] == {"effort": "low", "exclude": True}
    assert "day first" in sent["body"]["messages"][0]["content"][0]["text"]


@pytest.mark.parametrize("content, finish", [
    ("24`?\n\nWait! Look at the slash:\n\n08\n\n/\n\n11 or 10? Wait, could it be 08/nov/26?", "stop"),
    ('{"kind": "bible", "reference": "Isaías 1", "date": "2026-11-08", "text": "É duro', "length"),
    ('{"kind": "bible", "reference": "", "date": "", "text": "x"}', "length"),
])
def test_an_answer_thought_aloud_or_cut_off_never_becomes_the_entry(client: TestClient, account: Account,
                                                                    monkeypatch: pytest.MonkeyPatch, content: str,
                                                                    finish: str) -> None:
    client.put("/api/me/hermes", json={"key": "k"})
    monkeypatch.setattr(hermes.httpx, "post", lambda url, **kw: httpx.Response(
        200, json={"choices": [{"message": {"content": content}, "finish_reason": finish}]}))
    answer = client.post("/api/hermes/read-upload", content=_jpeg(), headers={"Content-Type": "image/jpeg"})
    assert answer.status_code == 502 and answer.json()["detail"]["code"] == "hermes_failed"


def _answering(monkeypatch: pytest.MonkeyPatch, content: str, usage: dict[str, Any] | None,
               finish: str = "stop") -> list[dict[str, Any]]:
    sent: list[dict[str, Any]] = []

    def fake_post(url: str, **kwargs: Any) -> httpx.Response:
        sent.append(kwargs["json"])
        body: dict[str, Any] = {"choices": [{"message": {"content": content}, "finish_reason": finish}]}
        if usage is not None:
            body["usage"] = usage
        return httpx.Response(200, json=body)

    monkeypatch.setattr(hermes.httpx, "post", fake_post)
    return sent


GOOD = '{"kind": "bible", "reference": "Isaías 1", "date": "", "text": "É duro ver o Senhor"}'


def test_each_reading_says_what_it_cost_and_is_counted(client: TestClient, account: Account,
                                                       monkeypatch: pytest.MonkeyPatch) -> None:
    client.put("/api/me/hermes", json={"key": "k"})
    assert client.get("/api/hermes/usage").json() == {"all": {"calls": 0, "cost": 0.0, "tokens": 0},
                                                       "month": {"calls": 0, "cost": 0.0, "tokens": 0}, "recent": []}
    sent = _answering(monkeypatch, GOOD, {"prompt_tokens": 1200, "completion_tokens": 300, "cost": 0.0012})
    read = client.post("/api/hermes/read-upload", content=_jpeg(), headers={"Content-Type": "image/jpeg"}).json()
    assert read["cost"] == 0.0012 and read["text"] == "É duro ver o Senhor"
    assert sent[0]["usage"] == {"include": True}
    _answering(monkeypatch, GOOD, {"prompt_tokens": 1000, "completion_tokens": 200, "cost": 0.001})
    client.post("/api/hermes/read-upload", content=_jpeg(), headers={"Content-Type": "image/jpeg"})
    seen = client.get("/api/hermes/usage").json()
    assert seen["all"] == {"calls": 2, "cost": pytest.approx(0.0022), "tokens": 2700}
    assert seen["month"]["calls"] == 2
    assert [row["cost"] for row in seen["recent"]] == [0.001, 0.0012], "the newest first"
    first = seen["recent"][1]
    assert first["model"] == "google/gemini-3.8-flash" and first["ok"] is True
    assert (first["prompt_tokens"], first["completion_tokens"]) == (1200, 300)
    # Nothing of the photo or of what was read is kept with the count.
    assert "Senhor" not in json.dumps(seen) and "Isaías" not in json.dumps(seen)


def test_a_call_that_read_nothing_is_counted_too_for_it_was_paid(client: TestClient, account: Account,
                                                                 monkeypatch: pytest.MonkeyPatch) -> None:
    client.put("/api/me/hermes", json={"key": "k"})
    _answering(monkeypatch, "Wait! Look at the slash", {"prompt_tokens": 10, "completion_tokens": 5, "cost": 0.0005})
    assert client.post("/api/hermes/read-upload", content=_jpeg(),
                       headers={"Content-Type": "image/jpeg"}).status_code == 502
    seen = client.get("/api/hermes/usage").json()
    assert seen["all"]["calls"] == 1 and seen["recent"][0]["ok"] is False and seen["recent"][0]["cost"] == 0.0005


def test_a_cost_left_out_is_none_and_a_refused_key_is_no_call(client: TestClient, account: Account,
                                                              monkeypatch: pytest.MonkeyPatch) -> None:
    client.put("/api/me/hermes", json={"key": "k"})
    _answering(monkeypatch, GOOD, None)
    assert client.post("/api/hermes/read-upload", content=_jpeg(),
                       headers={"Content-Type": "image/jpeg"}).json()["cost"] is None
    monkeypatch.setattr(hermes.httpx, "post", lambda url, **kw: httpx.Response(401, json={"error": {"message": "no"}}))
    client.post("/api/hermes/read-upload", content=_jpeg(), headers={"Content-Type": "image/jpeg"})
    seen = client.get("/api/hermes/usage").json()
    assert seen["all"] == {"calls": 1, "cost": 0.0, "tokens": 0} and seen["recent"][0]["cost"] is None


def test_the_count_is_each_persons_own(client: TestClient, account: Account, monkeypatch: pytest.MonkeyPatch) -> None:
    client.put("/api/me/hermes", json={"key": "k"})
    _answering(monkeypatch, GOOD, {"prompt_tokens": 1, "completion_tokens": 1, "cost": 0.5})
    client.post("/api/hermes/read-upload", content=_jpeg(), headers={"Content-Type": "image/jpeg"})
    with SessionLocal() as db:
        assert hermes.usage(db, account.id + 999)["all"]["calls"] == 0


def test_another_persons_photo_is_not_found(client: TestClient, account: Account) -> None:
    client.put("/api/me/hermes", json={"key": "k"})
    answer = client.post("/api/hermes/read", json={"photo_id": "0" * 32})
    assert answer.status_code == 404


def test_a_page_keeps_its_kind_and_reference_and_so_does_its_draft(client: TestClient, account: Account) -> None:
    saved = client.put("/api/days/2026-10-01", json={"title": "Psalm 23", "text": "The Lord is my shepherd.",
                                                     "kind": "bible", "reference": "Psalm 23"})
    assert saved.status_code == 200, saved.text
    assert saved.json()["kind"] == "bible" and saved.json()["reference"] == "Psalm 23"
    assert client.get("/api/days/2026-10-01").json()["kind"] == "bible"
    # A change of the text alone leaves the kind as it is.
    again = client.put("/api/days/2026-10-01", json={"text": "More."}).json()
    assert again["kind"] == "bible" and again["reference"] == "Psalm 23"
    draft = client.put("/api/days/2026-10-02/draft", json={"title": "", "text": "x", "tags": [], "cover": None,
                                                           "kind": "sermon", "reference": "Pastor Ana",
                                                           "base_revision": -1})
    assert draft.status_code == 200, draft.text
    found = client.get("/api/days/2026-10-02/draft").json()
    assert found["kind"] == "sermon" and found["reference"] == "Pastor Ana"


def test_a_page_of_an_unknown_kind_is_refused(client: TestClient, account: Account) -> None:
    answer = client.put("/api/days/2026-10-01", json={"text": "x", "kind": "poem"})
    assert answer.status_code == 422


def test_everybody_starts_with_a_template_for_each_kind(client: TestClient, account: Account,
                                                       monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services import templates

    monkeypatch.setattr(templates, "SEED_TEMPLATES", True)
    found = client.get("/api/templates").json()
    assert [template["name"] for template in found["templates"]] == ["Bible reading", "Prayer", "Sermon"]
    assert {template["id"] for template in found["templates"]} == set(templates.KIND_TEMPLATES.values())
    assert [part["heading"] for part in found["templates"][1]["sections"]] == [
        "Adoration", "Confession", "Thanksgiving", "Requests"]
