"""Reading photos over HTTP: a person's own OpenRouter API key, and reading a photographed devotional entry with the
server's model."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, ConfigDict, Field

from ..deps import Account, DbSession
from ..errors import error
from ..services import brakes, hermes, pictures, vault

router = APIRouter(prefix="/api", tags=["hermes"])


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class HermesIn(Strict):
    #: A new key; empty forgets it; left out keeps it.
    key: str | None = Field(default=None, max_length=500)


class HermesReadIn(Strict):
    photo_id: str = Field(max_length=32)


@router.get("/me/hermes", summary="My photo reader access: whether a key is set, the model and the host")
def hermes_state(account: Account, db: DbSession) -> dict[str, Any]:
    return hermes.view(db, account.id)


@router.put("/me/hermes", summary="Set my OpenRouter API key")
def hermes_save(payload: HermesIn, account: Account, db: DbSession) -> dict[str, Any]:
    return hermes.save(db, account.id, key=payload.key)


@router.delete("/me/hermes", status_code=204, summary="Forget my Hermes access")
def hermes_forget(account: Account, db: DbSession) -> None:
    hermes.forget(db, account.id)


@router.post("/hermes/read", summary="Read one of my photos: the kind of entry, its reference, its date, its text")
def hermes_read(payload: HermesReadIn, account: Account, db: DbSession) -> dict[str, Any]:
    brakes.take("hermes", account.id)
    return hermes.read_photo(db, account.id, vault.dek_for(account.id), payload.photo_id)


@router.post("/hermes/read-upload", summary="Read a photo sent straight from the device; it is not kept")
async def hermes_read_upload(request: Request, account: Account, db: DbSession) -> dict[str, Any]:
    """The picture itself is the body. What comes back: the kind of entry, its reference, the date written on the page
    (YYYY-MM-DD or empty) and its text; what the call cost (USD, null when OpenRouter named no cost) and how many
    seconds it took."""
    brakes.take("hermes", account.id)
    try:
        with pictures.admitted():
            data = await pictures.read_body(request)
            return await run_in_threadpool(hermes.read_upload, db, account.id, data)
    except pictures.PictureError as exc:
        if exc.reason == "size":
            raise error("photo_too_large", "The photo is too large.", 422,
                        max_mb=pictures.MAX_BYTES // (1024 * 1024)) from exc
        raise error("photo_not_a_picture", "This is not a photo nexdiary takes.", 422) from exc


@router.get("/hermes/usage", summary="My photo readings: how many, what they cost, the newest one by one")
def hermes_usage(account: Account, db: DbSession) -> dict[str, Any]:
    return hermes.usage(db, account.id)
