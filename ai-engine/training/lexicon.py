"""Augmentation par lexique : mots-clés de chaque thème x cadres de phrases génériques (avec/sans ville, avec « là-bas »).
Écrit une fois à partir de connaissances générales, sans consulter le jeu de test."""
LEX = {
 "en": {
  "food": ["food", "cuisine", "dishes", "restaurants", "eating out", "dinner", "lunch", "breakfast", "cafes", "street food", "snacks", "local meals", "halal food", "vegetarian food", "specialties", "drinks", "tea", "pastries", "gastronomy"],
  "culture": ["customs", "traditions", "etiquette", "dress code", "festivals", "religion", "local manners", "language tips", "common phrases", "safety", "public holidays", "social norms", "clothing rules", "tipping", "local culture", "scams to avoid"],
  "attractions": ["sights", "monuments", "museums", "landmarks", "tourist spots", "things to do", "activities", "historic sites", "parks", "gardens", "viewpoints", "palaces", "attractions", "excursions", "sightseeing", "day trips", "highlights"],
  "weather": ["weather", "climate", "temperature", "rain", "best season", "forecast", "snow", "humidity", "sunshine", "best time to go", "seasons", "heat"],
  "transport": ["transport", "metro", "buses", "taxis", "trains", "flights", "airport", "getting around", "car rental", "tram", "ferry", "public transit", "bike rental", "ride sharing"],
  "budget": ["prices", "costs", "budget", "expenses", "cost of living", "money needed", "daily spending", "accommodation prices", "average costs", "how expensive it is"],
  "city_info": ["overview", "history", "population", "official language", "currency", "general information", "introduction", "key facts", "location", "size", "what it is known for", "background"],
 },
 "fr": {
  "food": ["la nourriture", "la cuisine", "les plats", "les restaurants", "manger dehors", "le dîner", "le déjeuner", "le petit-déjeuner", "les cafés", "la street food", "les en-cas", "les repas locaux", "la nourriture halal", "la nourriture végétarienne", "les spécialités", "les boissons", "le thé", "les pâtisseries", "la gastronomie"],
  "culture": ["les coutumes", "les traditions", "l'étiquette", "le code vestimentaire", "les festivals", "la religion", "les bonnes manières", "les expressions locales", "les phrases courantes", "la sécurité", "les jours fériés", "les normes sociales", "la tenue à porter", "le pourboire", "la culture locale", "les arnaques à éviter"],
  "attractions": ["les curiosités", "les monuments", "les musées", "les lieux emblématiques", "les sites touristiques", "les choses à faire", "les activités", "les sites historiques", "les parcs", "les jardins", "les points de vue", "les palais", "les attractions", "les excursions", "les visites", "les excursions d'une journée", "les incontournables"],
  "weather": ["la météo", "le climat", "la température", "la pluie", "la meilleure saison", "les prévisions", "la neige", "l'humidité", "le soleil", "la meilleure période", "les saisons", "la chaleur"],
  "transport": ["les transports", "le métro", "les bus", "les taxis", "les trains", "les vols", "l'aéroport", "les déplacements", "la location de voiture", "le tramway", "le ferry", "les transports en commun", "la location de vélo", "le covoiturage"],
  "budget": ["les prix", "les coûts", "le budget", "les dépenses", "le coût de la vie", "l'argent nécessaire", "les dépenses quotidiennes", "les prix des hôtels", "les coûts moyens", "le niveau de prix"],
  "city_info": ["l'aperçu", "l'histoire", "la population", "la langue officielle", "la monnaie", "les infos générales", "une introduction", "les faits clés", "la situation géographique", "la taille", "la réputation", "le contexte"],
 }}
FRAMES = {
 "en": ["{kw} in {city}", "tell me about {kw} in {city}", "what about {kw} in {city}?", "any info on {kw} for {city}", "I'm curious about {kw} in {city}",
        "{kw}?", "and {kw}?", "what about {kw} there?", "and the {kw} there?", "{kw} there", "how about {kw}?", "{city} {kw}", "can you tell me about {kw} in {city}?"],
 "fr": ["{kw} à {city}", "parle-moi de {kw} à {city}", "et pour {kw} à {city} ?", "des infos sur {kw} pour {city}", "je suis curieux de {kw} à {city}",
        "{kw} ?", "et {kw} ?", "et {kw} là-bas ?", "et pour {kw} là-bas ?", "{kw} là-bas", "et côté {kw} ?", "{city} {kw}", "peux-tu me parler de {kw} à {city} ?"]}
OOS_TOPICS = {
 "en": ["cooking recipes", "python programming", "math homework", "football results", "politics", "movie stars", "the stock market", "jokes", "poetry", "movies", "pop music", "medical advice", "school essays", "car repair", "dating advice", "video games", "riddles", "bitcoin", "philosophy", "the news", "fashion trends", "my phone", "my boss", "gym workouts", "dog training", "chemistry"],
 "fr": ["les recettes de cuisine", "la programmation python", "les devoirs de maths", "les résultats de foot", "la politique", "les stars de cinéma", "la bourse", "les blagues", "la poésie", "les films", "la musique pop", "les conseils médicaux", "les rédactions scolaires", "la réparation de voiture", "les conseils de rencontre", "les jeux vidéo", "les devinettes", "le bitcoin", "la philosophie", "l'actualité", "la mode", "mon téléphone", "mon patron", "la musculation", "le dressage de chiens", "la chimie"]}
OOS_FRAMES = {"en": ["tell me about {kw}", "what do you think about {kw}?", "help me with {kw}", "{kw}?", "I want to talk about {kw}", "can you explain {kw}?", "give me advice on {kw}"],
              "fr": ["parle-moi de {kw}", "que penses-tu de {kw} ?", "aide-moi avec {kw}", "{kw} ?", "je veux parler de {kw}", "peux-tu m'expliquer {kw} ?", "donne-moi des conseils sur {kw}"]}
OOS_SENTENCES = {
 "en": ["who painted the mona lisa?", "how many legs does a spider have?", "what is 12 plus 30?", "what is photosynthesis?", "how old is the universe?", "who wrote hamlet?",
        "how do airplanes fly?", "do you have feelings?", "are you a robot?", "who created you?", "what is the best phone to buy?", "recommend a laptop", "how to learn guitar?",
        "what's the best way to study for exams?", "tell me the latest news", "what time is it?", "how to make money online?", "what is machine learning?", "who is the best singer?",
        "what is the best programming language?", "who is the best player in the world?", "do you like pizza?", "how high is the highest mountain?", "what's the capital of a random country?",
        "can you code a website for me?", "what's the recipe for pancakes?", "how do I get a girlfriend?", "write an email to my boss", "what is the square root of 144?", "who won the world cup?"],
 "fr": ["qui a peint la joconde ?", "combien de pattes a une araignée ?", "combien font 12 plus 30 ?", "c'est quoi la photosynthèse ?", "quel âge a l'univers ?", "qui a écrit hamlet ?",
        "comment volent les avions ?", "as-tu des sentiments ?", "es-tu un robot ?", "qui t'a créé ?", "quel est le meilleur téléphone à acheter ?", "recommande-moi un ordinateur portable", "comment apprendre la guitare ?",
        "quelle est la meilleure façon de réviser ses examens ?", "dis-moi les dernières nouvelles", "quelle heure est-il ?", "comment gagner de l'argent en ligne ?", "c'est quoi le machine learning ?", "qui est le meilleur chanteur ?",
        "quel est le meilleur langage de programmation ?", "qui est le meilleur joueur du monde ?", "tu aimes la pizza ?", "quelle est la plus haute montagne ?", "peux-tu coder un site web pour moi ?",
        "quelle est la recette des crêpes ?", "comment trouver une copine ?", "écris un mail à mon patron", "quelle est la racine carrée de 144 ?", "qui a gagné la coupe du monde ?", "raconte-moi une histoire drôle"]}
LEX["en"]["culture"] += ["is it safe to walk around", "dress and behave appropriately", "what to avoid doing", "local rules"]
LEX["fr"]["culture"] += ["est-ce sûr de se promener", "comment s'habiller et se comporter", "ce qu'il faut éviter de faire", "les règles locales"]
HELP_SENTENCES = {
 "en": ["what is this app?", "who are you?", "what do you offer?", "tell me about yourself", "what are your features?", "what is this assistant for?", "how do I get started?", "how does the planner work?",
        "what do I do here?", "explain how to use this chat", "what can I do in this app?", "show me what you can do", "i'm lost, help", "need assistance", "what services do you provide?", "can you explain your features?"],
 "fr": ["c'est quoi cette appli ?", "qui es-tu ?", "qu'est-ce que tu proposes ?", "parle-moi de toi", "quelles sont tes fonctionnalités ?", "à quoi sert cet assistant ?", "comment commencer ?", "comment fonctionne le planificateur ?",
        "que faire ici ?", "explique-moi comment utiliser ce chat", "que puis-je faire dans cette appli ?", "montre-moi ce que tu sais faire", "je suis perdu, aide", "j'ai besoin d'assistance", "quels services proposes-tu ?", "peux-tu expliquer tes fonctionnalités ?"]}
