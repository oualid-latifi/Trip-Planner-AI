"""Génère training/intents_train.json et intents_test.json (graine fixe -> reproductible).

python -m training.generate_data
Le jeu de test utilise d'AUTRES gabarits que l'entraînement : aucune fuite possible entre les deux.
"""
import json
import random
from pathlib import Path

from .templates import SLOTS, T
from .dev_templates import D
from .lexicon import FRAMES, LEX, OOS_FRAMES, HELP_SENTENCES, OOS_SENTENCES, OOS_TOPICS

OUT = Path(__file__).parent
CITIES = ["Marrakech", "Casablanca", "Rabat", "Fès", "Tangier", "Chefchaouen", "Essaouira", "Agadir", "Paris", "London", "Madrid",
          "Barcelona", "Lisbon", "Rome", "Amsterdam", "Berlin", "Prague", "Vienna", "Athens", "Istanbul", "Cairo", "Tunis", "Dubai",
          "Bangkok", "Tokyo", "New York", "Rio de Janeiro", "Cape Town", "Mexico City", "Singapore",
          "Marakech", "marrakesh", "casa", "Fes", "Tanger", "Londres", "Barcelone", "Rome", "Le Caire", "Istanboul", "Lisbonne", "Vienne"]


def typo(s: str, rng: random.Random) -> str:
    words = s.split(" ")
    idx = [i for i, w in enumerate(words) if len(w) >= 5 and w.isalpha()]
    if not idx:
        return s
    i = rng.choice(idx)
    w = words[i]
    k = rng.randrange(1, len(w) - 1)
    op = rng.choice(["swap", "drop", "dup"])
    if op == "swap":
        w = w[:k] + w[k + 1] + w[k] + w[k + 2:]
    elif op == "drop":
        w = w[:k] + w[k + 1:]
    else:
        w = w[:k] + w[k] + w[k:]
    words[i] = w
    return " ".join(words)


def informal(s: str, rng: random.Random) -> str:
    r = rng.random()
    if r < 0.35:
        s = s.lower()
    elif r < 0.5:
        s = s.rstrip("?!. ")
    elif r < 0.6:
        s = s.upper() if len(s) < 30 else s
    return s


def render(t: str, lang: str, rng: random.Random) -> str:
    slots = SLOTS[lang]
    c1 = rng.choice(CITIES)
    c2 = rng.choice([c for c in CITIES if c != c1])
    return t.format(city=c1, city2=c2, n=rng.randint(2, 10), d=rng.randint(1, 5),
                    interest=rng.choice(slots["interest"]), month=rng.choice(slots["month"]), budget=rng.choice(slots["budget"]))


def build(split: int, target: int, seed: int):
    rng = random.Random(seed)
    rows = []
    for lang, intents in T.items():
        for intent, pair in intents.items():
            templates = pair[split] if split < 2 else D[lang][intent]
            seen = {}
            tries = 0
            while len(seen) < target and tries < 2000:
                tries += 1
                ti = (len(seen) % len(templates)) if tries <= len(templates) else rng.randrange(len(templates))
                t = templates[ti]
                s = render(t, lang, rng)
                if rng.random() < 0.3:
                    s = typo(s, rng)
                s = informal(s, rng)
                if s not in seen:
                    seen[s] = ti
            rows += [{"text": s, "intent": intent, "lang": lang, "tpl": f"{split}-{intent}-{lang}-{seen[s]}"} for s in sorted(seen)]
    return rows


def lexicon_rows(seed: int = 11):
    rng = random.Random(seed)
    rows = []
    for lang in ("en", "fr"):
        for intent, kws in LEX[lang].items():
            for kw in kws:
                for fr in rng.sample(FRAMES[lang], 4):
                    s = fr.format(kw=kw, city=rng.choice(CITIES))
                    rows.append({"text": informal(s, rng), "intent": intent, "lang": lang, "tpl": f"lex-{intent}-{lang}-{kw}"})
        for sent in HELP_SENTENCES[lang]:
            rows.append({"text": sent, "intent": "help", "lang": lang, "tpl": f"sent-help-{lang}-{sent}"})
            rows.append({"text": informal(typo(sent, rng), rng), "intent": "help", "lang": lang, "tpl": f"sent-help-{lang}-{sent}"})
        for sent in OOS_SENTENCES[lang]:
            rows.append({"text": sent, "intent": "out_of_scope", "lang": lang, "tpl": f"sent-oos-{lang}-{sent}"})
            rows.append({"text": informal(typo(sent, rng), rng), "intent": "out_of_scope", "lang": lang, "tpl": f"sent-oos-{lang}-{sent}"})
        for kw in OOS_TOPICS[lang]:
            for fr in rng.sample(OOS_FRAMES[lang], 3):
                rows.append({"text": informal(fr.format(kw=kw), rng), "intent": "out_of_scope", "lang": lang, "tpl": f"lex-oos-{lang}-{kw}"})
    return rows


if __name__ == "__main__":
    train = build(0, 56, seed=7) + lexicon_rows()
    test = build(1, 24, seed=99)
    dev = build(2, 20, seed=5)
    (OUT / "intents_dev.json").write_text(json.dumps(dev, ensure_ascii=False, indent=0), "utf8")
    (OUT / "intents_train.json").write_text(json.dumps(train, ensure_ascii=False, indent=0), "utf8")
    (OUT / "intents_test.json").write_text(json.dumps(test, ensure_ascii=False, indent=0), "utf8")
    from collections import Counter
    print("train", len(train), "test", len(test))
    print(Counter((r["lang"], r["intent"]) for r in train).most_common()[-3:])
    print(Counter((r["lang"], r["intent"]) for r in test).most_common()[-3:])
