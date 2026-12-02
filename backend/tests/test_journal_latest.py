"""The list "Latest entries" on the home page: the own days with a page, the most recently created first (not by the
date they are for), seven unless asked otherwise, each with when it was created. Only ever the own."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app import clock
from app.models import Account

from .conftest import person

START = datetime(2026, 10, 6, 8, 0, tzinfo=UTC)


@pytest.fixture
def at(monkeypatch: pytest.MonkeyPatch) -> list[datetime]:
    moment = [START]
    monkeypatch.setattr(clock, "now", lambda: moment[0])
    return moment


def write(client: TestClient, at: list[datetime], date: str, title: str, **extra: object) -> None:
    """Writes ``date`` one hour after the write before."""
    at[0] += timedelta(hours=1)
    answer = client.put(f"/api/days/{date}", json={"title": title, **extra})
    assert answer.status_code == 200, answer.text


def latest(client: TestClient, **params: object) -> list[dict[str, object]]:
    answer = client.get("/api/journal/latest", params=params)
    assert answer.status_code == 200, answer.text
    return answer.json()["days"]


def test_newest_created_first_not_by_date(client: TestClient, account: Account, at: list[datetime]) -> None:
    write(client, at, "2026-10-05", "Monday")
    write(client, at, "2026-09-01", "Caught up on September")  # written later, for an older day
    write(client, at, "2026-10-06", "Tuesday")
    found = latest(client)
    assert [day["title"] for day in found] == ["Tuesday", "Caught up on September", "Monday"]
    assert found[0]["created_at"] == (START + timedelta(hours=3)).isoformat()
    assert {"date", "title", "excerpt", "cover"} <= set(found[0])


def test_seven_by_default_and_a_limit_on_request(client: TestClient, account: Account, at: list[datetime]) -> None:
    for day in range(1, 11):
        write(client, at, f"2026-09-{day:02d}", f"Day {day}")
    assert [day["title"] for day in latest(client)] == [f"Day {day}" for day in range(10, 3, -1)]
    assert len(latest(client, limit=3)) == 3
    assert client.get("/api/journal/latest", params={"limit": 0}).status_code == 422
    assert client.get("/api/journal/latest", params={"limit": 31}).status_code == 422


def test_a_change_does_not_move_an_entry(client: TestClient, account: Account, at: list[datetime]) -> None:
    write(client, at, "2026-10-01", "First")
    write(client, at, "2026-10-02", "Second")
    write(client, at, "2026-10-01", "First, changed")
    assert [day["title"] for day in latest(client)] == ["Second", "First, changed"]


def test_only_days_with_a_page_and_only_the_own(client: TestClient, account: Account, at: list[datetime]) -> None:
    write(client, at, "2026-10-01", "Mine")
    write(client, at, "2026-10-02", "", tags=["only-a-tag"])
    with person("tom") as tom:
        write(tom, at, "2026-10-03", "Tom's")
        assert [day["title"] for day in latest(tom)] == ["Tom's"]
    assert [day["title"] for day in latest(client)] == ["Mine"]


def test_nobody_signed_out_gets_any(client: TestClient) -> None:
    assert client.get("/api/journal/latest").status_code == 401
