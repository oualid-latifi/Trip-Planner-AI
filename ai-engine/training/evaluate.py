"""Évalue le classifieur sur le jeu de test SÉPARÉ (jamais utilisé pour régler quoi que ce soit).
python -m training.evaluate"""
import json
from collections import Counter

import numpy as np
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import GroupKFold, cross_val_score
from sklearn.linear_model import LogisticRegression

from app.config import ROOT
from app.nlu import intents
from app.nlu.embeddings import get_embedder

OUT = ROOT / "data" / "intent_report.md"
import warnings
warnings.filterwarnings("ignore")


def main(write=True, split="test"):
    train = json.loads((ROOT / "training" / "intents_train.json").read_text("utf8"))
    train += json.loads((ROOT / "training" / "intents_dev.json").read_text("utf8"))   # le dev rejoint l'entraînement final
    test = json.loads((ROOT / "training" / f"intents_{split}.json").read_text("utf8"))
    emb = get_embedder()
    # Choix du C par validation croisée sur le TRAIN uniquement
    texts = [intents.prep(r["text"]) for r in train]
    ytr, groups = [r["intent"] for r in train], [r["tpl"] for r in train]
    best_c, best, best_h = None, -1, None
    for hybrid in (False, True):
        Xtr = intents.features(texts, hybrid)
        for c in (5, 20, 80):
            # validation croisée PAR GABARIT : les phrases d'un même gabarit restent ensemble (formulations jamais vues)
            s = cross_val_score(LogisticRegression(C=c, max_iter=3000), Xtr, ytr, groups=groups, cv=GroupKFold(5)).mean()
            print(f"GroupCV hybrid={hybrid} C={c}: {s:.4f}")
            if s > best:
                best_c, best, best_h = c, s, hybrid
    intents.HYBRID_OVERRIDE = best_h
    intents.train(train, C=best_c)
    preds, conf = [], []
    for r in test:
        p, c, _ = intents.classify(r["text"])
        preds.append(p)
        conf.append(c)
    y = [r["intent"] for r in test]
    acc = accuracy_score(y, preds)
    per_lang = {l: accuracy_score([a for a, r in zip(y, test) if r["lang"] == l], [p for p, r in zip(preds, test) if r["lang"] == l])
                for l in ("en", "fr")}
    labels = intents.INTENTS
    cm = confusion_matrix(y, preds, labels=labels)
    lines = [f"# Évaluation des intentions", "", f"Moteur d'embeddings : `{emb.name}` — C={best_c}, hybride={best_h} (choisis par validation croisée par gabarit sur train+dev : {best:.3f})",
             f"Train : {len(train)} exemples, test séparé : {len(test)} exemples (gabarits différents).", "",
             f"**Exactitude test : {acc*100:.1f} %** (EN {per_lang['en']*100:.1f} %, FR {per_lang['fr']*100:.1f} %)", "",
             "## Matrice de confusion (lignes = vrai, colonnes = prédit)", "", "| |" + "|".join(l[:7] for l in labels) + "|",
             "|---|" + "---|" * len(labels)]
    for l, row in zip(labels, cm):
        lines.append(f"|{l}|" + "|".join(str(v) if v else "." for v in row) + "|")
    lines += ["", "## Rapport par intention", "```", classification_report(y, preds, labels=labels, digits=3), "```"]
    errs = [(r["text"], r["intent"], p) for r, p in zip(test, preds) if r["intent"] != p][:25]
    lines += ["", "## Exemples d'erreurs", ""] + [f"- « {t} » : attendu `{a}`, obtenu `{b}`" for t, a, b in errs]
    text = "\n".join(lines)
    if write:
        OUT.write_text(text, "utf8")
    print(text)
    return acc


if __name__ == "__main__":
    import sys
    sp = sys.argv[1] if len(sys.argv) > 1 else "test"
    main(write=(sp == "test"), split=sp)
