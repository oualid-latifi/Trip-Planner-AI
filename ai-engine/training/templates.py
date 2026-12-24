"""Gabarits de phrases par intention et par langue. TRAIN et TEST sont des listes DISJOINTES de gabarits
(le jeu de test contient des formulations jamais vues à l'entraînement)."""

# Format : TEMPLATES[langue][intention] = (liste_train, liste_test)
T = {"en": {}, "fr": {}}

T["en"]["greeting"] = (
    ["hi", "hello", "hey there", "good morning", "good evening", "hello assistant", "hi, how are you?", "hey", "yo",
     "greetings", "hello trip planner", "hey, anyone there?", "hi there!", "good afternoon"],
    ["howdy", "hello! good to see you", "hi bot", "what's up", "salutations", "hiya"])
T["en"]["recommend_destination"] = (
    ["where should I go for {n} days with {budget}?", "suggest a destination for my holiday", "I want to go somewhere {interest}",
     "recommend a good city for {interest} in {month}", "where can I travel with a small budget?", "best place to visit in {month}?",
     "I need ideas for a trip with {budget}", "any destination ideas for a {interest} trip?", "where to go for a honeymoon",
     "suggest somewhere warm in {month}", "what is a good cheap destination?", "help me choose where to travel",
     "give me trip ideas", "which city is best for {interest}?", "I don't know where to go, any suggestions?"],
    ["recommend me a place to spend my vacation", "can you propose destinations for {interest} lovers?", "somewhere cheap to go in {month}?",
     "where would you send me for {n} days?", "looking for a city break idea", "top places to travel for {interest}"])
T["en"]["city_info"] = (
    ["tell me about {city}", "what is {city} like?", "give me some information about {city}", "describe {city}", "{city} overview",
     "is {city} a good place to visit?", "I want to know more about {city}", "what should I know about {city}?", "facts about {city}",
     "info on {city}", "how big is {city}?", "which language do they speak in {city}?", "what currency is used in {city}?", "tell me {city} basics"],
    ["what's {city} all about?", "can you introduce {city} to me?", "{city}, what is it known for?", "general info {city} please",
     "is {city} worth it?", "background on {city}"])
T["en"]["culture"] = (
    ["what are the local customs in {city}?", "how should I dress in {city}?", "any etiquette tips for {city}?", "what are the traditions in {city}?",
     "is it ok to take photos of people in {city}?", "what festivals are in {city}?", "do I need to tip in {city}?",
     "are there religious rules to respect in {city}?", "useful phrases for {city}", "how do I greet people in {city}?",
     "cultural dos and don'ts in {city}", "is {city} safe for tourists?", "what should I avoid doing in {city}?", "local culture of {city}"],
    ["what's the dress code in {city}?", "tell me about the culture of {city}", "which local words should I learn for {city}?",
     "manners to know in {city}", "are there any holidays in {city} I should know?", "cultural tips for visiting {city}"])
T["en"]["food"] = (
    ["where can I eat in {city}?", "what is the typical food in {city}?", "best restaurants in {city}", "what local dishes should I try in {city}?",
     "recommend a cheap place to eat in {city}", "street food in {city}?", "vegetarian options in {city}?", "good cafes in {city}",
     "what do people eat in {city}?", "traditional meals of {city}", "I'm hungry, where to eat in {city}", "famous dishes {city}",
     "food spots {city}", "what to drink in {city}?"],
    ["any must-try dishes in {city}?", "where do locals eat in {city}?", "tell me about the cuisine of {city}", "good place for dinner in {city}",
     "halal food in {city}?", "what's the food scene in {city}"])
T["en"]["attractions"] = (
    ["what to see in {city}?", "top attractions in {city}", "what are the best places to visit in {city}?", "museums in {city}",
     "things to do in {city}", "must-see sights in {city}", "tourist spots in {city}", "what can I visit in {city}?",
     "historical sites in {city}", "any parks or gardens in {city}?", "what is there to do in {city} at night?", "best viewpoints in {city}",
     "places to visit {city}", "activities in {city}"],
    ["which monuments should I visit in {city}?", "show me the highlights of {city}", "what's worth seeing in {city}?",
     "fun things in {city} for kids", "sightseeing options in {city}", "recommend activities in {city}"])
T["en"]["transport"] = (
    ["how do I get to {city}?", "how to get around in {city}?", "is there a metro in {city}?", "how far is the airport from {city} center?",
     "taxi or bus in {city}?", "train to {city}", "public transport in {city}", "do I need a car in {city}?",
     "how to go from the airport to {city}?", "best way to move around {city}", "bus station in {city}", "flights to {city}",
     "is {city} walkable?", "transport options {city}"],
    ["how can I travel around {city}?", "what's the cheapest way to reach {city}?", "are taxis reliable in {city}?",
     "getting from the airport into {city}", "is there a train station in {city}?", "how do people commute in {city}"])
T["en"]["weather"] = (
    ["what's the weather like in {city}?", "best time to visit {city}?", "is it hot in {city} in {month}?", "will it rain in {city} in {month}?",
     "climate of {city}", "how cold is {city} in winter?", "temperature in {city} in {month}", "when is the rainy season in {city}?",
     "should I bring a jacket to {city} in {month}?", "weather {city} {month}", "is {month} a good month for {city}?",
     "how hot does {city} get?", "what is the climate in {city}", "when should I go to {city}?"],
    ["what temperatures should I expect in {city} in {month}?", "is {city} rainy in {month}?", "ideal season for {city}",
     "how's the weather in {city} during {month}", "pack for {city} in {month}: hot or cold?", "tell me about the climate there in {month}"])
T["en"]["budget"] = (
    ["how much does a trip to {city} cost?", "what's the daily budget for {city}?", "is {city} expensive?", "how much money do I need for {n} days in {city}?",
     "cost of living for tourists in {city}", "average prices in {city}", "can I visit {city} with {budget}?", "cheap or expensive {city}?",
     "how much should I budget per day in {city}?", "price of a meal in {city}", "estimate my expenses for {city}",
     "is {budget} enough for {n} days in {city}?", "budget for {city}", "how much for a week in {city}"],
    ["what will {n} days in {city} cost me?", "is {city} affordable?", "give me a cost estimate for {city}", "how pricey is {city}?",
     "will {budget} be enough in {city}?", "money needed for a trip to {city}"])
T["en"]["create_itinerary"] = (
    ["plan {n} days in {city}", "create an itinerary for {city}", "I want to visit {city} for {n} days with {budget}", "make me a {n}-day trip to {city}",
     "build a travel plan for {city}", "generate an itinerary: {city}, {n} days, {interest}", "organize my trip to {city}",
     "plan my holiday in {city} for {n} days", "I'd like a program for {n} days in {city}", "{n} days in {city} {budget}",
     "can you plan a trip to {city}?", "itinerary {city} {n} days", "prepare a {interest} trip in {city}", "design my {n} day visit to {city}"],
    ["put together a schedule for {n} days in {city}", "I need a day by day plan for {city}", "could you set up a {n}-day trip to {city} for me?",
     "help me plan a {interest} weekend in {city}", "program for {city}, {n} days, small budget", "map out {n} days in {city}"])
T["en"]["modify_itinerary"] = (
    ["make day 2 more relaxed", "replace the museum", "make it cheaper", "add one more day", "remove the last activity", "swap day 1 and day 2",
     "I want fewer activities on day {d}", "change the restaurant on day {d}", "add more food spots", "reduce the budget of my trip",
     "make the program less tiring", "add a beach day", "replace the first activity of day {d}", "can you shorten the trip by a day?"],
    ["day {d} is too busy, lighten it", "swap the museum for something outdoors", "lower the cost of the plan",
     "include one extra day for relaxing", "drop the market visit", "update my itinerary to be cheaper"])
T["en"]["compare_cities"] = (
    ["{city} or {city2}?", "compare {city} and {city2}", "which is better, {city} or {city2}?", "{city} vs {city2}", "difference between {city} and {city2}",
     "should I go to {city} or {city2}?", "is {city} cheaper than {city2}?", "{city} versus {city2} for {interest}",
     "which city is better for {interest}: {city} or {city2}?", "help me choose between {city} and {city2}", "what's better {city} or {city2}",
     "compare {city} with {city2} please", "{city} and {city2}, which one?", "pros and cons of {city} vs {city2}"],
    ["I can't decide between {city} and {city2}", "is {city2} better than {city}?", "how does {city} stack up against {city2}?",
     "pick one: {city} or {city2}", "contrast {city} and {city2}", "{city2} or {city}, your opinion?"])
T["en"]["help"] = (
    ["what can you do?", "help", "how does this work?", "what can I ask you?", "I need help using the app", "show me your features",
     "how do I use you?", "what are your capabilities?", "can you help me?", "what kind of questions can you answer?",
     "give me examples of what to ask", "how can you assist me?", "instructions please", "what do you know?"],
    ["help me understand what you offer", "what are you able to do?", "guide me on how to talk to you", "list your functions",
     "how can I use this assistant?", "what is this bot for?"])
T["en"]["out_of_scope"] = (
    ["tell me a joke", "who won the football match yesterday?", "how do I cook pasta?", "what is the meaning of life?", "write me a poem",
     "what's the price of bitcoin?", "solve this equation 2x+3=7", "who is the president of the united states?", "how do I fix my laptop?",
     "recommend a good movie", "what's your favorite color?", "translate this sentence into german", "give me a python script",
     "how to lose weight fast?", "what is the capital of mathematics?"],
    ["can you write my homework?", "what is 15 times 12?", "tell me about the stock market", "who invented the telephone?", "play some music",
     "how do I change a tire?"])

T["fr"]["greeting"] = (
    ["salut", "bonjour", "bonsoir", "coucou", "hello", "salut ça va ?", "bonjour assistant", "hey", "slt", "bjr", "bonne journée", "salam",
     "bonjour, vous êtes là ?", "wesh"],
    ["re bonjour", "yo ça va ?", "salutations", "bonjour à vous", "coucou toi", "hello bot"])
T["fr"]["recommend_destination"] = (
    ["où partir pour {n} jours avec {budget} ?", "propose-moi une destination pour mes vacances", "je veux aller quelque part {interest}",
     "une bonne ville pour {interest} en {month} ?", "où voyager avec un petit budget ?", "meilleur endroit à visiter en {month} ?",
     "j'ai besoin d'idées de voyage avec {budget}", "des idées de destination pour un voyage {interest} ?", "où aller pour une lune de miel",
     "suggère un endroit chaud en {month}", "quelle est une bonne destination pas chère ?", "aide-moi à choisir où voyager",
     "donne-moi des idées de voyage", "quelle ville est la meilleure pour {interest} ?", "je ne sais pas où aller, des suggestions ?"],
    ["conseille-moi un endroit pour mes congés", "tu peux proposer des destinations pour les amateurs de {interest} ?", "un endroit pas cher en {month} ?",
     "où m'enverrais-tu pendant {n} jours ?", "je cherche une idée de city break", "top des endroits où voyager pour {interest}"])
T["fr"]["city_info"] = (
    ["parle-moi de {city}", "{city} c'est comment ?", "donne-moi des infos sur {city}", "décris {city}", "présentation de {city}", "{city} vaut le coup ?",
     "je veux en savoir plus sur {city}", "que dois-je savoir sur {city} ?", "informations sur {city}", "c'est grand {city} ?",
     "quelle langue parle-t-on à {city} ?", "quelle monnaie utilise-t-on à {city} ?", "les bases sur {city}", "présente-moi {city}"],
    ["{city}, c'est connu pour quoi ?", "tu peux me présenter {city} ?", "renseignements généraux {city} svp", "est-ce que {city} mérite le détour ?",
     "c'est quoi {city} ?", "contexte sur {city}"])
T["fr"]["culture"] = (
    ["quelles sont les coutumes locales à {city} ?", "comment s'habiller à {city} ?", "des conseils d'étiquette pour {city} ?", "quelles sont les traditions à {city} ?",
     "on peut photographier les gens à {city} ?", "quels festivals à {city} ?", "faut-il laisser un pourboire à {city} ?",
     "y a-t-il des règles religieuses à respecter à {city} ?", "phrases utiles pour {city}", "comment saluer les gens à {city} ?",
     "ce qu'il faut faire et ne pas faire à {city}", "est-ce sûr pour les touristes à {city} ?", "que faut-il éviter à {city} ?", "la culture de {city}"],
    ["quel code vestimentaire à {city} ?", "parle-moi de la culture de {city}", "quels mots locaux apprendre pour {city} ?", "les bonnes manières à {city}",
     "y a-t-il des jours fériés à {city} à connaître ?", "conseils culturels pour visiter {city}"])
T["fr"]["food"] = (
    ["où manger à {city} ?", "quelle est la cuisine typique de {city} ?", "meilleurs restaurants à {city}", "quels plats locaux goûter à {city} ?",
     "un endroit pas cher pour manger à {city}", "street food à {city} ?", "des options végétariennes à {city} ?", "bons cafés à {city}",
     "que mangent les gens à {city} ?", "plats traditionnels de {city}", "j'ai faim, où manger à {city}", "spécialités de {city}",
     "bonnes adresses resto {city}", "que boire à {city} ?"],
    ["des plats incontournables à {city} ?", "où mangent les locaux à {city} ?", "parle-moi de la gastronomie de {city}", "un bon endroit pour dîner à {city}",
     "de la nourriture halal à {city} ?", "comment est la scène culinaire à {city}"])
T["fr"]["attractions"] = (
    ["que voir à {city} ?", "principales attractions de {city}", "quels sont les meilleurs endroits à visiter à {city} ?", "musées à {city}", "que faire à {city} ?",
     "sites incontournables de {city}", "lieux touristiques à {city}", "que puis-je visiter à {city} ?", "sites historiques à {city}",
     "des parcs ou jardins à {city} ?", "que faire à {city} le soir ?", "meilleurs points de vue à {city}", "lieux à visiter {city}", "activités à {city}"],
    ["quels monuments visiter à {city} ?", "montre-moi les temps forts de {city}", "qu'est-ce qui vaut le coup à {city} ?",
     "des choses amusantes à {city} avec des enfants", "options de visite à {city}", "propose des activités à {city}"])
T["fr"]["transport"] = (
    ["comment aller à {city} ?", "comment se déplacer à {city} ?", "y a-t-il un métro à {city} ?", "à quelle distance est l'aéroport du centre de {city} ?",
     "taxi ou bus à {city} ?", "train pour {city}", "transports en commun à {city}", "faut-il une voiture à {city} ?", "comment aller de l'aéroport à {city} ?",
     "meilleur moyen de circuler à {city}", "gare routière à {city}", "vols pour {city}", "{city} se visite à pied ?", "moyens de transport {city}"],
    ["comment circuler dans {city} ?", "quel est le moyen le moins cher d'arriver à {city} ?", "les taxis sont-ils fiables à {city} ?",
     "de l'aéroport vers le centre de {city}", "y a-t-il une gare à {city} ?", "comment les gens se déplacent à {city}"])
T["fr"]["weather"] = (
    ["quel temps fait-il à {city} ?", "meilleure période pour visiter {city} ?", "fait-il chaud à {city} en {month} ?", "va-t-il pleuvoir à {city} en {month} ?",
     "climat de {city}", "il fait quel froid à {city} en hiver ?", "température à {city} en {month}", "quand est la saison des pluies à {city} ?",
     "faut-il une veste à {city} en {month} ?", "météo {city} {month}", "{month} est-il un bon mois pour {city} ?", "jusqu'à quelle température à {city} ?",
     "quel est le climat à {city}", "quand partir à {city} ?"],
    ["quelles températures prévoir à {city} en {month} ?", "est-ce qu'il pleut à {city} en {month} ?", "saison idéale pour {city}",
     "comment est la météo à {city} en {month}", "chaud ou froid à {city} en {month} pour la valise ?", "parle-moi du climat là-bas en {month}"])
T["fr"]["budget"] = (
    ["combien coûte un voyage à {city} ?", "quel budget par jour pour {city} ?", "{city} est-elle chère ?", "combien d'argent pour {n} jours à {city} ?",
     "coût de la vie pour un touriste à {city}", "prix moyens à {city}", "puis-je visiter {city} avec {budget} ?", "{city} pas cher ou cher ?",
     "combien prévoir par jour à {city} ?", "prix d'un repas à {city}", "estime mes dépenses pour {city}", "{budget} suffisent pour {n} jours à {city} ?",
     "budget pour {city}", "combien pour une semaine à {city}"],
    ["combien me coûteront {n} jours à {city} ?", "{city} est-elle abordable ?", "donne-moi une estimation des coûts pour {city}", "c'est cher {city} ?",
     "{budget} ça passe à {city} ?", "l'argent nécessaire pour un voyage à {city}"])
T["fr"]["create_itinerary"] = (
    ["planifie {n} jours à {city}", "crée un itinéraire pour {city}", "je veux visiter {city} pendant {n} jours avec {budget}", "fais-moi un voyage de {n} jours à {city}",
     "construis un programme pour {city}", "génère un itinéraire : {city}, {n} jours, {interest}", "organise mon voyage à {city}",
     "planifie mes vacances à {city} pour {n} jours", "j'aimerais un programme de {n} jours à {city}", "{n} jours à {city} {budget}",
     "peux-tu planifier un voyage à {city} ?", "itinéraire {city} {n} jours", "prépare un voyage {interest} à {city}", "conçois mon séjour de {n} jours à {city}"],
    ["monte-moi un planning de {n} jours à {city}", "il me faut un programme jour par jour pour {city}", "tu peux m'organiser {n} jours à {city} ?",
     "aide-moi à planifier un week-end {interest} à {city}", "programme pour {city}, {n} jours, petit budget", "dessine-moi {n} jours à {city}"])
T["fr"]["modify_itinerary"] = (
    ["rends le jour 2 plus tranquille", "remplace le musée", "rends-le moins cher", "ajoute un jour de plus", "supprime la dernière activité",
     "échange le jour 1 et le jour 2", "je veux moins d'activités le jour {d}", "change le restaurant du jour {d}", "ajoute plus d'endroits pour manger",
     "réduis le budget de mon voyage", "rends le programme moins fatigant", "ajoute une journée plage", "remplace la première activité du jour {d}",
     "peux-tu raccourcir le voyage d'un jour ?"],
    ["le jour {d} est trop chargé, allège-le", "remplace le musée par quelque chose en plein air", "baisse le coût du programme",
     "ajoute une journée de plus pour se détendre", "enlève la visite du marché", "mets à jour mon itinéraire pour qu'il soit moins cher"])
T["fr"]["compare_cities"] = (
    ["{city} ou {city2} ?", "compare {city} et {city2}", "lequel est mieux, {city} ou {city2} ?", "{city} vs {city2}", "différence entre {city} et {city2}",
     "dois-je aller à {city} ou {city2} ?", "{city} est-elle moins chère que {city2} ?", "{city} contre {city2} pour {interest}",
     "quelle ville pour {interest} : {city} ou {city2} ?", "aide-moi à choisir entre {city} et {city2}", "c'est mieux {city} ou {city2} ?",
     "compare {city} avec {city2} stp", "{city} et {city2}, laquelle ?", "avantages et inconvénients de {city} vs {city2}"],
    ["je n'arrive pas à choisir entre {city} et {city2}", "{city2} est-elle mieux que {city} ?", "que vaut {city} face à {city2} ?",
     "choisis : {city} ou {city2}", "oppose {city} et {city2}", "{city2} ou {city}, ton avis ?"])
T["fr"]["help"] = (
    ["que peux-tu faire ?", "aide", "comment ça marche ?", "que puis-je te demander ?", "j'ai besoin d'aide pour utiliser l'application",
     "montre-moi tes fonctionnalités", "comment t'utiliser ?", "quelles sont tes capacités ?", "peux-tu m'aider ?", "à quelles questions peux-tu répondre ?",
     "donne-moi des exemples de questions", "comment peux-tu m'assister ?", "mode d'emploi svp", "que sais-tu faire ?"],
    ["aide-moi à comprendre ce que tu proposes", "tu es capable de quoi ?", "guide-moi pour te parler", "liste tes fonctions",
     "comment utiliser cet assistant ?", "à quoi sert ce bot ?"])
T["fr"]["out_of_scope"] = (
    ["raconte-moi une blague", "qui a gagné le match de foot hier ?", "comment cuisiner des pâtes ?", "quel est le sens de la vie ?", "écris-moi un poème",
     "quel est le prix du bitcoin ?", "résous cette équation 2x+3=7", "qui est le président de la France ?", "comment réparer mon ordinateur ?",
     "recommande-moi un bon film", "quelle est ta couleur préférée ?", "traduis cette phrase en allemand", "donne-moi un script python",
     "comment perdre du poids vite ?", "quelle est la capitale des mathématiques ?"],
    ["peux-tu faire mes devoirs ?", "combien font 15 fois 12 ?", "parle-moi de la bourse", "qui a inventé le téléphone ?", "mets de la musique",
     "comment changer un pneu ?"])

SLOTS = {
    "en": {"interest": ["culture", "beach", "food", "nature", "shopping", "history", "adventure", "relaxing", "nightlife", "family"],
           "month": ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
           "budget": ["3000 DH", "500 euros", "a small budget", "$1200", "2000 MAD", "1500 euros", "a tight budget", "800 EUR"]},
    "fr": {"interest": ["culture", "plage", "gastronomie", "nature", "shopping", "histoire", "aventure", "détente", "vie nocturne", "famille"],
           "month": ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
           "budget": ["3000 DH", "500 euros", "un petit budget", "1200 $", "2000 MAD", "1500 euros", "un budget serré", "800 EUR"]},
}
