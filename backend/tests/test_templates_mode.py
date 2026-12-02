"""How a person writes: with a template or freely. The choice is kept with the templates (sealed, one revision with
them), a save that leaves it out keeps it, and writing freely means no default template for the AI or the morning
draft unless a template is asked for by its id."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.models import Account
from app.services import templates, vault

from .test_templates import LOOKING_BACK, code, saved


def test_a_person_writes_with_templates_from_the_start(client: TestClient, account: Account) -> None:
    assert client.get("/api/templates").json()["mode"] == "template"


def test_the_mode_is_kept_and_a_save_without_it_keeps_it(client: TestClient, account: Account) -> None:
    first = saved(client, [LOOKING_BACK])
    free = client.put("/api/templates", json={"templates": first["templates"], "default": None,
                                              "revision": first["revision"], "mode": "free"}).json()
    assert free["mode"] == "free" and free["revision"] == first["revision"] + 1
    assert client.get("/api/templates").json()["mode"] == "free"
    # Editing the templates without naming the mode leaves it as it is.
    later = saved(client, free["templates"], revision=free["revision"])
    assert later["mode"] == "free"
    back = client.put("/api/templates", json={"templates": later["templates"], "default": None,
                                              "revision": later["revision"], "mode": "template"}).json()
    assert back["mode"] == "template"


def test_free_mode_can_be_chosen_before_any_template_is_saved(client: TestClient, account: Account) -> None:
    answer = client.put("/api/templates", json={"templates": [], "default": None, "revision": -1, "mode": "free"})
    assert answer.status_code == 200 and answer.json()["mode"] == "free"


def test_an_unknown_mode_is_refused(client: TestClient, account: Account) -> None:
    answer = client.put("/api/templates", json={"templates": [], "default": None, "revision": -1, "mode": "loose"})
    assert answer.status_code == 422


def test_writing_freely_means_no_default_template_unless_one_is_asked_for(client: TestClient, account: Account) -> None:
    first = saved(client, [LOOKING_BACK])
    only = first["templates"][0]["id"]
    with_default = saved(client, first["templates"], default=only, revision=first["revision"])
    dek = vault.dek_for(account.id)
    with SessionLocal() as db:
        assert templates.default_of(db, account.id, dek)["id"] == only
    client.put("/api/templates", json={"templates": with_default["templates"], "default": only,
                                       "revision": with_default["revision"], "mode": "free"})
    with SessionLocal() as db:
        assert templates.default_of(db, account.id, dek) is None
        assert templates.resolve(db, account.id, dek, only)["id"] == only
        assert templates.resolve(db, account.id, dek, templates.NONE) is None


def test_the_starting_templates_come_with_template_mode(client: TestClient, account: Account,
                                                        monkeypatch) -> None:  # type: ignore[no-untyped-def]
    monkeypatch.setattr(templates, "SEED_TEMPLATES", True)
    found = client.get("/api/templates").json()
    assert found["mode"] == "template" and len(found["templates"]) == 3
    assert code(client.put("/api/templates", json={"templates": [], "default": "b1b1e0000001", "revision": -1}))[1] \
        == "template_unknown"


def test_switching_to_free_keeps_the_starting_templates_before_any_save(client: TestClient, account: Account,
                                                                       monkeypatch) -> None:  # type: ignore[no-untyped-def]
    """As the settings page does it: the shown starting templates go back with the new mode, on the first save."""
    monkeypatch.setattr(templates, "SEED_TEMPLATES", True)
    shown = client.get("/api/templates").json()
    answer = client.put("/api/templates", json={"templates": shown["templates"], "default": shown["default"],
                                                "revision": shown["revision"], "mode": "free"})
    assert answer.status_code == 200, answer.text
    assert answer.json()["mode"] == "free"
    assert [entry["id"] for entry in answer.json()["templates"]] == list(templates.KIND_TEMPLATES.values())
    # And back: the same ids stay the person's.
    again = client.get("/api/templates").json()
    back = client.put("/api/templates", json={"templates": again["templates"], "default": again["default"],
                                              "revision": again["revision"], "mode": "template"})
    assert back.status_code == 200 and back.json()["mode"] == "template"


def test_a_starting_template_can_be_renamed_on_the_first_save(client: TestClient, account: Account,
                                                              monkeypatch) -> None:  # type: ignore[no-untyped-def]
    monkeypatch.setattr(templates, "SEED_TEMPLATES", True)
    shown = client.get("/api/templates").json()
    changed = [{**shown["templates"][0], "name": "Morning reading"}, *shown["templates"][1:]]
    answer = client.put("/api/templates", json={"templates": changed, "default": None, "revision": shown["revision"]})
    assert answer.status_code == 200, answer.text
    assert answer.json()["templates"][0] == {**shown["templates"][0], "name": "Morning reading"}
