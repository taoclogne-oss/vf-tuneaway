# Tuneaway VF

Atlas musical : découvrir la musique du monde, lieu par lieu, époque par époque, disque par disque (PWA).

Cette version est une **refonte visuelle intégrale** de Tuneaway : mêmes fonctions, mêmes onglets, habillage entièrement neuf. La direction est décrite dans [DESIGN.md](DESIGN.md).

Site : https://taoclogne-oss.github.io/vf-tuneaway/

## Branches

- **main** : le code source (Vite + TypeScript).
- **gh-pages** : le site construit, envoyé par `bash tools/publier.sh` (types, tests et construction vérifiés d'abord). Ne pas modifier à la main.

## Commandes (dans le dossier du projet)

| Commande | Ce qu'elle fait |
|---|---|
| `npm install` | installe les outils (une seule fois) |
| `npm run dev` | lance l'app en local, rechargée à chaque modification |
| `npm test` | lance les tests automatiques |
| `npm run check` | tout vérifier : TypeScript + tests + construction (dossier `dist/`) |
| `bash tools/publier.sh` | vérifie puis met en ligne |

## Organisation

```
index.html · public/ (textures NASA, contours, icônes, manifest)
src/
  main.ts      point d'entrée
  app/         navigation, barre flottante (dock.ts), lumière du disque (aura.ts), lentille des choix (lens.ts)
  core/        mémoire de l'appareil (clés « ph17: » inchangées), types, outils
  services/    Apple (data.js), MusicBrainz / Wikipédia (liner.js), Discogs
  features/    atlas/ · bac/ · platine/ · shop/ · community/ · collection/ · profile/ · musee/ · quiz/ · tastes/ …
  shared/      fiche album, bacs (commun à plusieurs écrans)
  data/        artistes, pays, photos
  design/      tokens.css (valeurs) + style.css (composants) + shell.css (barre, fiches, pleins écrans)
  sw.js        service worker (hors ligne)
tests/         tests automatiques
```

## Catalogue des genres

Chaque genre a sa **fiche** : `src/data/genres/<genre>.ts` (nom, scène de l'Atlas avec histoire et Sélection Tuneaway, artistes).
Une ligne par artiste : `Nom | décennies (5…9, 0=2000s) | pays | rareté (1 pépite, 2 culte, 3 incontournable) | ambiances (n g i m) | nom japonais`.
Le Bac prend, pour chaque artiste du genre, **toute sa discographie** (Apple).

Ajouter des artistes (chaîne de fabrication) :
1. candidats dans `tools/candidats/<genre>.txt` (même format) ;
2. `node tools/verifier-artistes.mjs` : vérifie chacun chez Deezer et Apple → `tools/verification/resultats.json` ;
3. `node tools/relecture/construire.mjs` : page de relecture (cocher / décocher) ;
4. choix enregistrés → `tools/verification/choix.json`, puis `node tools/appliquer-choix.mjs` les ajoute aux fiches.

## Règles à ne pas contourner

- Clés localStorage « ph17: » : ne jamais les renommer (les données doivent survivre).
- Lecture : extraits 30 s Apple (~20 appels/min) ou lecteur officiel YouTube. Aucun traitement du flux audio, rien par-dessus la vidéo.
- MusicBrainz 1 req/s · Wikipédia CC BY-SA (citer avec lien) · Discogs 25 req/min, « Data provided by Discogs », prix < 6 h.
- Pas de Spotify, aucun pistage publicitaire.

Sources des données : Apple (extraits 30 s), MusicBrainz, Wikipédia (CC BY-SA), Discogs (« Data provided by Discogs »), NASA.
