import json, os, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)))
def check(i):
    try: o = json.load(open(f"{R}/../src/data/coach/interactive/{i}.json", encoding="utf-8"))
    except Exception as e: return [f"{i}: illisible ({e})"]
    s = json.load(open(f"{R}/inter/{i}.json", encoding="utf-8")); err = []
    if len(o.get("etapes", [])) != len(s["etapes"]): err.append(f"{i}: {len(o.get('etapes', []))} étapes au lieu de {len(s['etapes'])}")
    else:
        for n, (a, b) in enumerate(zip(o["etapes"], s["etapes"])):
            if a.get("type") != b["type"] or len(a.get("texte", "")) < 40: err.append(f"{i}: étape {n+1} invalide")
    if [v.get("mot") for v in o.get("vocab", [])] != [v["mot"] for v in s["vocab"]]: err.append(f"{i}: vocabulaire différent")
    elif any(len(v.get("situation", "")) < 20 for v in o["vocab"]): err.append(f"{i}: situation vide")
    return err
if __name__ == "__main__":
    bad = []
    for i in sys.argv[1:]: bad += check(i)
    print("\n".join(bad[:30]) or "OK"); print(len(bad), "problème(s)")
