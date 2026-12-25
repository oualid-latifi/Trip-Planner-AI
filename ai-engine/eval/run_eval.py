"""Évaluation reproductible du moteur : python -m eval.run_eval [--name baseline]
Même configuration que la production (embeddings sentence-transformers, 30 villes). N'écrit jamais dans data/engine.db (copie temporaire).
Produit eval/<name>.json et eval/<name>.md ; les détails d'échec du lot « heldout » vont dans un fichier à part, non consulté pour régler le moteur."""
import json
import math
import os
import shutil
import statistics as st
import sys
import tempfile
import time
import warnings
from collections import Counter, defaultdict
from pathlib import Path

warnings.filterwarnings("ignore")
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
tmp = Path(tempfile.mkdtemp()) / "eval.db"
shutil.copy(ROOT / "data" / "engine.db", tmp)
os.environ["DATABASE_URL"] = f"sqlite:///{tmp.as_posix()}"
os.environ["INTERNAL_TOKEN"] = ""
os.environ.setdefault("EMBEDDING_BACKEND", "st")

from fastapi.testclient import TestClient  # noqa: E402

from app.db import Place, session  # noqa: E402
from app.main import create_app  # noqa: E402
from app.nlu.embeddings import get_embedder  # noqa: E402
from app.services import hours, retrieval  # noqa: E402
from app.services.itinerary import dist_km  # noqa: E402
from eval.retrieval_queries import Q  # noqa: E402


def norm(x):
    return str(x).lower().strip() if x is not None else None


def num_eq(a, b):
    try:
        return abs(float(a) - float(b)) < 1e-6
    except (TypeError, ValueError):
        return norm(a) == norm(b)


def ctx_value(ctx, k):
    return ctx.get(k)


def check_turn(exp, r, prev_itin, itin_now):
    """Retourne (liste d'échecs, compteurs d'entités tp/fp/fn)."""
    fails, tp, fp, fn = [], 0, 0, 0
    if "intent" in exp:
        ok = r["intent"] in (exp["intent"] if isinstance(exp["intent"], list) else [exp["intent"]])
        if not ok:
            fails.append(f"intent {r['intent']} != {exp['intent']}")
    for k, v in (exp.get("ent") or {}).items():
        got = r["entities"].get(k)
        if v is None:
            if got is not None:
                fp += 1; fails.append(f"ent {k}: inattendu {got}")
        elif got is None:
            fn += 1; fails.append(f"ent {k}: manquant (attendu {v})")
        elif num_eq(got, v):
            tp += 1
        else:
            fp += 1; fn += 1; fails.append(f"ent {k}: {got} != {v}")
    for k, v in (exp.get("ctx") or {}).items():
        got = ctx_value(r["context"], k)
        if (v is None and got not in (None, "")) or (v is not None and not num_eq(got, v)):
            fails.append(f"ctx {k}: {got} != {v}")
    if "pending" in exp and r["context"].get("pending") != exp["pending"]:
        fails.append(f"pending {r['context'].get('pending')} != {exp['pending']}")
    reply = r["reply"].lower()
    if exp.get("reply_any") and not any(w.lower() in reply for w in exp["reply_any"]):
        fails.append("reply_any: aucun mot attendu")
    for gi, group in enumerate(exp.get("reply_all") or []):
        if not any(w.lower() in reply for w in group):
            fails.append(f"reply_all: groupe {gi} non couvert")
    for w in exp.get("reply_none") or []:
        if w.lower() in reply:
            fails.append(f"reply_none: contient {w}")
    if "itinerary" in exp and bool(r.get("itinerary")) != exp["itinerary"]:
        fails.append(f"itinerary présent={bool(r.get('itinerary'))} != {exp['itinerary']}")
    it = r.get("itinerary")
    if "itin_days" in exp and (not it or len(it["days"]) != exp["itin_days"]):
        fails.append(f"itin_days {len(it['days']) if it else None} != {exp['itin_days']}")
    if "itin_dest" in exp and (not it or norm(it["destination"]) != norm(exp["itin_dest"])):
        fails.append(f"itin_dest {it and it['destination']} != {exp['itin_dest']}")
    for d in exp.get("unchanged_days") or []:
        if not it:
            continue                         # aucune modification renvoyée (« déjà aussi léger que possible ») : rien n'a changé
        old = _day(prev_itin, d)
        new = _day(it, d)
        if old is None or new is None or old != new:
            fails.append(f"jour {d} modifié alors qu'il ne devait pas l'être")
    return fails, (tp, fp, fn)


def _day(it, n):
    if not it:
        return None
    for d in it["days"]:
        if d["dayNumber"] == n:
            return [a["name"] for a in d["activities"]]
    return None


def run_chat(client):
    cases = json.loads((ROOT / "eval" / "cases.json").read_text("utf8"))
    res, lat = [], []
    for c in cases:
        ctx, hist, itin = {}, [], None
        turns = []
        for t in c["turns"]:
            body = {"message": t["say"], "history": hist[-10:], "context": ctx}
            t0 = time.perf_counter()
            resp = client.post("/v1/chat", json=body)
            lat.append(time.perf_counter() - t0)
            if resp.status_code != 200:
                turns.append({"say": t["say"], "fails": [f"HTTP {resp.status_code}"], "ent": (0, 0, 0), "conf": None, "ok_intent": None})
                break
            r = resp.json()
            prev_itin = itin
            itin_resp = r.get("itinerary")
            fails, ent = check_turn(t["expect"], r, prev_itin, itin_resp)
            if itin_resp:
                itin = itin_resp
            ctx = r["context"]
            hist += [{"role": "user", "content": t["say"]}, {"role": "assistant", "content": r["reply"]}]
            turns.append({"say": t["say"], "fails": fails, "ent": ent, "conf": r["confidence"], "intent": r["intent"],
                          "ok_intent": (None if "intent" not in t["expect"] else "intent" not in " ".join(f for f in fails)), "reply": r["reply"][:240]})
        res.append({"id": c["id"], "cat": c["cat"], "split": c["split"], "ok": all(not t["fails"] for t in turns), "turns": turns})
    return res, lat


def summarize_chat(res):
    out = {}
    for scope, sel in (("all", lambda r: True), ("dev", lambda r: r["split"] == "dev"), ("heldout", lambda r: r["split"] == "heldout")):
        rr = [r for r in res if sel(r)]
        it = [t["ok_intent"] for r in rr for t in r["turns"] if t["ok_intent"] is not None]
        tp = sum(t["ent"][0] for r in rr for t in r["turns"]); fp = sum(t["ent"][1] for r in rr for t in r["turns"]); fn = sum(t["ent"][2] for r in rr for t in r["turns"])
        p = tp / (tp + fp) if tp + fp else None; rc = tp / (tp + fn) if tp + fn else None
        cats = defaultdict(list)
        for r in rr:
            cats[r["cat"]].append(r["ok"])
        out[scope] = {"cases": len(rr), "case_success": sum(r["ok"] for r in rr) / len(rr),
                      "intent_acc": sum(it) / len(it) if it else None, "intent_n": len(it),
                      "entity_precision": p, "entity_recall": rc, "entity_f1": (2 * p * rc / (p + rc)) if p and rc else None,
                      "by_category": {k: {"n": len(v), "success": sum(v) / len(v)} for k, v in sorted(cats.items())}}
    # calibration (ECE, 10 bandes) sur les tours avec intention attendue
    pts = [(t["conf"], t["ok_intent"]) for r in res for t in r["turns"] if t["ok_intent"] is not None and t["conf"] is not None]
    bins = defaultdict(list)
    for c, ok in pts:
        bins[min(9, int(c * 10))].append((c, ok))
    ece = sum(len(v) / len(pts) * abs(sum(o for _, o in v) / len(v) - sum(c for c, _ in v) / len(v)) for v in bins.values())
    out["calibration"] = {"ece": ece, "n": len(pts), "mean_conf": st.mean(c for c, _ in pts),
                          "bins": {f"{b/10:.1f}-{(b+1)/10:.1f}": {"n": len(v), "acc": sum(o for _, o in v) / len(v)} for b, v in sorted(bins.items())}}
    wrong = [c for c, ok in pts if not ok]
    out["calibration"]["mean_conf_when_wrong"] = st.mean(wrong) if wrong else None
    return out


def run_retrieval():
    top3 = top1 = rr = 0
    ctop3 = ctop1 = 0
    rows = []
    with session() as s:
        from app.db import City
        ids = {c.name: c.id for c in s.query(City).all()}
        for q, city, topics in Q:
            hits = retrieval.search(s, q, city_id=ids[city], k=5)
            rel = [h.topic in topics for h in hits]
            top1 += bool(rel and rel[0]); top3 += any(rel[:3]); rr += next((1 / (i + 1) for i, x in enumerate(rel) if x), 0)
            rows.append({"q": q, "city": city, "topics": topics, "got": [h.topic for h in hits[:3]], "hit3": any(rel[:3])})
            # sans filtre de ville : le nom de la ville est dans la requête, la ville du meilleur résultat doit être la bonne
            hits2 = retrieval.search(s, f"{q} in {city}", k=3)
            from app.db import KnowledgeChunk
            # Hit ne porte pas city_id : on retrouve la ville via le texte du chunk
            cid = [s.query(KnowledgeChunk.city_id).filter(KnowledgeChunk.text == h.text).first() for h in hits2]
            ctop1 += bool(cid and cid[0] and cid[0][0] == ids[city]); ctop3 += any(x and x[0] == ids[city] for x in cid)
    n = len(Q)
    return {"n": n, "hit@1": top1 / n, "hit@3": top3 / n, "mrr@5": rr / n, "city_top1_no_filter": ctop1 / n, "city_top3_no_filter": ctop3 / n,
            "misses": [r for r in rows if not r["hit3"]]}


def run_itineraries(client):
    from app.db import City
    with session() as s:
        cities = [(c.id, c.name, c.budget_medium or 80) for c in s.query(City).order_by(City.name)]
        places = defaultdict(dict)
        for p in s.query(Place).all():
            places[p.city_id][p.name] = (p.opening_hours, p.category)
    scenarios = [("3j", 3, None, []), ("7j-budget", 7, "med", []), ("3j-low", 3, "low", []), ("14j", 14, None, []), ("2j-plage-food", 2, None, ["beach", "food"])]
    by_sc = Counter(); viol = Counter(); total = Counter(); lat = []; variety = []; km_day = []; warn_low = [0, 0]
    examples = defaultdict(list)
    for cid, name, med in cities:
        for sc, days, bud, interests in scenarios:
            budget = None if bud is None else (med * days if bud == "med" else 25.0 * days)
            body = {"destination": name, "days": days, "currency": "EUR", "travelers": 1, "interests": interests}
            if budget:
                body["budget"] = budget
            t0 = time.perf_counter(); r = client.post("/v1/itineraries/generate", json=body); lat.append(time.perf_counter() - t0)
            if r.status_code != 200:
                viol["http_error"] += 1; total["itineraries"] += 1; continue
            j = r.json(); it = j["itinerary"]; total["itineraries"] += 1
            flags = set()
            if len(it["days"]) != days:
                flags.add("wrong_day_count")
            names = []; cost = 0.0; cats = Counter()
            for d in it["days"]:
                acts = d["activities"]; total["days"] += 1
                dflags = set()
                if not [a for a in acts if a["category"] != "FOOD"]:
                    dflags.add("day_without_visit")
                if len(acts) > 7:
                    dflags.add("overloaded_day")
                lunch = any(a["category"] == "FOOD" and 690 <= _m(a["startTime"]) <= 870 for a in acts)
                if len(acts) >= 3 and not lunch:
                    dflags.add("no_lunch")
                geo = [(a["latitude"], a["longitude"]) for a in acts if a.get("latitude") is not None]
                if len(geo) >= 2:
                    span = max(dist_km(x, y) for x in geo for y in geo)
                    path = sum(dist_km(geo[i], geo[i + 1]) for i in range(len(geo) - 1))
                    km_day.append(path)
                    if span > 12:
                        dflags.add("scattered_day_over_12km")
                last_end = -1
                for a in sorted(acts, key=lambda a: _m(a["startTime"])):
                    st_m = _m(a["startTime"])
                    if st_m < last_end:
                        dflags.add("overlapping_activities")
                    last_end = st_m + (a.get("durationMinutes") or 0)
                    names.append(a["name"]); cost += a.get("estimatedCost") or 0; cats[a["category"]] += 1
                    oh = places[cid].get(a["name"], (None, None))[0]
                    if oh:
                        total["checked_hours"] += 1
                        if hours.is_open(oh, 2, st_m, a.get("durationMinutes") or 30) is False:
                            dflags.add("closed_at_visit_time")
                for f in dflags:
                    viol["day:" + f] += 1
                    by_sc[f"{f}|{sc}"] += 1
                    if len(examples[f]) < 3:
                        examples[f].append(f"{name} {sc} jour {d['dayNumber']}")
            if len(set(names)) != len(names):
                flags.add("duplicate_activity")
            if budget and cost > budget * 1.02:
                flags.add("over_budget")
                if sc == "3j-low":
                    pass
            if sc == "3j-low":
                warn_low[1] += 1
                warn_low[0] += bool(j.get("notes"))
            variety.append(len(cats))
            for f in flags:
                viol["it:" + f] += 1
                if len(examples[f]) < 3:
                    examples[f].append(f"{name} {sc}")
    n, nd = total["itineraries"], total["days"]
    return {"itineraries": n, "days": nd, "hours_checked_activities": total["checked_hours"],
            "violation_rate": {k: (v / n if k.startswith("it:") or k == "http_error" else v / nd) for k, v in sorted(viol.items())},
            "violation_counts": dict(viol), "violations_by_scenario": dict(by_sc), "mean_distinct_categories": st.mean(variety), "mean_km_per_day": st.mean(km_day) if km_day else None,
            "low_budget_with_warning": warn_low, "examples": examples,
            "latency_ms": {"p50": st.median(lat) * 1000, "p95": sorted(lat)[int(len(lat) * .95)] * 1000, "max": max(lat) * 1000}}


def _m(t):
    try:
        h, m = str(t).split(":")[:2]
        return int(h) * 60 + int(m)
    except Exception:
        return 0


def main(name):
    client_cm = TestClient(create_app())
    with client_cm as client:
        client.post("/v1/chat", json={"message": "warmup"})
        res, lat = run_chat(client)
        retr = run_retrieval()
        itin = run_itineraries(client)
    chat = summarize_chat(res)
    chat["latency_ms"] = {"p50": st.median(lat) * 1000, "p95": sorted(lat)[int(len(lat) * .95)] * 1000, "max": max(lat) * 1000, "n": len(lat)}
    out = {"name": name, "embedder": get_embedder().name, "chat": chat, "retrieval": {k: v for k, v in retr.items() if k != "misses"}, "itineraries": itin}
    (ROOT / "eval" / f"{name}.json").write_text(json.dumps(out, ensure_ascii=False, indent=1, default=str), "utf8")
    # détails : dev lisible ; heldout séparé (ne sert pas à régler le moteur)
    fails = lambda split: [{"id": r["id"], "cat": r["cat"], "turns": [t for t in r["turns"] if t["fails"]]} for r in res if r["split"] == split and not r["ok"]]
    (ROOT / "eval" / f"{name}_failures_dev.json").write_text(json.dumps(fails("dev"), ensure_ascii=False, indent=1), "utf8")
    (ROOT / "eval" / f"{name}_failures_heldout.json").write_text(json.dumps(fails("heldout"), ensure_ascii=False, indent=1), "utf8")
    (ROOT / "eval" / f"{name}_retrieval_misses.json").write_text(json.dumps(retr["misses"], ensure_ascii=False, indent=1), "utf8")
    write_md(out, name)
    print((ROOT / "eval" / f"{name}.md").read_text("utf8"))


def pc(x):
    return "—" if x is None else f"{x*100:.1f} %"


def write_md(o, name):
    c, r, i = o["chat"], o["retrieval"], o["itineraries"]
    L = [f"# Évaluation « {name} »", "", f"Embeddings : `{o['embedder']}` · {c['all']['cases']} cas de dialogue ({c['dev']['cases']} dev + {c['heldout']['cases']} heldout) · jeu écrit à la main, distinct des gabarits d'entraînement.", "",
         "## Compréhension", "", "| Mesure | Tout | Dev | Heldout |", "|---|---|---|---|"]
    for lab, k in (("Exactitude des intentions (tours notés)", "intent_acc"), ("Entités : précision", "entity_precision"), ("Entités : rappel", "entity_recall"),
                   ("Entités : F1", "entity_f1"), ("Succès de cas (tous les contrôles du cas)", "case_success")):
        L.append(f"| {lab} | {pc(c['all'][k])} | {pc(c['dev'][k])} | {pc(c['heldout'][k])} |")
    L += ["", f"Tours d'intention notés : {c['all']['intent_n']}.", "", "### Succès de cas par catégorie", "", "| Catégorie | Cas | Tout | Dev | Heldout |", "|---|---|---|---|---|"]
    for k, v in c["all"]["by_category"].items():
        L.append(f"| {k} | {v['n']} | {pc(v['success'])} | {pc(c['dev']['by_category'].get(k, {}).get('success'))} | {pc(c['heldout']['by_category'].get(k, {}).get('success'))} |")
    cal = c["calibration"]
    L += ["", "### Calibration de la confiance", "", f"ECE = **{cal['ece']:.3f}** (0 = parfaitement calibré) · confiance moyenne {cal['mean_conf']:.2f} · confiance moyenne quand l'intention est fausse : {cal['mean_conf_when_wrong']:.2f}",
          "", "| Bande de confiance | n | exactitude réelle |", "|---|---|---|"] + [f"| {b} | {v['n']} | {pc(v['acc'])} |" for b, v in cal["bins"].items()]
    L += ["", "## Recherche (passages)", "", f"{r['n']} requêtes. Pertinent = bonne ville et bon thème.", "",
          f"- hit@1 {pc(r['hit@1'])} · hit@3 {pc(r['hit@3'])} · MRR@5 {r['mrr@5']:.3f}",
          f"- Sans filtre de ville (nom de ville dans la requête) : bonne ville en 1er {pc(r['city_top1_no_filter'])}, dans le top 3 {pc(r['city_top3_no_filter'])}"]
    L += ["", f"## Itinéraires ({i['itineraries']} générés : 30 villes × 5 scénarios, {i['days']} jours)", "",
          "| Violation | Taux |", "|---|---|"] + [f"| {k} | {pc(v)} |" for k, v in i["violation_rate"].items()]
    L += ["", f"- Activités dont les horaires OSM étaient connus et vérifiés : {i['hours_checked_activities']}",
          f"- Catégories distinctes par itinéraire (moyenne) : {i['mean_distinct_categories']:.2f} · distance parcourue par jour (moyenne) : {i['mean_km_per_day']:.1f} km",
          f"- Scénario budget très bas : avertissement fourni dans {i['low_budget_with_warning'][0]}/{i['low_budget_with_warning'][1]} cas",
          "", "### Jours sans aucune visite (repas seulement), par scénario (30 villes)", "",
          "| Scénario | Jours concernés |", "|---|---|"] + [f"| {k.split('|')[1]} | {v} |" for k, v in sorted(i["violations_by_scenario"].items()) if k.startswith("day_without_visit")] + [
          "", "## Temps de réponse (SQLite local, sans réseau)", "",
          f"- Chat : médiane {c['latency_ms']['p50']:.0f} ms, p95 {c['latency_ms']['p95']:.0f} ms, max {c['latency_ms']['max']:.0f} ms ({c['latency_ms']['n']} appels)",
          f"- Itinéraire : médiane {i['latency_ms']['p50']:.0f} ms, p95 {i['latency_ms']['p95']:.0f} ms, max {i['latency_ms']['max']:.0f} ms"]
    (ROOT / "eval" / f"{name}.md").write_text("\n".join(L), "utf8")


if __name__ == "__main__":
    main(sys.argv[sys.argv.index("--name") + 1] if "--name" in sys.argv else "baseline")
