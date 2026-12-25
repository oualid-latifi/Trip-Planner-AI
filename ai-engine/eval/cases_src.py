"""Jeu d'évaluation Phase 0 : écrit à la main, distinct des gabarits d'entraînement (training/templates.py).
Génère eval/cases.json. Chaque tour : say + expect. Seuls les champs présents dans expect sont notés.

expect : intent (str|list), ent {city,days,budget_amount,month,currency} (entités du message seul), ctx {city,days,budget_amount} (état après le tour),
         reply_any [mots], reply_all [[mots],[mots]] (chaque groupe : au moins un), reply_none [mots],
         itinerary bool, itin_days int, itin_dest str, unchanged_days [int], pending str|None
split : « dev » (sert à travailler) ou « heldout » (jamais regardé pour régler le moteur ; 40 %)."""
import json
from pathlib import Path

C: list[dict] = []


def case(cat, *turns):
    C.append({"cat": cat, "turns": [{"say": s, "expect": e} for s, e in turns]})


# --- 1. intentions simples, formulations variées (FR/EN) ------------------------------------------------------
S = "single"
for say, intent in [
    ("hey there", "greeting"), ("Salut !", "greeting"), ("good evening", "greeting"), ("bonsoir", "greeting"),
    ("what can you do for me?", "help"), ("tu sais faire quoi ?", "help"), ("how does this work", "help"), ("aide-moi", "help"),
    ("what's the capital of Australia?", "out_of_scope"), ("raconte-moi une blague", "out_of_scope"), ("who won the 2018 world cup", "out_of_scope"),
    ("write me a python script", "out_of_scope"), ("quel est le meilleur téléphone en ce moment ?", "out_of_scope"),
    ("give me an overview of Berlin", "city_info"), ("présente-moi la ville de Vienne", "city_info"), ("is Prague worth visiting?", "city_info"),
    ("what should I see in Athens?", "attractions"), ("quels sont les monuments à voir à Rome ?", "attractions"), ("top sights in Tokyo", "attractions"),
    ("best places to eat in Istanbul", "food"), ("où manger à Lisbonne ?", "food"), ("any good street food in Bangkok?", "food"),
    ("local customs in Dubai I should respect", "culture"), ("quelles sont les traditions à Fès ?", "culture"), ("what is the dress code in Cairo", "culture"),
    ("how do I get around in Singapore", "transport"), ("comment aller de l'aéroport au centre de Madrid ?", "transport"), ("is there a metro in Barcelona?", "transport"),
    ("how's the weather in Cape Town in January", "weather"), ("quel temps fait-il à Amsterdam en avril ?", "weather"), ("is it rainy in London in October", "weather"),
    ("how expensive is Paris per day?", "budget"), ("combien coûte une journée à Marrakech ?", "budget"), ("daily budget for Mexico City", "budget"),
    ("compare Rome and Athens", "compare_cities"), ("Lisbonne ou Madrid pour un week-end ?", "compare_cities"), ("which is better, Tokyo or Bangkok?", "compare_cities"),
    ("where should I go in May with 2000 euros?", "recommend_destination"), ("une destination ensoleillée en novembre ?", "recommend_destination"),
    ("I want a cheap beach trip somewhere", "recommend_destination"),
    ("plan 4 days in Vienna", "create_itinerary"), ("prépare-moi 5 jours à Tunis", "create_itinerary"), ("build me an itinerary for a week in Rio de Janeiro", "create_itinerary"),
]:
    case(S, (say, {"intent": intent}))

# --- 2. fautes de frappe ----------------------------------------------------------------------------------------
T = "typos"
for say, intent, city in [
    ("wat to see in Marakech", "attractions", "Marrakech"), ("tel me about Casablnca", "city_info", "Casablanca"),
    ("wheather in Barcelone in july", "weather", "Barcelona"), ("plan 3 dayz in Lisbn", "create_itinerary", "Lisbon"),
    ("ou manger a Istambul ?", "food", "Istanbul"), ("meteo a Amsterdame en mars", "weather", "Amsterdam"),
    ("comment circuler a Tokio", "transport", "Tokyo"), ("restorants in Prage", "food", "Prague"),
    ("buget pour Dubai", "budget", "Dubai"), ("what to visit in Chefchaoun", "attractions", "Chefchaouen"),
    ("vist Esaouira", "city_info", "Essaouira"), ("tell me abot Rabbat", "city_info", "Rabat"),
    ("trasport in Athenes", "transport", "Athens"), ("things to do in Bangkock", "attractions", "Bangkok"),
    ("cultur in Cairo", "culture", "Cairo"), ("meilleurs restos a Viene", "food", "Vienna"),
    ("how much is Singapor", "budget", "Singapore"), ("weather in New Yourk in december", "weather", "New York"),
    ("quoi visiter a Fez", "attractions", "Fès"), ("plan 2 days in Tangiers", "create_itinerary", "Tangier"),
    ("what to do in Agadire", "attractions", "Agadir"), ("tell me about Capetown", "city_info", "Cape Town"),
    ("restaurants in Mexico citty", "food", "Mexico City"), ("meteo a Berlinn en juin", "weather", "Berlin"),
    ("is Rioo de Janeiro safe", "culture", "Rio de Janeiro"), ("plan 3 days in Londn", "create_itinerary", "London"),
    ("budget Tunnis 4 jours", "budget", "Tunis"), ("quoi voir a Madriid", "attractions", "Madrid"),
    ("shoping in Paaris", "attractions", "Paris"), ("trip to Rme for 3 days", "create_itinerary", "Rome"),
]:
    case(T, (say, {"intent": intent, "ent": {"city": city}}))

# --- 3. questions de suivi (le contexte doit servir) -----------------------------------------------------------
F = "followup"
for first, fcity, second, intent in [
    ("tell me about Lisbon", "Lisbon", "and the food there?", "food"),
    ("parle-moi de Rome", "Rome", "et pour se déplacer ?", "transport"),
    ("what to see in Prague", "Prague", "how about the weather?", "weather"),
    ("restaurants in Tokyo", "Tokyo", "what about culture and customs?", "culture"),
    ("info sur Vienne", "Vienna", "combien ça coûte par jour ?", "budget"),
    ("weather in Cairo in March", "Cairo", "and where should I eat?", "food"),
    ("que voir à Athènes ?", "Athens", "et la météo en mai ?", "weather"),
    ("tell me about Istanbul", "Istanbul", "is it expensive?", "budget"),
    ("tell me about Bangkok", "Bangkok", "what are the must-see places?", "attractions"),
    ("parle-moi de Tunis", "Tunis", "et manger ?", "food"),
    ("budget for Dubai", "Dubai", "how do I get around there?", "transport"),
    ("what to visit in Madrid", "Madrid", "any local etiquette tips?", "culture"),
    ("hello", None, "tell me about Singapore", "city_info"),
    ("où manger à Berlin ?", "Berlin", "et les transports ?", "transport"),
    ("tell me about Marrakech", "Marrakech", "and Fes?", "city_info"),
    ("weather in London in May", "London", "what about June?", "weather"),
    ("tell me about Amsterdam", "Amsterdam", "and what to see there?", "attractions"),
    ("budget for Paris", "Paris", "and for Rome?", "budget"),
]:
    new_city = {"and Fes?": "Fès", "and for Rome?": "Rome"}.get(second, fcity)     # « et Fès ? » change de ville
    case(F, (first, {"ctx": {"city": fcity}} if fcity else {}),
         (second, {"intent": intent, "ctx": {"city": new_city}} if fcity else {"intent": intent}))
# suivis avec pronoms/références
case(F, ("plan 3 days in Barcelona", {"itinerary": True}), ("make it 5 days", {"itin_days": 5}))
case(F, ("plan 3 jours à Lisbonne", {"itinerary": True}), ("ajoute un jour", {"itin_days": 4}))
case(F, ("plan 4 days in Rome", {"itinerary": True}), ("make day 2 more relaxed", {"unchanged_days": [1, 3, 4]}))
case(F, ("plan 3 days in Prague", {"itinerary": True}), ("what about the weather there in April?", {"intent": "weather", "ctx": {"city": "Prague"}}))
case(F, ("plan 3 days in Vienna", {"itinerary": True}), ("and how much will it cost?", {"intent": "budget"}))
case(F, ("tell me about Athens", {}), ("what about the second one you mentioned?", {"reply_none": ["Traceback", "Error"], "ctx": {"city": "Athens"}}))
case(F, ("we want 5 days in Tokyo", {"ctx": {"days": 5}}), ("actually only 3 days", {"ctx": {"days": 3}}))
case(F, ("plan a trip to Cairo", {"pending": "days"}), ("4", {"itinerary": True, "itin_days": 4}))
case(F, ("plan a trip", {"pending": "city"}), ("Athens", {"pending": "days"}), ("3 days", {"itinerary": True, "itin_dest": "Athens"}))
case(F, ("budget of 800 euros for Prague", {"ctx": {"city": "Prague", "budget_amount": 800}}), ("and for 5 days?", {"ent": {"days": 5}, "ctx": {"city": "Prague"}}))

# --- 4. corrections -------------------------------------------------------------------------------------------
K = "correction"
for first, c1, fix, c2 in [
    ("plan 3 days in Marrakech", "Marrakech", "no, I meant Rabat", "Rabat"),
    ("what to see in Rome", "Rome", "non, plutôt Athènes", "Athens"),
    ("weather in Paris in June", "Paris", "sorry, I meant London", "London"),
    ("où manger à Madrid ?", "Madrid", "en fait je parlais de Barcelone", "Barcelona"),
    ("tell me about Lisbon", "Lisbon", "no wait, Vienna", "Vienna"),
    ("budget for Tokyo", "Tokyo", "actually Bangkok", "Bangkok"),
    ("plan 4 days in Prague", "Prague", "non je voulais dire Berlin", "Berlin"),
    ("transport in Cairo", "Cairo", "I meant Tunis", "Tunis"),
    ("plan 3 days in Dubai", "Dubai", "oops, not Dubai, Istanbul", "Istanbul"),
    ("what to visit in Fes", "Fès", "pardon, Chefchaouen", "Chefchaouen"),
    ("culture in Singapore", "Singapore", "no, Cape Town please", "Cape Town"),
    ("restaurants in Amsterdam", "Amsterdam", "non, à Rio de Janeiro", "Rio de Janeiro"),
]:
    case(K, (first, {"ctx": {"city": c1}}), (fix, {"ctx": {"city": c2}, "ent": {"city": c2}}))
# corrections portant sur d'autres champs
case(K, ("plan 3 days in Lisbon with 600 euros", {"ctx": {"days": 3, "budget_amount": 600}}), ("no, 900 euros", {"ctx": {"budget_amount": 900, "city": "Lisbon"}}))
case(K, ("plan 5 jours à Rome", {"ctx": {"days": 5}}), ("non, 3 jours", {"ctx": {"days": 3, "city": "Rome"}}))
case(K, ("plan 3 days in Berlin in July", {"ctx": {"city": "Berlin"}}), ("I said Madrid, not Berlin", {"ctx": {"city": "Madrid"}}))
case(K, ("plan 2 days in Tunis", {"itinerary": True, "itin_dest": "Tunis"}), ("no, Cairo", {"itinerary": True, "itin_dest": "Cairo"}))
case(K, ("how is the weather in Athens in August", {"ctx": {"city": "Athens"}}), ("non, en septembre", {"ent": {"month": 9}, "ctx": {"city": "Athens"}}))
case(K, ("tell me about Vienna", {}), ("no, that's wrong, I asked about Prague", {"ctx": {"city": "Prague"}}))
case(K, ("food in Mexico City", {}), ("wrong city, Bangkok", {"ctx": {"city": "Bangkok"}}))
case(K, ("plan 3 days in Paris", {"itinerary": True}), ("not Paris, London", {"ctx": {"city": "London"}}))
case(K, ("culture of Tokyo", {}), ("je voulais Singapour", {"ctx": {"city": "Singapore"}}))
case(K, ("budget for Rome", {}), ("sorry, Rio", {"ctx": {"city": "Rio de Janeiro"}}))
case(K, ("what to eat in Dubai", {}), ("no no, Dubai is right but I want attractions", {"intent": "attractions", "ctx": {"city": "Dubai"}}))
case(K, ("plan 3 days in Agadir", {}), ("non, Essaouira", {"ctx": {"city": "Essaouira"}}))
case(K, ("transport in London", {}), ("actually I meant the weather", {"intent": "weather", "ctx": {"city": "London"}}))

# --- 5. plusieurs demandes dans un message --------------------------------------------------------------------------
M = "multi_intent"
W, FD, TR, BU, AT = ["weather", "météo", "°C", "climate", "climat", "temperature", "température"], ["restaurant", "eat", "cuisine", "manger", "food", "dish", "plat"], \
    ["metro", "métro", "airport", "aéroport", "train", "bus", "taxi", "tram", "transport"], ["budget", "€", "eur", "per day", "par jour", "cost", "coût"], \
    ["visit", "see", "museum", "musée", "monument", "attraction", "place", "lieu", "visiter", "voir"]
for say, groups in [
    ("what's the weather in Rome in May and where should I eat?", [W, FD]),
    ("quel temps à Lisbonne en juin et comment se déplacer ?", [W, TR]),
    ("how much does a day in Tokyo cost and what are the top sights?", [BU, AT]),
    ("où manger à Madrid et que visiter ?", [FD, AT]),
    ("tell me about the metro in Paris and the budget per day", [TR, BU]),
    ("weather in Prague in October, plus good restaurants", [W, FD]),
    ("what to see in Vienna and how do I get there from the airport", [AT, TR]),
    ("budget pour Athènes et météo en juillet", [BU, W]),
    ("restaurants in Berlin and local customs please", [FD, ["custom", "etiquette", "coutume", "tradition", "culture"]]),
    ("is Dubai expensive and what's the weather in December?", [BU, W]),
    ("monuments à Rome et où dormir ?", [AT, ["hotel", "hôtel", "sleep", "dormir", "accommodation", "hébergement"]]),
    ("tell me what to eat in Istanbul and how to move around", [FD, TR]),
    ("meteo a Barcelone en aout et que faire ?", [W, AT]),
    ("how do I get around Singapore and what does it cost per day", [TR, BU]),
    ("climate in Cairo in July and the must-see places", [W, AT]),
    ("compare Rome and Athens and tell me the weather in May", [["rome"], ["athens", "athènes"], W]),
    ("what to see in Amsterdam, where to eat, and how to get around", [AT, FD, TR]),
    ("cuisine locale à Tunis et budget quotidien", [FD, BU]),
    ("budget for London and best time to visit", [BU, ["best", "meilleur", "month", "mois", "season", "saison"]]),
    ("quels transports à Marrakech et que manger ?", [TR, FD]),
    ("weather in Lisbon in March and plan 3 days there", [W, ["day", "jour"]]),
    ("tell me about Chefchaouen and its weather in April", [["chefchaouen"], W]),
    ("customs in Bangkok and street food", [["custom", "etiquette", "culture", "coutume"], FD]),
    ("hi, plan 3 days in Prague", [["prague"]]),
    ("thanks! now what's the weather in Tokyo in March?", [W]),
]:
    case(M, (say, {"reply_all": groups}))

# --- 6. villes inconnues -------------------------------------------------------------------------------------
U = "unknown_city"
NODATA = ["database", "base de données", "don't have", "do not have", "pas de données", "n'ai pas", "no data", "not in my", "pas dans ma", "dans ma base", "my database", "pas (encore)", "(yet)", "unknown", "inconnu", "don't know", "ne connais pas"]
for say in ["tell me about Narnia", "plan 3 days in Atlantis", "what to see in Wakanda", "où manger à Poudlard ?", "weather in Gotham in May",
            "budget for Mordor", "parle-moi de Eldorado", "plan 5 jours à Neverland", "transport in Hogsmeade", "tell me about Springfield",
            "what to visit in Zubrowka", "culture in Narnialand", "restaurants in Xanadu", "info sur Brocéliande", "plan 2 days in Shangri-La",
            "météo à Atlantide", "tell me about Lilliput", "how to get around in Lapland City", "plan 3 days in Zxqvtown", "what to eat in Blorptown"]:
    case(U, (say, {"reply_any": NODATA, "itinerary": False, "reply_none": ["Colosseum", "Eiffel"], "ctx": {"city": None}}))

# --- 7. budgets impossibles ----------------------------------------------------------------------------------
B = "impossible_budget"
LOW = ["low", "tight", "bas", "serré", "insufficient", "insuffisant", "not enough", "pas assez", "minimum", "unrealistic", "irréaliste", "estimate", "estimation", "limit"]
for say in ["plan 7 days in Tokyo for 50 euros", "prépare 10 jours à Dubaï avec 100 euros", "plan 5 days in New York with a budget of 30 dollars",
            "plan 14 days in Paris for 200 euros", "plan 3 days in Singapore with 20 euros", "7 jours à Londres avec 80 euros",
            "plan 4 days in Rome for 15 euros total", "plan 10 days in Tokyo, 100 MAD", "5 jours à Zurich pour 10 euros", "plan 2 days in Dubai with 5 euros",
            "plan 30 days in Paris for 300 euros", "plan 7 days in Amsterdam for 60 euros", "6 jours à New York avec 50 dh", "plan 9 days in Sydney for 40 euros",
            "plan 5 days in Barcelona with 1 euro", "plan 3 days in Marrakech for 5 dh", "plan 8 days in Bangkok with 20 euros", "plan 4 days in Cairo for 0 euros",
            "plan 12 days in Rio de Janeiro for 90 euros", "plan 6 days in Cape Town for 25 euros"]:
    case(B, (say, {"reply_any": LOW}))

# --- 8. modifications d'itinéraire ---------------------------------------------------------------------------
E = "itinerary_edit"
for city, days in [("Marrakech", 3), ("Rome", 4), ("Lisbon", 3), ("Tokyo", 3), ("Prague", 4), ("Istanbul", 3), ("Madrid", 3), ("Vienna", 3)]:
    case(E, (f"plan {days} days in {city}", {"itinerary": True, "itin_days": days}), ("add one more day", {"itin_days": days + 1}))
    case(E, (f"plan {days} days in {city}", {"itinerary": True}), ("make it cheaper", {"itinerary": True, "reply_none": ["pas compris", "didn't understand"]}))
for city in ["Berlin", "Athens", "Barcelona", "Cairo"]:
    case(E, (f"plan 3 days in {city}", {"itinerary": True}), ("make day 2 more relaxed", {"unchanged_days": [1, 3]}))
    case(E, (f"plan 3 days in {city}", {"itinerary": True}), ("remove the last day", {"itin_days": 2}))
case(E, ("plan 3 days in Marrakech", {"itinerary": True}), ("swap day 1 and day 3", {"itinerary": True, "itin_days": 3}))
case(E, ("plan 4 days in Rome", {"itinerary": True}), ("remplace le musée du jour 1", {"itinerary": True, "unchanged_days": [2, 3, 4]}))
case(E, ("plan 3 days in Lisbon", {"itinerary": True}), ("add a beach", {"itinerary": True}))
case(E, ("plan 3 days in Paris", {"itinerary": True}), ("more food please", {"itinerary": True}))
case(E, ("plan 3 days in Tokyo", {"itinerary": True}), ("make it purple", {"reply_any": ["understand", "compris", "try", "essayez", "précis", "specific", "rephrase", "reformul"], "itin_days": 3}))
case(E, ("make my itinerary cheaper", {"reply_any": ["city", "ville", "itinerary", "itinéraire", "plan", "create", "créer", "first", "d'abord"], "itinerary": False}))
case(E, ("plan 3 days in Vienna", {"itinerary": True}), ("ajoute un jour", {"itin_days": 4}), ("supprime le dernier jour", {"itin_days": 3}))
case(E, ("plan 2 days in Cairo", {"itinerary": True}), ("add two days", {"itin_days": 4}))

# --- 9. extraction d'entités ciblée --------------------------------------------------------------------------
N = "entities"
for say, ent in [
    ("plan 5 days in Rome with 1200 euros", {"city": "Rome", "days": 5, "budget_amount": 1200, "currency": "EUR"}),
    ("7 jours à Tokyo avec 15000 dh", {"city": "Tokyo", "days": 7, "budget_amount": 15000, "currency": "MAD"}),
    ("a long weekend in Prague in October", {"city": "Prague", "month": 10}),
    ("une semaine à Lisbonne en mai", {"city": "Lisbon", "days": 7, "month": 5}),
    ("2 weeks in Bangkok, 2500 usd", {"city": "Bangkok", "days": 14, "budget_amount": 2500, "currency": "USD"}),
    ("trip to Vienna, $800, 4 days", {"city": "Vienna", "days": 4, "budget_amount": 800, "currency": "USD"}),
    ("deux jours à Madrid", {"city": "Madrid", "days": 2}),
    ("three days in Athens in june", {"city": "Athens", "days": 3, "month": 6}),
    ("budget 3 000 € pour Dubaï", {"city": "Dubai", "budget_amount": 3000, "currency": "EUR"}),
    ("5-day trip to Cairo in february", {"city": "Cairo", "days": 5, "month": 2}),
    ("weekend à Amsterdam en décembre", {"city": "Amsterdam", "month": 12}),
    ("I have £500 for Barcelona", {"city": "Barcelona", "budget_amount": 500, "currency": "GBP"}),
    ("10 days in Cape Town in january with 2000 eur", {"city": "Cape Town", "days": 10, "month": 1, "budget_amount": 2000}),
    ("4 jours à Tunis en juillet pour 500 euros", {"city": "Tunis", "days": 4, "month": 7, "budget_amount": 500}),
    ("Istanbul in april", {"city": "Istanbul", "month": 4}),
    ("1 day in Berlin", {"city": "Berlin", "days": 1}),
    ("Singapore 6 days 1800 euros", {"city": "Singapore", "days": 6, "budget_amount": 1800}),
    ("trois jours à Rabat en août", {"city": "Rabat", "days": 3, "month": 8}),
    ("what is the weather like in London", {"city": "London", "days": None, "budget_amount": None}),
    ("where can I go with 700 euros", {"budget_amount": 700, "city": None}),
]:
    case(N, (say, {"ent": ent}))


def build():
    for i, c in enumerate(C):
        c["id"] = f"{c['cat'][:4]}-{i:03d}"
        c["split"] = "heldout" if i % 5 in (0, 3) else "dev"   # 40 % réservés, jamais utilisés pour régler le moteur
    return C


if __name__ == "__main__":
    cases = build()
    Path(__file__).with_name("cases.json").write_text(json.dumps(cases, ensure_ascii=False, indent=1), "utf8")
    from collections import Counter
    print(len(cases), "cas", dict(Counter(c["cat"] for c in cases)), dict(Counter(c["split"] for c in cases)))
