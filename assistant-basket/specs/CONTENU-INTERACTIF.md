# Réécriture « coach » des leçons interactives (terrain animé + vocabulaire)

Contexte : « Assistant basket » est l'app d'un ENTRAÎNEUR. Les leçons interactives d'origine (Prépa Basket) parlent à UN joueur
(« tu reçois la balle », « ton défenseur », « ton rôle »). Dans l'app coach, le terrain montre TOUS les joueurs (5 attaquants numérotés 1 à 5,
défenseurs D1 à D5) et c'est le **coach** qui lit : « tu » désigne le coach, les joueurs sont désignés par leur numéro ou « le porteur », « le défenseur », etc.

## Entrée
Pour chaque leçon <id>, un petit fichier `/home/user/prepa-basket-app/assistant-basket/specs/inter/<id>.json` :
`{"id","titre","etapes":[{"type","texte","scene"}],"vocab":[{"mot","definition","situation"}]}`. Les `scene` décrivent le terrain (tu ne les modifies pas et tu ne les recopies pas) : lis-les seulement pour savoir qui fait quoi (qui a la balle, qui passe, qui coupe).

## Sortie (un fichier par leçon, UTF-8, JSON valide)
`/home/user/prepa-basket-app/assistant-basket/src/data/coach/interactive/<id>.json` :
```
{ "etapes": [ {"type":"<même type que l'entrée>","texte":"..."} ],   // EXACTEMENT le même nombre d'éléments, dans le même ordre, mêmes types
  "vocab":  [ {"mot":"<même mot>","situation":"..."} ] }            // EXACTEMENT les mêmes mots, dans le même ordre
```
## Règles
- Chaque `texte` d'étape est réécrit pour le coach : 35 à 70 mots, français, tutoiement du coach, vision de TOUT le terrain (placements et déplacements des 5 attaquants et des défenseurs), en gardant les numéros des joueurs cohérents avec la scène. Le type « role » = ce que le coach demande aux joueurs concernés ; « erreur » = l'erreur collective classique ET comment la corriger depuis le banc ; « retenir » = la consigne à retenir pour l'équipe.
- Chaque `situation` du vocabulaire : 1 à 3 phrases, une situation de match vue d'en haut par le coach (pas « tu es à l'aile »), avec une consigne concrète.
- Conserve les mots de vocabulaire (le champ `mot` de la liste) à l'identique dans les textes quand ils y figuraient : l'app les met en surbrillance.
- Pas de contenu inventé : appuie-toi sur le texte d'origine.
