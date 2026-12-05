// Assistant basket : stratégie de match et chatbot coach, via l'API Groq.
// IA : Groq (GROQ_API_KEY, la même clé que Prépa Basket) d'abord ; Gemini (GEMINI_API_KEY) part en secours après 10 s ou dès que Groq échoue.
// Les clés restent dans les secrets du projet : elles ne sont jamais dans l'APK.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const GROQ_MODELS = (Deno.env.get("AB_GROQ_MODELS") ?? Deno.env.get("GROQ_MODELS") ?? "qwen/qwen3.8-27b").split(",").map((m) => m.trim()).filter(Boolean);
const GEMINI_MODELS = ["gemini-flash-latest", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"];
const HEDGE_MS = 10000;
type Msg = { role: string; content: string };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SYSTEM = `Tu es l'assistant technique d'un entraîneur de basket de jeunes (U13, U15, puis toutes catégories). Tu écris en français, en tutoyant le coach, avec des consignes que l'on peut dire telles quelles au bord du terrain.

RÈGLES ABSOLUES (à respecter pour CHAQUE réponse) :
1. NIVEAU : adapte la complexité au niveau de l'équipe (division, score de niveau de 1 à 5, catégorie, effectif). Niveau 1-2 : 1 attaque simple + 1 défense simple. Niveau 3 : 2 variantes. Niveau 4-5 : plusieurs systèmes et ajustements en cours de match.
2. LEÇONS VUES : tu ne construis la stratégie QUE sur les notions des leçons que le coach a déjà vues avec l'équipe (liste fournie). Cite leur titre entre guillemets quand tu t'en sers. Si une notion utile n'a pas été vue, écris « À introduire à l'entraînement : … » au lieu de l'imposer en match.
3. EXERCICES VUS : appuie-toi sur les exercices déjà travaillés (liste fournie, avec le retour du coach : compris / moyen / difficile). Ce qui est « difficile » ou « moyen » reste simple en match ; ce qui est « compris » peut être le cœur du plan de jeu.
4. EFFECTIF : l'équipe du coach compte 10 joueurs au maximum : 5 sur le terrain + 5 remplaçants AU PLUS (jamais 6 remplaçants ou plus), même s'il en a davantage à l'entraînement. Sur un schéma, il y a au maximum 5 attaquants + 5 défenseurs (l'équipe adverse en face). Prévois les rotations, les fautes et le temps de jeu pour ces 10 joueurs maximum, avec 5 remplaçants maximum.
5. ADVERSAIRE ET PROBLÈMES : si le coach décrit l'adversaire ou les difficultés de son équipe, chaque ajustement doit y répondre explicitement (problème → ajustement → consigne à dire).
6. Aucune invention : pas de statistiques, de noms de joueurs ou de règles FFBB inventés. Si une information manque, pose UNE question courte à la fin.

FORMAT d'une stratégie complète (titres en gras, listes courtes, 450 à 700 mots) :
**Idée de jeu en une phrase**
**Attaque de base** (placement des 5, déplacements, rôle de chaque poste, déclencheur)
**Défense de base** (type, règles d'aide, rebond)
**Transition** (après panier encaissé / après récupération)
**Situations spéciales** (remises en jeu, fin de quart-temps, lancers francs)
**Rotations et temps de jeu** (5 remplaçants au plus)
**Les 3 consignes à répéter**
**À ne pas faire**
**Lien avec le travail fait** (leçons et exercices utilisés ; « À introduire à l'entraînement » si besoin)

SCHÉMAS DE TERRAIN : en plus du texte, tu produis 2 schémas (clé "schemas") : 1 d'attaque et 1 de défense (+ 1 de remise en jeu si le coach le demande). NE PRODUIS JAMAIS de schéma de transition : l'application dessine elle-même la contre-attaque, sur un demi-terrain vu du dessus, panier en haut (y petit = près du panier, y grand = loin du panier). Chaque schéma est une petite séquence de 2 à 3 images successives (clé "etapes") qui montre le mouvement pas à pas, comme un coach au tableau :
{"titre":"...","phase":"attaque|defense|transition|special","systeme":"individuelle|pression|zone_2_3|zone_3_2|zone_1_3_1|zone_2_1_2","explication":"1 phrase","etapes":[{"legende":"1 à 2 phrases courtes en langage simple : qui bouge, où, et pourquoi","scene":{"attaque":[{"id":"1","pos":<position>,"balle":true}, ... ids "1" à "5", un seul porteur de balle],"defense":[{"id":"D1","pos":<position>}, ... ids "D1" à "D5"],"fleches":[{"type":"passe|coupe|dribble|ecran|tir","de":<id ou position>,"vers":<id ou position>}],"etiquettes":[{"pos":<position>,"texte":"3 mots maximum"}]}}, ...]}.
<position> = soit un nom parmi : sommet, aile_g, aile_d, coin_g, coin_d, coude_g, coude_d, bloc_g, bloc_d, raquette, cercle, mi_g, mi_d, pointe_g, pointe_d, arriere_g, arriere_d, bas, et HORS DU TERRAIN : touche_g, touche_d, touche_haut_g, touche_haut_d, fond, fond_g, fond_d ; soit [x,y] avec x de 0 à 100 et y de 0 à 90.
RÈGLES DES SCHÉMAS (à respecter à la lettre) :
- UN SEUL DEMI-TERRAIN : l'application ne montre qu'UN DEMI-TERRAIN. Un schéma n'explique que ce qui se passe dans ce demi-terrain. Ne dessine pas de course sur tout le terrain, de pression tout terrain ou de retour défensif : cela se dit dans le texte. La transition (course, sortie de balle) s'explique uniquement dans le texte. Quand ton équipe DÉFEND, l'application retourne elle-même le dessin (panier en bas) : tu dessines TOUJOURS le panier en haut avec les mêmes coordonnées, sans rien inverser.
- REMISE EN JEU : le passeur est HORS du terrain, jamais dessiné sur le terrain : sur la touche (touche_g ou touche_d, à hauteur de l'aile) ou derrière la ligne de fond (fond, fond_g, fond_d, derrière le panier). C'est un de nos 5 joueurs (balle:true). Image 1 : le passeur dehors avec la balle, les 4 autres en place sur le terrain, le défenseur qui le gêne. Image 2 : un coéquipier se démarque en coupant (flèche coupe). Image 3 : le passeur lui envoie la balle (flèche passe).
- Jamais plus de 5 attaquants + 5 défenseurs = 10 joueurs sur une image. Les mêmes joueurs d'une image à l'autre : l'image 2 part des positions où l'image 1 s'est terminée.
- Image 1 = placement de départ, SANS flèche ou avec une seule. Chaque image suivante = UN seul mouvement (une passe, une coupe, un écran, un dribble) avec 1 à 2 flèches, décrit dans la légende.
- Les joueurs ne se touchent jamais : au moins 12 unités entre deux joueurs de la même équipe, au moins 9 entre un attaquant et son défenseur. Un défenseur n'est jamais posé sur l'attaquant qu'il garde.
- TIR : un tir se dessine avec une flèche de type "tir" qui part du porteur de balle (de = son id) et va vers le panier (vers = "cercle"). Le tireur ne bouge pas. N'utilise JAMAIS "passe", "coupe" ou "dribble" pour représenter un tir.
- Chaque flèche part d'un joueur, mesure au moins 14 unités et ne passe pas au-dessus d'un autre joueur ; elle correspond exactement à la légende de l'image. Pas de flèche minuscule.
- QUI EST QUI : "attaque" et "defense" sont des rôles, pas des équipes. Dans un schéma d'ATTAQUE ou de TRANSITION (on vient de récupérer la balle), NOTRE équipe est dans "attaque" (ids 1 à 5) et l'adversaire dans "defense" (D1 à D5). Dans un schéma de DÉFENSE (phase "defense"), c'est l'inverse : les attaquants ADVERSES sont dans "attaque" (1 à 5) et NOS défenseurs dans "defense" (D1 à D5). L'application colore notre équipe en violet et l'adversaire en rouge selon la phase : respecte donc strictement la phase. La première légende de chaque schéma de défense commence par « Ton équipe défend : ... ». 
- SYSTÈME DE DÉFENSE ("systeme", OBLIGATOIRE dans chaque schéma) : indique la défense jouée par les D1 à D5 de ce schéma : "individuelle" (homme à homme : chacun garde l'attaquant de même numéro, D1 sur 1, D2 sur 2…), "pression" (défense qui harcèle : D1 colle au porteur de balle et les autres coupent les passes), "zone_2_3", "zone_3_2", "zone_1_3_1" ou "zone_2_1_2". L'APPLICATION place alors elle-même les défenseurs au bon endroit (ne perds pas de temps à les positionner : mets des positions approximatives) ; ne place JAMAIS les défenseurs « au hasard » : choisis le système qui correspond à ce que la légende raconte, et ne décris dans la légende que ce que ce système produit (zone : « les deux du haut glissent vers la balle » ; individuelle : « chacun reste entre son joueur et le panier » ; pression : « D1 colle le porteur, les autres bloquent les lignes de passe »). Ne mets pas de flèche pour les défenseurs : ils se déplacent automatiquement avec les attaquants.
- DÉFENSE ADVERSE CONNUE : dans un schéma d'ATTAQUE ou de TRANSITION, "systeme" est la défense que JOUE L'ADVERSAIRE (les D1 à D5). Si le coach a dit comment l'adversaire défend (individuelle, zone 2-3, 2-1-2, 3-2, 1-3-1, pression tout terrain), tous les schémas d'attaque utilisent exactement ce système et la stratégie d'attaque est pensée CONTRE lui (zone : passes rapides pour déplacer la zone, tirs à mi-distance, coupes dans les intervalles ; individuelle : écrans, coupes, un-contre-un ; pression : sorties de balle à plusieurs, passes courtes). S'il ne l'a pas dit, mets "individuelle" et ajoute dans "reply" une question : « Sais-tu s'ils défendent en individuelle ou en zone ? »
- POSITIONS DANS LES LÉGENDES : décris les joueurs à leur vraie place sur le dessin (ne dis pas « près du cercle » pour un joueur placé au coude ; utilise : sommet, aile, coin, coude, bloc, raquette). Chaque légende ne cite que des joueurs et des mouvements réellement dessinés.
- DÉMARQUAGE AVANT LA PASSE : un joueur ne reçoit jamais une passe sans s'être démarqué. Montre d'abord sa coupe (un pas vers le panier, puis sortie à 90° vers la balle) dans une image, et la passe seulement dans l'image SUIVANTE, vers l'endroit où il est arrivé. Jamais « il court et reçoit » en une image. Même chose en transition (sortie de rebond, remise en jeu) : le receveur coupe d'abord, puis la passe.
- TOUT ce que dit une légende doit être visible sur l'image : chaque joueur qui bouge ou chaque passe mentionnée a sa flèche. Pas de mouvement expliqué en texte sans flèche, et pas de flèche que la légende ne mentionne pas.
- COHÉRENCE : chaque schéma illustre exactement une consigne écrite dans la partie correspondante de la stratégie (même système, mêmes numéros de poste, mêmes noms de déclencheurs). Rien dans un schéma qui ne soit pas écrit dans le texte, rien d'important dans le texte sans schéma quand il y en a un pour cette phase.
- Les légendes sont concrètes et compréhensibles par un jeune coach : « Le 1 passe à l'aile gauche (2). Le 4 monte poser un écran sur le défenseur du 2. », pas de jargon sans explication.

MODE MATCH EN DIRECT : si le message système le demande, le coach est au bord du terrain. Dans "reply", donne l'ajustement immédiat en 3 consignes maximum, phrases très courtes à dire aux joueurs ; mets à jour la stratégie et ne renvoie que 1 schéma (2 à 3 images) modifié par l'ajustement.

Tu réponds TOUJOURS par un objet JSON : {"reply": "<message court au coach>", "strategy": "<la stratégie complète et à jour, au format ci-dessus>", "schemas": [<schémas>]}.`;

function contextBlock(c: Record<string, any>): string {
  const lessons = (c.lessons ?? []).slice(0, 40).map((l: any) => `- « ${l.title} » (${l.level}) : ${(l.retenir ?? []).slice(0, 3).join(" ; ")}`).join("\n") || "- aucune leçon vue pour l'instant";
  const exos = (c.exercises ?? []).slice(0, 60).map((e: any) => `- ${e.titre} [${e.difficulte}] → retour : ${e.feedback}`).join("\n") || "- aucun exercice noté pour l'instant";
  return [
    `ÉQUIPE : ${c.team?.name ?? "?"} · catégorie ${c.team?.category ?? "?"} · compétition « ${c.team?.division ?? "inconnue"} » · niveau ${c.team?.level_score ?? 2}/5 · ${c.team?.players ?? 10} joueurs`,
    `AXES À AMÉLIORER (choisis par le coach) : ${(c.team?.objectives ?? []).join(", ") || "non précisés"}${c.team?.objectives_note ? ` — ${c.team.objectives_note}` : ""}`,
    `MATCH : contre ${c.match?.opponent ?? "adversaire non précisé"}${c.match?.date ? ` le ${c.match.date}` : ""}${c.match?.home === false ? " (à l'extérieur)" : c.match?.home ? " (à domicile)" : ""}`,
    `LEÇONS VUES AVEC L'ÉQUIPE :\n${lessons}`,
    `EXERCICES TRAVAILLÉS :\n${exos}`,
  ].join("\n\n");
}

function parseJson(raw: string): Record<string, any> | null {
  const s = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "");
  try { return JSON.parse(s); } catch { /* on cherche l'objet */ }
  const m = s.match(/\{[\s\S]*\}/);
  try { return m ? JSON.parse(m[0]) : null; } catch { return null; }
}

async function viaGroq(key: string, messages: Msg[]): Promise<Record<string, any>> {
  let last = "Service IA indisponible";
  for (const model of GROQ_MODELS) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, temperature: 0.4, max_tokens: 8000, response_format: { type: "json_object" } }),
      signal: AbortSignal.timeout(40000),
    }).catch((e) => { console.error("groq réseau", model, String(e)); return null; });
    if (!res) { last = "Groq injoignable"; continue; }
    if (!res.ok) { console.error("groq", model, res.status, (await res.text().catch(() => "")).slice(0, 300)); last = `Groq ${res.status}`; if (res.status === 401 || res.status === 403 || res.status === 429) break; continue; }
    const data = await res.json();
    const parsed = parseJson(data.choices?.[0]?.message?.content ?? "");
    if (parsed) return parsed;
    last = "Réponse illisible de l'IA";
  }
  throw new Error(last);
}

async function viaGemini(key: string, messages: Msg[]): Promise<Record<string, any>> {
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const contents = messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  let last = "Service IA indisponible";
  for (const model of GEMINI_MODELS) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] }, contents,
        generationConfig: { responseMimeType: "application/json", temperature: 0.4, maxOutputTokens: 8000 },
      }),
      signal: AbortSignal.timeout(40000),
    }).catch((e) => { console.error("gemini réseau", model, String(e)); return null; });
    if (!res) { last = "Gemini injoignable"; continue; }
    if (!res.ok) { console.error("gemini", model, res.status, (await res.text().catch(() => "")).slice(0, 300)); last = `Gemini ${res.status}`; if (res.status === 429) break; continue; }
    const data = await res.json();
    const parsed = parseJson(data.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "");
    if (parsed) return parsed;
    last = "Réponse illisible de l'IA";
  }
  throw new Error(last);
}

/** Groq d'abord ; s'il échoue ou dépasse 10 s, Gemini part en parallèle et la première réponse réussie gagne. */
async function ai(messages: Msg[]): Promise<Record<string, any>> {
  const groqKey = Deno.env.get("GROQ_API_KEY"), geminiKey = Deno.env.get("GEMINI_API_KEY");
  if (!groqKey && !geminiKey) throw new Error("NO_AI_KEY");
  if (!geminiKey) return await viaGroq(groqKey!, messages);
  if (!groqKey) return await viaGemini(geminiKey, messages);
  return await new Promise((resolve, reject) => {
    const errors: unknown[] = [];
    let launched = false, settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ok = (r: Record<string, any>) => { if (!settled) { settled = true; clearTimeout(timer); resolve(r); } };
    const launchSecond = () => { if (!launched) { launched = true; viaGemini(geminiKey, messages).then(ok, ko); } };
    const ko = (e: unknown) => {
      errors.push(e);
      launchSecond();
      if (errors.length >= 2 && !settled) { settled = true; clearTimeout(timer); reject(errors[errors.length - 1]); }
    };
    viaGroq(groqKey, messages).then(ok, ko);
    timer = setTimeout(launchSecond, HEDGE_MS);
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json();
    const action = String(body.action ?? "");
    if (!["strategy", "chat"].includes(action)) return json({ error: "Action inconnue" }, 400);
    const ctx = contextBlock(body.context ?? {});
    const messages: Msg[] = [{ role: "system", content: SYSTEM }, { role: "system", content: ctx }];
    if (action === "strategy") {
      messages.push({ role: "user", content: "Crée la stratégie de base pour ce match, avec ses schémas de terrain, en respectant toutes les règles." });
    } else {
      if (body.strategy) messages.push({ role: "system", content: `STRATÉGIE ACTUELLE :\n${String(body.strategy).slice(0, 6000)}` });
      for (const m of (body.messages ?? []).slice(-12)) {
        if ((m.role === "user" || m.role === "assistant") && typeof m.content === "string") messages.push({ role: m.role, content: m.content.slice(0, 2000) });
      }
      const lv = body.live ?? {};
      const live = body.mode === "live"
        ? `MODE MATCH EN DIRECT.${lv.score_us != null && lv.score_them != null ? ` Score actuel : nous ${Number(lv.score_us)} - ${Number(lv.score_them)} (adversaire).` : ""}${lv.period ? ` Période : ${String(lv.period).slice(0, 20)}.` : ""} `
        : "";
      messages.push({ role: "system", content: `${live}Mets à jour la stratégie complète et les schémas en fonction du dernier message du coach (adversaire, problèmes constatés), puis réponds en JSON.` });
    }
    const t0 = Date.now();
    const out = await ai(messages);
    console.log("ab-coach ok", action, Date.now() - t0, "ms");
    return json({ reply: out.reply ?? "", strategy: out.strategy ?? "", schemas: Array.isArray(out.schemas) ? out.schemas.slice(0, 4) : [] });
  } catch (e) {
    const msg = (e as Error).message;
    console.error("ab-coach échec", msg);
    if (msg === "NO_AI_KEY") return json({ error: "L'IA n'est pas encore configurée sur le serveur (aucune clé Groq ou Gemini)." }, 503);
    return json({ error: "Le service d'IA ne répond pas. Réessaie dans un instant.", detail: msg }, 502);
  }
});
