# Schémas de terrain des exercices (Assistant basket)

Chaque exercice coach doit être expliqué sur un demi-terrain, vu du dessus, panier en haut (y petit = près du panier ; y grand = loin du panier ; x de 0 à 100 ; y de 0 à 90).

## Entrée
Pour chaque leçon <id> : `/home/user/prepa-basket-app/assistant-basket/src/data/coach/exercises/<id>.json` = tableau de 6 exercices (lis `organisation`, `deroulement`, `regles_et_score`). Pour le FORMAT d'une scène, regarde un exemple dans `/home/user/prepa-basket-app/assistant-basket/specs/inter/d01.json` (clé `scene` des étapes).

## Sortie
Un fichier par leçon : `/home/user/prepa-basket-app/assistant-basket/src/data/coach/exercise-scenes/<id>.json`, objet JSON valide :
```
{ "<id>-e1": [ {"legende":"1 à 2 phrases : ce que montre ce schéma","scene":{...}}, ... ],   // 2 étapes par exercice (installation, puis action clé) ; 3 maximum
  "<id>-e2": [ ... ], ... jusqu'à "<id>-e6" }
```
Une `scene` : `{"attaque":[{"id":"1","pos":<position>,"balle":true}],"defense":[{"id":"D1","pos":<position>}],"fleches":[{"type":"passe|coupe|dribble|ecran","de":<id ou position>,"vers":<id ou position>,"via":[<positions>]}],"etiquettes":[{"pos":<position>,"texte":"3 mots max"}]}`.
`<position>` = un nom parmi sommet, aile_g, aile_d, coin_g, coin_d, coude_g, coude_d, bloc_g, bloc_d, raquette, cercle, mi_g, mi_d, pointe_g, pointe_d, arriere_g, arriere_d, bas ; ou [x,y].

## Règles
- Le schéma représente la situation type de l'exercice avec au plus 5 attaquants (ids "1" à "5") et 5 défenseurs (ids "D1" à "D5") : si l'exercice se joue en 2c2, 3c3, etc., ne dessine que ces joueurs. Un seul porteur de balle (`balle:true`).
- Un exercice analytique sans défenseurs : `defense` = [] ; représente les plots/zones par des `etiquettes` (« plot », « zone 3 pts »…).
- Chaque flèche part d'un joueur (id) et correspond à une phrase de `deroulement`. Les joueurs ne se superposent pas.
- La légende suit le vocabulaire de l'exercice. Aucune invention : ne contredis pas `organisation`.
