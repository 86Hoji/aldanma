"""Real data from data/clean/: registry, revocations, ratings, J-1 sponsors, graph."""

import json

from app.data.parsers.registry import parse_contacts, parse_license
from app.engine.fuzzy import best_match, search
from app.engine.names import normalize_address, normalize_name

API = "/api/v1"


def test_parse_registry_cells():
    director, phones, emails = parse_contacts("Xamrakulov Bekzodbek +998(95) 204-09-80, +998(90) 945-07-11 a@b.uz")
    assert director == "Xamrakulov Bekzodbek"
    assert phones == ["+998952040980", "+998909450711"] and emails == ["a@b.uz"]
    no, d = parse_license("№ 1919952 19.10.2026")
    assert no == "1919952" and d.isoformat() == "2026-10-19"


def test_name_normalisation_latin_cyrillic():
    assert normalize_name("“Naimix  Xususiy bandlik agentligi ” MChJ") == "naimix"
    assert normalize_name('ООО "Наимикс"') == "naimiks"
    assert normalize_name("Job maker services XBA") == "job maker services"
    assert normalize_address("Toshkent shahri, Yashnobod tumani, To'y tepa MFY, Sodiq Azimov ko`chasi, 54-uy") == "sodiq azimov|54"


def test_fuzzy_match_and_search():
    names = {"a": "talantum group", "b": "work expert", "c": "naimix"}
    assert best_match("Talantum XBA", names)[0] == "a"
    assert best_match("Naimiks", names)[0] == "c"
    assert best_match("Work", names) is None  # subset of "work expert" is not enough
    assert search("найми", names)[0][0] == "c"


def test_agencies_search_and_detail(client):
    hits = client.get(f"{API}/agencies?q=naimix").json()
    assert hits[0]["name"].startswith("“Naimix") and hits[0]["rating"] == "qoniqarsiz"
    assert hits[0]["match_score"] >= 0.9
    cyr = client.get(f"{API}/agencies?q=Виза мастер").json()
    assert "Viza master" in cyr[0]["name"] and cyr[0]["rating"] == "yaxshi"
    top = client.get(f"{API}/agencies?limit=3").json()
    assert [a["rating"] for a in top] == ["yaxshi", "yaxshi", "yaxshi"]

    revoked = client.get(f"{API}/agencies/ag_215300?lang=ru").json()  # Workmall
    assert revoked["status"] == "revoked" and "match_score" not in revoked
    assert revoked["revocations"][0]["date"] == "2026-05-10"
    assert "заявлению" in revoked["revocations"][0]["reason"]
    assert client.get(f"{API}/agencies/ag_nope").status_code == 404


def test_no_director_data_in_public_responses(client):
    body = json.dumps(client.get(f"{API}/agencies?q=a&limit=100").json())
    body += client.get(f"{API}/datasets/agencies?format=csv").text
    assert "dir_" not in body and "director" not in body.lower()


def test_stats_are_real_counts(client):
    stats = client.get(f"{API}/stats").json()
    assert stats["agencies_in_registry"] == 50
    assert stats["revoked_licenses"] == 7
    assert stats["ads_checked"] >= stats["ads_asking_money"] >= 0
    assert stats["data_as_of"] == "2026-12-19"


def test_datasets(client):
    listed = {d["name"]: d for d in client.get(f"{API}/datasets").json()}
    assert listed["agencies"]["rows"] == 50 and listed["ratings"]["rows"] == 47
    assert listed["j1_sponsors"]["rows"] == 37 and listed["consulates"]["rows"] >= 50
    sponsors = client.get(f"{API}/datasets/j1_sponsors").json()
    assert all(s["category"] == "Summer Work/Travel" for s in sponsors)
    assert any(s["name"].startswith("CIEE") for s in sponsors)
    assert client.get(f"{API}/datasets/secret").status_code == 404


def test_agency_graph(client):
    g = client.get(f"{API}/graph/ag_473842").json()  # The kasb: same building as Interwork
    assert g["is_demo"] is False
    assert {n["id"] for n in g["nodes"] if n["type"] == "agency"} == {"ag_473842", "ag_927175"}
    assert g["edges"][0]["type"] == "same_address"
    alone = client.get(f"{API}/graph/ag_215300?lang=ru").json()
    assert len(alone["nodes"]) == 1 and "не найдено" in alone["explanation"]
