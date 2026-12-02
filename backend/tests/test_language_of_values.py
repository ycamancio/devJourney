"""The values a person starts with are English, whatever language the page asks for (German is no longer shipped); an
account made by invitation takes the language its page was shown in, when the app has it."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.models import Account

from .conftest import TAB, make_account, new_client


@pytest.mark.parametrize(
    ("headers", "first"),
    [
        ({"X-Nexdiary-Language": "de", "Accept-Language": "en-US,en;q=0.9"}, "Mood"),
        ({"Accept-Language": "de-DE,de;q=0.9,en;q=0.8"}, "Mood"),
        ({"Accept-Language": "fr-FR,de;q=0.8"}, "Mood"),
        ({"X-Nexdiary-Language": "en", "Accept-Language": "de-DE"}, "Mood"),
        ({"Accept-Language": "en-GB"}, "Mood"),
        ({}, "Mood"),
    ],
)
def test_the_starting_values_speak_the_language_of_the_page(headers: dict[str, str], first: str) -> None:
    person = make_account("lea")
    assert not person.language
    with new_client(person) as browser:
        browser.headers.update(headers)
        assert browser.get("/api/values").json()[0]["name"] == first


def test_an_account_from_an_invitation_takes_the_language_of_its_page(client: TestClient, operator: Account) -> None:
    link = client.post("/api/invites", json={"email": "", "days": 7}).json()
    token = link["link"].rsplit("/", 1)[-1]
    with TestClient(client.app, base_url="http://testserver", headers={**TAB, "X-Nexdiary-Language": "en"}) as fresh:
        made = fresh.post(f"/api/invite/{token}", json={"name": "mira", "password": "correct horse battery"})
        assert made.status_code == 200, made.text
        assert made.json()["language"] == "en"
    with SessionLocal() as db:
        assert db.query(Account).filter_by(name="mira").one().language == "en"


def test_a_page_in_german_no_longer_names_a_language_of_the_account(client: TestClient, operator: Account) -> None:
    link = client.post("/api/invites", json={"email": "", "days": 7}).json()
    token = link["link"].rsplit("/", 1)[-1]
    with TestClient(client.app, base_url="http://testserver", headers={**TAB, "X-Nexdiary-Language": "de"}) as fresh:
        made = fresh.post(f"/api/invite/{token}", json={"name": "nora", "password": "correct horse battery"})
        assert made.status_code == 200, made.text
        assert made.json()["language"] == ""
