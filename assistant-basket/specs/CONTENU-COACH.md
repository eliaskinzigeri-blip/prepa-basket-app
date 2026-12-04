# Spécification du contenu « Assistant basket » (leçons coach + exercices)

## Contexte
« Assistant basket » est l'app d'un **entraîneur** (coach) d'une équipe de jeunes (d'abord U13 et U15, plus tard toutes catégories).
Les leçons d'origine (dépôt Prépa Basket) s'adressent à **un seul joueur** (« tu reçois », « ton défenseur »). Ici, c'est le **coach** qui
les lit pour **enseigner à toute l'équipe** : il faut raisonner sur **tout le terrain** (5 attaquants, 5 défenseurs, aides, rotations,
placement collectif), pas sur un joueur isolé.

## Source
Les leçons d'origine sont dans `/home/user/prepa-basket-app/src/data/lessons/{debutant,intermediaire,pro}.json` (tableaux de leçons ; ids d01-d28, i01-i28, p01-p28).
Pour chaque leçon, tu peux aussi lire `etapes-*`, `pratique-*`, `plus-*` du même dossier si utile. **Ne modifie jamais ces fichiers.**

## Sortie (à écrire dans `/home/user/prepa-basket-app/assistant-basket/src/data/coach/`)
Pour **chaque leçon demandée** (ex. `d01`), écris **deux fichiers JSON valides** (UTF-8, accents français corrects, pas de commentaire, pas de virgule finale) :
- `lessons/<id>.json` : un objet « leçon coach » (schéma A)
- `exercises/<id>.json` : un tableau de **6 exercices** (schéma B)
Tout le texte est en **français**, tutoiement du coach (« Place… », « Demande aux joueurs de… »).

### Schéma A : leçon coach
```
{
  "id": "d01", "level": "debutant|intermediaire|pro", "theme": "<thème d'origine>",
  "title": "<titre repris ou reformulé pour un coach>",
  "resume": "1-2 phrases : ce que le COACH fait travailler à l'équipe",
  "objectif_equipe": "Ce que l'équipe doit savoir faire collectivement à la fin (observable)",
  "sections": [ {"titre":"...","texte":"..."} ],   // exactement 4 : « L'idée (vue d'ensemble) », « Ce que tu mets en place », « Ce que tu observes depuis le banc », « Comment l'expliquer aux joueurs » — 90 à 140 mots chacune
  "vue_terrain": [ {"temps":"1","attaque":"placement/mouvement des 5 attaquants (numérotés 1 à 5)","defense":"réaction des 5 défenseurs (D1 à D5)","regard_du_coach":"ce que tu dois voir à cet instant"} ],  // 3 à 4 temps
  "roles": { "meneur":"...","arriere":"...","ailier":"...","ailier_fort":"...","pivot":"..." },  // ce que le coach DEMANDE à chaque poste (1-2 phrases chacun), les 5 clés obligatoires
  "points_observation": ["5 à 6 critères à cocher depuis le banc"],
  "erreurs": [ {"erreur":"...","cause":"...","correction_coach":"..."} ],  // 4
  "retenir": ["3 à 5 phrases courtes"],
  "quiz": [ {"question":"...","options":["a","b","c","d"],"bonne":0,"explication":"..."} ],  // 3 questions de coaching/lecture de jeu collective
  "indicateurs_match": ["2 à 3 éléments à relever pendant un match pour juger si la leçon est appliquée"],
  "duree_presentation_min": 10
}
```

### Schéma B : exercice (6 par leçon, ids `<id>-e1` … `<id>-e6`)
Répartition **obligatoire** : e1 et e2 = `"facile"` ; e3 et e4 = `"normal"` ; e5 et e6 = `"difficile"`. Les 6 exercices sont **tous directement liés à la leçon** et progressent
du simple (analytique, peu d'opposition) au réaliste (jeu à thème). Au moins : e1 `analytique`, e2 `jeu_reduit`, e3 `situation`, e4 `jeu_reduit`, e5 `jeu_reduit` (4c4 ou 5c5 avec contrainte), e6 `match_a_theme` (match avec consignes spécifiques et système de points qui récompense le thème de la leçon).
```
{
  "id": "d01-e1", "lesson_id": "d01",
  "difficulte": "facile|normal|difficile",
  "type": "analytique|situation|jeu_reduit|match_a_theme",
  "titre": "...", "resume": "1 phrase",
  "duree_min": 10,                       // entier 6 à 25
  "effectif": {"min":4,"ideal":10,"max":14},
  "categories": ["U13","U15"],          // catégories adaptées (U11, U13, U15, U18, Seniors), au minimum U13 et U15
  "materiel": ["ballons","plots","chasubles"],
  "organisation": "terrain/espace utilisé, formation des groupes, rotations, rôle de chacun (précis, 60 à 110 mots)",
  "deroulement": [ {"etape":"Échauffement de l'exercice","duree_min":2,"description":"..."} ],   // 3 à 5 étapes, la somme des durées ≈ duree_min
  "consignes_coach": ["3 à 5 phrases à DIRE aux joueurs, très concrètes, pendant l'exercice"],
  "regles_et_score": "règles, contraintes et décompte des points (OBLIGATOIRE et détaillé pour jeu_reduit et match_a_theme ; pour analytique/situation : « Pas de score : validation par critères »)",
  "criteres_reussite": ["3 à 4 critères mesurables"],
  "erreurs_frequentes": ["2 à 4 erreurs à corriger"],
  "adaptation_effectif": {"moins_de_joueurs":"comment faire avec peu de joueurs","plus_de_joueurs":"comment faire avec beaucoup de joueurs"},
  "variante_plus_facile": "...", "variante_plus_difficile": "...",
  "progression": "lien avec l'exercice suivant"
}
```

## Exigences de qualité
- Vision **collective** : positions des 5 joueurs, espacement, aides, communication ; jamais « toi » = un joueur unique.
- Consignes **très concrètes** et utilisables telles quelles au bord du terrain (distances, nombres de passes, de secondes, de dribbles, scores).
- Exercices **réalisables** avec du matériel courant de club, dans un demi-terrain, avec 6 à 15 joueurs ; vocabulaire adapté à des jeunes de 12 à 15 ans.
- Pas de répétition d'un exercice à l'autre : chaque exercice a une idée de jeu différente.
- Pas de contenu inventé sur des règles FFBB ; reste sur des principes de jeu reconnus.
- Aucune invention de statistiques.

## Contrôle
Après écriture, lance `python3 /home/user/prepa-basket-app/assistant-basket/specs/validate.py <ids...>` et corrige jusqu'à « OK ».
