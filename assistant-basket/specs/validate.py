import json, sys, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "coach")
A_KEYS = ["id","level","theme","title","resume","objectif_equipe","sections","vue_terrain","roles","points_observation","erreurs","retenir","quiz","indicateurs_match","duree_presentation_min"]
B_KEYS = ["id","lesson_id","difficulte","type","titre","resume","duree_min","effectif","categories","materiel","organisation","deroulement","consignes_coach","regles_et_score","criteres_reussite","erreurs_frequentes","adaptation_effectif","variante_plus_facile","variante_plus_difficile","progression"]
DIF = ["facile","facile","normal","normal","difficile","difficile"]
def check(i):
    err = []
    try: a = json.load(open(f"{ROOT}/lessons/{i}.json", encoding="utf-8"))
    except Exception as e: return [f"lessons/{i}.json illisible : {e}"]
    for k in A_KEYS:
        if k not in a: err.append(f"{i}: clé manquante {k}")
    if a.get("id") != i: err.append(f"{i}: id incorrect")
    if len(a.get("sections", [])) != 4: err.append(f"{i}: 4 sections attendues")
    if not 3 <= len(a.get("vue_terrain", [])) <= 4: err.append(f"{i}: vue_terrain 3 à 4 temps")
    if set(a.get("roles", {})) < {"meneur","arriere","ailier","ailier_fort","pivot"}: err.append(f"{i}: 5 rôles requis")
    if len(a.get("erreurs", [])) != 4: err.append(f"{i}: 4 erreurs attendues")
    q = a.get("quiz", [])
    if len(q) != 3 or any(len(x.get("options", [])) != 4 or not isinstance(x.get("bonne"), int) or not 0 <= x["bonne"] < 4 for x in q): err.append(f"{i}: quiz invalide")
    try: b = json.load(open(f"{ROOT}/exercises/{i}.json", encoding="utf-8"))
    except Exception as e: return err + [f"exercises/{i}.json illisible : {e}"]
    if not isinstance(b, list) or len(b) != 6: return err + [f"{i}: 6 exercices attendus"]
    for n, e in enumerate(b):
        for k in B_KEYS:
            if k not in e: err.append(f"{i}-e{n+1}: clé manquante {k}")
        if e.get("id") != f"{i}-e{n+1}": err.append(f"{i}-e{n+1}: id incorrect")
        if e.get("difficulte") != DIF[n]: err.append(f"{i}-e{n+1}: difficulté {DIF[n]} attendue")
        if e.get("type") not in ("analytique","situation","jeu_reduit","match_a_theme"): err.append(f"{i}-e{n+1}: type invalide")
        if not isinstance(e.get("duree_min"), int) or not 6 <= e["duree_min"] <= 25: err.append(f"{i}-e{n+1}: duree_min 6-25")
        ef = e.get("effectif", {})
        if not all(isinstance(ef.get(k), int) for k in ("min","ideal","max")) or not ef["min"] <= ef["ideal"] <= ef["max"]: err.append(f"{i}-e{n+1}: effectif invalide")
        if not {"U13","U15"} <= set(e.get("categories", [])): err.append(f"{i}-e{n+1}: U13 et U15 requis")
        if not 2 <= len(e.get("deroulement", [])) <= 5: err.append(f"{i}-e{n+1}: 2 à 5 étapes")
        if e.get("type") in ("jeu_reduit","match_a_theme") and len(str(e.get("regles_et_score",""))) < 40: err.append(f"{i}-e{n+1}: regles_et_score trop court")
    if b and b[5].get("type") != "match_a_theme": err.append(f"{i}-e6: type match_a_theme attendu")
    return err
if __name__ == "__main__":
    bad = 0
    for i in sys.argv[1:]:
        for m in check(i): print(m); bad += 1
    print("OK" if not bad else f"{bad} problème(s)")
    sys.exit(1 if bad else 0)
