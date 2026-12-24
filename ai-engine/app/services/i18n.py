"""Libellés et gabarits de réponse (plusieurs variantes par clé pour éviter la répétition)."""
from __future__ import annotations

import zlib

MONTH_NAMES = {
    "en": ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    "fr": ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
}
CATEGORY_LABEL = {
    "en": {"CULTURE": "culture", "NATURE": "nature", "FOOD": "food", "SHOPPING": "shopping", "SPORT": "sport", "RELAX": "relaxation", "OTHER": "other"},
    "fr": {"CULTURE": "culture", "NATURE": "nature", "FOOD": "gastronomie", "SHOPPING": "shopping", "SPORT": "sport", "RELAX": "détente", "OTHER": "autre"},
}
INTEREST_LABEL = {
    "en": {"culture": "culture", "history": "history", "food": "food", "nature": "nature", "beach": "beaches", "shopping": "shopping", "relax": "relaxation",
           "adventure": "adventure", "nightlife": "nightlife", "family": "family activities", "sport": "sport", "photography": "photography", "architecture": "architecture"},
    "fr": {"culture": "la culture", "history": "l'histoire", "food": "la gastronomie", "nature": "la nature", "beach": "les plages", "shopping": "le shopping",
           "relax": "la détente", "adventure": "l'aventure", "nightlife": "la vie nocturne", "family": "les activités en famille", "sport": "le sport",
           "photography": "la photographie", "architecture": "l'architecture"},
}

T = {
 "greeting": {
   "en": ["Hello! I'm your travel assistant. Tell me a city, a trip length or a budget and I'll help you plan.", "Hi there! Ready to plan a trip? Ask me about a city or ask for an itinerary.",
          "Hey! Where would you like to go?"],
   "fr": ["Bonjour ! Je suis votre assistant voyage. Donnez-moi une ville, une durée ou un budget et je vous aide à planifier.", "Salut ! Prêt à préparer un voyage ? Posez-moi une question sur une ville ou demandez un itinéraire.",
          "Coucou ! Où aimeriez-vous partir ?"]},
 "help": {
   "en": ["I can describe a city, tell you what to see, eat and how to get around, give weather and budget estimates, compare two cities, suggest destinations and build or edit a day-by-day itinerary. Try: “3 days in Marrakech, small budget”.",
          "Ask me about any city in my data (food, culture, transport, weather, budget), compare two cities, get destination ideas, or say “plan 4 days in Rome” to get an itinerary you can edit."],
   "fr": ["Je peux décrire une ville, dire quoi voir, où manger et comment se déplacer, donner la météo et des budgets estimés, comparer deux villes, suggérer des destinations et créer ou modifier un itinéraire jour par jour. Essayez : « 3 jours à Marrakech, petit budget ».",
          "Interrogez-moi sur une ville de ma base (cuisine, culture, transport, météo, budget), comparez deux villes, demandez des idées de destinations, ou dites « planifie 4 jours à Rome » pour obtenir un itinéraire modifiable."]},
 "oos": {
   "en": ["That's outside what I can help with: I only handle travel planning. Want to explore a destination instead?", "Sorry, I'm focused on trips and destinations. I can help with a city, a budget or an itinerary."],
   "fr": ["Cela dépasse mon domaine : je m'occupe uniquement de planification de voyages. Voulez-vous explorer une destination ?", "Désolé, je me concentre sur les voyages et les destinations. Je peux aider pour une ville, un budget ou un itinéraire."]},
 "ask_city": {
   "en": ["Which city are you interested in?", "Sure, for which city?"], "fr": ["Quelle ville vous intéresse ?", "Bien sûr, pour quelle ville ?"]},
 "ask_days": {
   "en": ["How many days will you stay?", "For how many days should I plan it?"], "fr": ["Combien de jours comptez-vous rester ?", "Pour combien de jours dois-je le planifier ?"]},
 "ask_second_city": {
   "en": ["Which city should I compare {city} with?", "And which other city would you like to compare {city} to?"],
   "fr": ["Avec quelle ville voulez-vous comparer {city} ?", "Et quelle autre ville voulez-vous comparer à {city} ?"]},
 "unknown_city": {
   "en": ["I don't have data about {name} yet, so I won't guess. I can talk about: {examples}.", "Sorry, {name} isn't in my database (yet). I know: {examples}."],
   "fr": ["Je n'ai pas encore de données sur {name}, je préfère ne rien inventer. Je connais notamment : {examples}.", "Désolé, {name} n'est pas (encore) dans ma base. Je connais : {examples}."]},
 "low_conf": {
   "en": ["I'm not sure I understood. Do you want information about a city, destination ideas, or an itinerary?", "Could you rephrase? I can describe a city, compare two cities, or plan a trip."],
   "fr": ["Je ne suis pas sûr d'avoir compris. Voulez-vous des infos sur une ville, des idées de destinations ou un itinéraire ?", "Pouvez-vous reformuler ? Je peux décrire une ville, comparer deux villes ou planifier un voyage."]},
 "no_itinerary": {
   "en": ["There's no itinerary to modify yet. Tell me a city and a number of days and I'll create one first.", "I need an itinerary to edit. Ask me for one first, e.g. “3 days in Marrakech”."],
   "fr": ["Il n'y a pas encore d'itinéraire à modifier. Donnez-moi une ville et un nombre de jours et j'en crée un d'abord.", "Il me faut un itinéraire à modifier. Demandez-m'en un d'abord, par ex. « 3 jours à Marrakech »."]},
 "unknown_data": {"en": ["I don't have reliable data on that for {city}.", "That information isn't in my data for {city}, so I can't say."],
                  "fr": ["Je n'ai pas de données fiables à ce sujet pour {city}.", "Cette information n'est pas dans mes données pour {city}, je ne peux donc pas la donner."]},
 "city_info": {"en": ["{name} ({country}). {desc}", "Here's {name} in {country}: {desc}"], "fr": ["{name} ({country}). {desc}", "Voici {name}, en {country} : {desc}"]},
 "city_facts": {"en": ["Languages: {langs}. Currency: {cur}. Best months (estimate from climate data): {months}.", "Spoken: {langs}. Money: {cur}. Good months to go (estimate): {months}."],
                "fr": ["Langues : {langs}. Monnaie : {cur}. Meilleurs mois (estimation d'après le climat) : {months}.", "On y parle : {langs}. Monnaie : {cur}. Bons mois pour y aller (estimation) : {months}."]},
 "attractions": {"en": ["Top places in {city}: {items}.", "Worth seeing in {city}: {items}."], "fr": ["À voir à {city} : {items}.", "Les incontournables de {city} : {items}."]},
 "food": {"en": ["Where to eat in {city}: {items}.", "Food spots in {city} (from OpenStreetMap): {items}."], "fr": ["Où manger à {city} : {items}.", "Adresses à {city} (OpenStreetMap) : {items}."]},
 "transport": {"en": ["Getting to and around {city}: {items}.", "Transport in {city}: {items}."], "fr": ["Se rendre à {city} et s'y déplacer : {items}.", "Transports à {city} : {items}."]},
 "weather_month": {"en": ["In {city} in {month}: about {tmean}°C on average (highs around {tmax}°C), roughly {rain} mm of rain over about {days} rainy days.",
                          "{month} in {city}: mean {tmean}°C, highs near {tmax}°C, around {rain} mm of rain ({days} rainy days)."],
                   "fr": ["À {city} en {month} : environ {tmean} °C en moyenne (maximales vers {tmax} °C), à peu près {rain} mm de pluie sur {days} jours pluvieux.",
                          "{month} à {city} : {tmean} °C en moyenne, maximales vers {tmax} °C, environ {rain} mm de pluie ({days} jours de pluie)."]},
 "weather_year": {"en": ["{city}: warmest month is {warm} ({twarm}°C), coolest is {cold} ({tcold}°C), wettest is {wet}. Best months (estimate): {months}."],
                  "fr": ["{city} : mois le plus chaud {warm} ({twarm} °C), le plus frais {cold} ({tcold} °C), le plus pluvieux {wet}. Meilleurs mois (estimation) : {months}."]},
 "budget_city": {"en": ["Estimated daily budget per person in {city} (planning figures, not real prices): about {low} {cur} on a tight budget, {med} {cur} mid-range, {high} {cur} comfortable.",
                        "In {city}, expect roughly {low} / {med} / {high} {cur} per person per day (low / mid / high, estimates)."],
                 "fr": ["Budget quotidien estimé par personne à {city} (chiffres indicatifs, pas des prix réels) : environ {low} {cur} en petit budget, {med} {cur} en milieu de gamme, {high} {cur} en confort.",
                        "À {city}, comptez environ {low} / {med} / {high} {cur} par personne et par jour (bas / moyen / haut, estimations)."]},
 "budget_check": {"en": ["For {days} days and {travelers} traveler(s) that's about {total} {cur} at mid-range. Your budget of {budget} {cur} is {verdict}.",
                         "Over {days} days for {travelers}, a mid-range stay is about {total} {cur}; your {budget} {cur} is {verdict}."],
                  "fr": ["Pour {days} jours et {travelers} voyageur(s), comptez environ {total} {cur} en milieu de gamme. Votre budget de {budget} {cur} est {verdict}.",
                         "Sur {days} jours pour {travelers}, un séjour milieu de gamme coûte environ {total} {cur} ; vos {budget} {cur} sont {verdict}."]},
 "verdicts": {"en": {"ok": "comfortable", "tight": "tight but workable on a low-cost style", "short": "below the typical minimum for this city, so expect to prioritise free activities"},
              "fr": {"ok": "confortable", "tight": "serré mais faisable en style économique", "short": "inférieur au minimum habituel pour cette ville : privilégiez les activités gratuites"}},
 "compare": {"en": ["{a} vs {b}: daily budget (mid) {ba} vs {bb} {cur}. Best months: {ma} vs {mb}. Places in my data: {pa} vs {pb}. {extra}"],
             "fr": ["{a} vs {b} : budget quotidien (moyen) {ba} vs {bb} {cur}. Meilleurs mois : {ma} vs {mb}. Lieux dans ma base : {pa} vs {pb}. {extra}"]},
 "recommend": {"en": ["Here are destinations matching your wishes: {items}.", "Based on what you told me, I'd look at: {items}."], "fr": ["Voici des destinations qui correspondent : {items}.", "D'après vos critères, je regarderais : {items}."]},
 "itinerary_ready": {"en": ["Here is a {days}-day plan for {city}. Estimated budget about {budget} {cur} for {travelers} traveler(s) (estimate). Save it to your trip if you like it.",
                            "I built a {days}-day itinerary for {city} (estimated {budget} {cur}). You can save it or ask me to adjust it."],
                     "fr": ["Voici un programme de {days} jours à {city}. Budget estimé : environ {budget} {cur} pour {travelers} voyageur(s) (estimation). Enregistrez-le dans votre voyage s'il vous plaît.",
                            "J'ai préparé un itinéraire de {days} jours à {city} (environ {budget} {cur}, estimation). Vous pouvez l'enregistrer ou me demander de l'ajuster."]},
 "itinerary_modified": {"en": ["Done. {changes}", "Updated. {changes}"], "fr": ["C'est fait. {changes}", "Modifié. {changes}"]},
 "assume_budget": {"en": ["No budget given, so I assumed a mid-range style.", ""], "fr": ["Aucun budget indiqué : j'ai supposé un style milieu de gamme.", ""]},
 "very_low_budget": {"en": ["Your budget is below the usual minimum for {city} (about {low} {cur}/person/day), so I kept free or cheap activities and street food. It may still be too tight."],
                     "fr": ["Votre budget est inférieur au minimum habituel à {city} (environ {low} {cur}/personne/jour) : j'ai gardé des activités gratuites ou peu chères et de la street food. Cela reste peut-être trop serré."]},
 "few_places": {"en": ["My data has only {n} places for {city}, so some days are light."], "fr": ["Ma base ne contient que {n} lieux pour {city} : certaines journées sont légères."]},
 "long_trip": {"en": ["For a {days}-day trip I reused the best-rated areas and left free time; consider day trips for more variety."],
               "fr": ["Pour {days} jours, j'ai laissé du temps libre ; pensez aux excursions pour plus de variété."]},
}

QUICK = {
 "start": {"en": ["Plan 3 days in Marrakech", "Where should I go in May?", "What can you do?"], "fr": ["Planifie 3 jours à Marrakech", "Où partir en mai ?", "Que sais-tu faire ?"]},
 "city": {"en": ["What to see?", "Where to eat?", "Weather", "Budget", "Plan {days} days"], "fr": ["Que voir ?", "Où manger ?", "Météo", "Budget", "Planifie {days} jours"]},
 "after_itinerary": {"en": ["Make it cheaper", "Make day 2 more relaxed", "Add one day", "Add more food spots"], "fr": ["Rends-le moins cher", "Rends le jour 2 plus tranquille", "Ajoute un jour", "Ajoute des adresses pour manger"]},
 "unknown": {"en": ["Show cities", "Give me ideas", "What can you do?"], "fr": ["Voir les villes", "Donne-moi des idées", "Que sais-tu faire ?"]},
}


def pick(key: str, lang: str, seed: int, **fmt) -> str:
    variants = T[key].get(lang) or T[key]["en"]
    text = variants[zlib.crc32(f"{key}{seed}".encode()) % len(variants)]
    return text.format(**fmt) if fmt else text


def quick(key: str, lang: str, **fmt) -> list[str]:
    return [q.format(**fmt) for q in QUICK[key].get(lang, QUICK[key]["en"])]
