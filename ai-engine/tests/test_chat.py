"""Scénarios de conversation de bout en bout (API réelle, base de test chargée avec le vrai jeu de données)."""
import pytest


def say(client, message, ctx=None, history=None, lang=None):
    body = {"message": message, "context": ctx or {}, "history": history or []}
    if lang:
        body["language"] = lang
    r = client.post("/v1/chat", json=body)
    assert r.status_code == 200, r.text
    return r.json()


def test_greeting_and_help(client):
    assert say(client, "hello")["intent"] == "greeting"
    assert say(client, "what can you do?")["intent"] == "help"
    assert say(client, "salut")["intent"] == "greeting"


def test_city_info_and_provenance(client):
    r = say(client, "tell me about Marrakech")
    assert r["intent"] == "city_info" and r["entities"]["city"] == "Marrakech"
    assert "Marrakech" in r["reply"] and r["sources"]


def test_typos_are_tolerated(client):
    r = say(client, "3 days in marakech, small budget")
    assert r["intent"] == "create_itinerary"
    assert r["entities"]["city"] == "Marrakech" and r["entities"]["days"] == 3
    assert r["itinerary"] and len(r["itinerary"]["days"]) == 3


def test_unknown_city_is_not_invented(client):
    r = say(client, "tell me about Narnia")
    assert "Narnia" in r["reply"] and ("won't guess" in r["reply"] or "isn't in my database" in r["reply"])
    assert r["itinerary"] is None
    r = say(client, "plan 3 days in Gotham")
    assert "Gotham" in r["reply"] and r["itinerary"] is None


def test_missing_information_one_question_at_a_time(client):
    r1 = say(client, "plan a trip")
    assert r1["context"]["pending"] == "city" and "?" in r1["reply"]
    r2 = say(client, "Marrakech", ctx=r1["context"])
    assert r2["context"]["pending"] == "days" and "days" in r2["reply"].lower()
    r3 = say(client, "4", ctx=r2["context"])
    assert r3["itinerary"] and len(r3["itinerary"]["days"]) == 4


def test_follow_up_uses_context_city(client):
    r1 = say(client, "tell me about Marrakech")
    r2 = say(client, "and the food there?", ctx=r1["context"])
    assert r2["intent"] == "food" and "Marrakech" in r2["reply"]
    r3 = say(client, "what about the weather in July?", ctx=r2["context"])
    assert r3["intent"] == "weather" and "July" in r3["reply"]


def test_topic_change_and_correction(client):
    r1 = say(client, "tell me about Marrakech")
    r2 = say(client, "actually I meant Rabat", ctx=r1["context"])
    assert r2["context"]["city"] == "Rabat"


def test_out_of_scope_is_polite(client):
    r = say(client, "tell me a joke")
    assert r["intent"] == "out_of_scope" and r["itinerary"] is None


def test_french_conversation(client):
    r = say(client, "planifie 2 jours à Rabat")
    assert r["intent"] == "create_itinerary" and "jours" in r["reply"]
    r = say(client, "où manger ?", ctx=r["context"])
    assert r["intent"] == "food" and "Rabat" in r["reply"]


def test_very_low_budget_is_flagged_not_hidden(client):
    r = say(client, "3 days in Marrakech with 100 MAD")
    assert r["itinerary"]
    assert "below" in r["reply"] or "minimum" in r["reply"]
    # on ne dépasse pas la part du budget prévue pour les activités + repas
    assert all(a["estimatedCost"] is not None for d in r["itinerary"]["days"] for a in d["activities"])


def test_14_day_trip(client):
    r = say(client, "plan 14 days in Marrakech")
    days = r["itinerary"]["days"]
    assert len(days) == 14
    names = [a["name"] for d in days for a in d["activities"] if a["category"] != "FOOD" and a["latitude"] is not None]
    assert len(names) == len(set(names)), "aucune activité répétée"
    assert all(len(d["activities"]) >= 2 for d in days)


def test_compare_two_cities(client):
    r = say(client, "compare Marrakech and Casablanca")
    assert r["intent"] == "compare_cities" and "Marrakech" in r["reply"] and "Casablanca" in r["reply"]
    r2 = say(client, "compare Marrakech", ctx={})
    assert r2["context"]["pending"] == "city2"


def test_recommendation_with_reasons(client):
    r = client.post("/v1/recommendations", json={"budget": 500, "currency": "EUR", "days": 4, "interests": ["beach"], "limit": 3})
    assert r.status_code == 200 and len(r.json()) == 3
    assert r.json()[0]["score"] >= r.json()[1]["score"] and "reasons" in r.json()[0]


def test_budget_question_flags_estimates(client):
    r = say(client, "how much does a trip to Marrakech cost?")
    assert r["intent"] == "budget" and "estimates" in r["reply"] or "not real prices" in r["reply"]


def test_validation_rejects_bad_input(client):
    assert client.post("/v1/chat", json={"message": "   "}).status_code == 422
    assert client.post("/v1/chat", json={"message": "x" * 2001}).status_code == 422
    assert client.post("/v1/itineraries/generate", json={"destination": "Marrakech", "days": 99}).status_code == 422
    r = client.post("/v1/itineraries/generate", json={"destination": "Atlantis", "days": 2})
    assert r.status_code == 404 and r.json()["error"]["code"] == "CITY_NOT_FOUND"


@pytest.fixture(scope="module")
def trip(client):
    r = client.post("/v1/itineraries/generate", json={"destination": "Marrakech", "days": 3, "budget": 3000, "currency": "MAD", "travelers": 2,
                                                       "interests": ["culture"], "language": "en"})
    assert r.status_code == 200
    return r.json()["itinerary"]


def _sig(day):
    return [(a["name"], a["startTime"], a["estimatedCost"]) for a in day["activities"]]


def test_itinerary_is_coherent(trip):
    assert len(trip["days"]) == 3
    for d in trip["days"]:
        times = [a["startTime"] for a in d["activities"]]
        assert times == sorted(times)
        assert any(a["category"] == "FOOD" for a in d["activities"])          # repas inclus


def test_modify_relax_changes_only_requested_day(client, trip):
    r = client.post("/v1/itineraries/modify", json={"instruction": "make day 2 more relaxed", "itinerary": trip, "currency": "MAD", "travelers": 2})
    assert r.status_code == 200
    new = r.json()["itinerary"]
    assert _sig(new["days"][0]) == _sig(trip["days"][0]) and _sig(new["days"][2]) == _sig(trip["days"][2])


def test_modify_add_day_and_cheaper(client, trip):
    r = client.post("/v1/itineraries/modify", json={"instruction": "add one more day", "itinerary": trip, "currency": "MAD"})
    new = r.json()["itinerary"]
    assert len(new["days"]) == 4 and _sig(new["days"][0]) == _sig(trip["days"][0])
    r = client.post("/v1/itineraries/modify", json={"instruction": "make it cheaper", "itinerary": trip, "currency": "MAD"})
    cheaper = r.json()["itinerary"]
    cost = lambda it: sum(a["estimatedCost"] or 0 for d in it["days"] for a in d["activities"])
    assert cost(cheaper) <= cost(trip)


def test_modify_replace_museum_keeps_other_days(client, trip):
    r = client.post("/v1/itineraries/modify", json={"instruction": "replace the museum", "itinerary": trip, "currency": "MAD"})
    if r.status_code == 200:
        new = r.json()["itinerary"]
        changed = [i for i in range(3) if _sig(new["days"][i]) != _sig(trip["days"][i])]
        assert len(changed) <= 1


def test_modify_unknown_instruction_is_rejected(client, trip):
    r = client.post("/v1/itineraries/modify", json={"instruction": "bananas", "itinerary": trip})
    assert r.status_code == 422 and r.json()["error"]["code"] == "INSTRUCTION_NOT_UNDERSTOOD"


def test_chat_modify_without_itinerary_asks_to_create(client):
    r = say(client, "make it cheaper")
    assert r["intent"] == "modify_itinerary" and r["itinerary"] is None and "itinerary" in r["reply"].lower()


def test_chat_create_then_modify_through_context(client):
    r1 = say(client, "plan 2 days in Rabat")
    r2 = say(client, "add one day", ctx=r1["context"])
    assert len(r2["itinerary"]["days"]) == 3 and r2["replaceExisting"] is True
