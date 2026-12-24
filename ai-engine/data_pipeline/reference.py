"""Tables de référence écrites à la main (source = "manual"). Toute valeur estimée est marquée is_estimate."""

# Pays : devise, langues, budget journalier indicatif par personne en EUR (bas / moyen / haut).
# ESTIMATIONS de planification (ordre de grandeur), pas des prix réels : is_estimate=True partout.
COUNTRIES = {
    "MA": ("MAD", ["ar", "fr", "ber"], (30, 60, 150)),
    "FR": ("EUR", ["fr"], (70, 130, 300)),
    "GB": ("GBP", ["en"], (75, 140, 320)),
    "ES": ("EUR", ["es"], (55, 105, 240)),
    "PT": ("EUR", ["pt"], (50, 95, 220)),
    "IT": ("EUR", ["it"], (65, 120, 280)),
    "NL": ("EUR", ["nl", "en"], (75, 135, 300)),
    "DE": ("EUR", ["de"], (65, 115, 260)),
    "CZ": ("CZK", ["cs"], (45, 85, 190)),
    "AT": ("EUR", ["de"], (65, 120, 270)),
    "GR": ("EUR", ["el"], (55, 100, 230)),
    "TR": ("TRY", ["tr"], (35, 65, 160)),
    "EG": ("EGP", ["ar"], (25, 50, 130)),
    "TN": ("TND", ["ar", "fr"], (25, 50, 120)),
    "AE": ("AED", ["ar", "en"], (80, 160, 400)),
    "TH": ("THB", ["th", "en"], (30, 60, 150)),
    "JP": ("JPY", ["ja"], (60, 110, 260)),
    "US": ("USD", ["en"], (100, 190, 420)),
    "BR": ("BRL", ["pt"], (40, 80, 190)),
    "ZA": ("ZAR", ["en", "af", "zu"], (40, 80, 190)),
    "MX": ("MXN", ["es"], (40, 75, 170)),
    "SG": ("SGD", ["en", "zh", "ms", "ta"], (70, 130, 300)),
}

# Durée de visite typique (minutes) et niveau de prix (0 gratuit..4) par catégorie. ESTIMATIONS.
CATEGORY_DEFAULTS = {
    "museum": (120, 2, True, "CULTURE"), "gallery": (75, 2, True, "CULTURE"),
    "historic": (60, 1, False, "CULTURE"), "attraction": (75, 1, False, "CULTURE"),
    "viewpoint": (30, 0, False, "NATURE"), "park": (60, 0, False, "NATURE"),
    "garden": (60, 1, False, "NATURE"), "beach": (120, 0, False, "RELAX"),
    "zoo": (150, 3, False, "NATURE"), "theme_park": (240, 3, False, "SPORT"),
    "aquarium": (120, 3, True, "NATURE"), "market": (75, 1, False, "SHOPPING"),
    "restaurant": (75, 2, True, "FOOD"), "cafe": (45, 1, True, "FOOD"),
    "hotel": (0, 2, True, "OTHER"),
}

# Phrases utiles (apprentissage rapide) : saisies à la main.
PHRASES = {
    "ar": [("Bonjour / Salut", "salam (سلام)"), ("Merci", "choukran (شكرا)"), ("Combien ça coûte ?", "bchhal hada ? (بشحال هادا)"), ("S'il vous plaît", "afak (عافاك)")],
    "fr": [("Bonjour", "Bonjour"), ("Merci", "Merci"), ("Combien ça coûte ?", "Combien ça coûte ?"), ("S'il vous plaît", "S'il vous plaît")],
    "en": [("Hello", "Hello"), ("Thank you", "Thank you"), ("How much?", "How much is it?"), ("Please", "Please")],
    "es": [("Bonjour", "Hola"), ("Merci", "Gracias"), ("Combien ça coûte ?", "¿Cuánto cuesta?"), ("S'il vous plaît", "Por favor")],
    "pt": [("Bonjour", "Olá"), ("Merci", "Obrigado / Obrigada"), ("Combien ça coûte ?", "Quanto custa?"), ("S'il vous plaît", "Por favor")],
    "it": [("Bonjour", "Buongiorno"), ("Merci", "Grazie"), ("Combien ça coûte ?", "Quanto costa?"), ("S'il vous plaît", "Per favore")],
    "nl": [("Bonjour", "Hallo"), ("Merci", "Dank je wel"), ("Combien ça coûte ?", "Hoeveel kost het?"), ("S'il vous plaît", "Alstublieft")],
    "de": [("Bonjour", "Guten Tag"), ("Merci", "Danke"), ("Combien ça coûte ?", "Wie viel kostet das?"), ("S'il vous plaît", "Bitte")],
    "cs": [("Bonjour", "Dobrý den"), ("Merci", "Děkuji"), ("Combien ça coûte ?", "Kolik to stojí?"), ("S'il vous plaît", "Prosím")],
    "el": [("Bonjour", "Γειά σας (Yia sas)"), ("Merci", "Ευχαριστώ (Efcharistó)"), ("Combien ça coûte ?", "Πόσο κάνει; (Póso káni?)"), ("S'il vous plaît", "Παρακαλώ (Parakaló)")],
    "tr": [("Bonjour", "Merhaba"), ("Merci", "Teşekkürler"), ("Combien ça coûte ?", "Ne kadar?"), ("S'il vous plaît", "Lütfen")],
    "th": [("Bonjour", "Sawasdee (สวัสดี)"), ("Merci", "Khop khun (ขอบคุณ)"), ("Combien ça coûte ?", "Tao rai? (เท่าไหร่)"), ("S'il vous plaît", "Karuna (กรุณา)")],
    "ja": [("Bonjour", "Konnichiwa (こんにちは)"), ("Merci", "Arigatō (ありがとう)"), ("Combien ça coûte ?", "Ikura desu ka? (いくらですか)"), ("S'il vous plaît", "Onegaishimasu (お願いします)")],
}
