# Qandil

Site vitrine d'une page pour **Qandil**, un organisateur et décorateur de mariages marocain **fictif** (« qandil » veut dire lanterne). Le croquis d'un patio vide devient, au fil du défilement, une nuit de mariage.

**En ligne :** [qandil-mariages.vercel.app](https://qandil-mariages.vercel.app/)

## Ce qu'il y a dedans

- **Hero piloté par le défilement** : un shader WebGL fait monter un front de lavis du sol vers le ciel, allume les lanternes par zones, puis déplace la caméra. Il fonctionne dans les deux sens.
- **Ouverture en volets** : 10 bandes en escalier (5 sur mobile), dessinées dans un canvas retiré ensuite.
- **Galerie 3D épinglée** : les cartes tournent comme des pages, le titre se décode, le nombre d'invités défile. Boutons et flèches du clavier.
- **Étapes** : une photo collante change par un volet net, même en défilant très vite.
- **Une seule boucle `requestAnimationFrame`** : lectures de mise en page d'abord, écritures ensuite.
- **Accessibilité** : navigation au clavier, `prefers-reduced-motion` respecté, textes visibles sans JavaScript.

HTML, CSS et JavaScript sans framework ni étape de build. Bibliothèques locales dans `vendor/` : Lenis 1.1.13, et mp4box 0.5.2 (chargée seulement en mode clip).

## Lancer en local

```
npx serve .
```

ou

```
python -m http.server 8000
```

Ouvrir ensuite l'adresse affichée. Un serveur local est nécessaire : WebGL refuse les images ouvertes en `file://`.

## Réglages

Tout est dans `js/config.js` : marque, numéro WhatsApp, messages et mode du hero.

### Changer `HERO_MODE`

| Valeur | Effet |
|---|---|
| `'stills'` (défaut) | Fondu WebGL entre `assets/hero-sketch.webp` et `assets/hero-lit.webp` |
| `'clip'` | Défilement image par image de `assets/hero.mp4` (H.264, du croquis à la scène éclairée, environ 10 s) |

Le fichier `hero.mp4` n'est pas fourni. S'il manque, ou si le navigateur n'a pas `VideoDecoder`, le site revient seul aux images fixes. Sans WebGL, il utilise un fondu CSS.

## Sécurité

`vercel.json` envoie une Content-Security-Policy stricte. Le petit script en ligne de `index.html` y est autorisé par son empreinte SHA-256 : si vous le modifiez, recalculez-la. Tout nouveau service externe doit aussi y être ajouté.

## Images

Le hero, la galerie, `process-4` et `band` viennent d'images générées par IA. `process-1`, `process-2` et `process-3` sont des photos libres d'Unsplash, recadrées et réétalonnées. Auteurs, liens et licences : [CREDITS.md](CREDITS.md).

`hero-sketch` et `hero-lit` doivent garder exactement le même cadrage : ils sont fondus pixel à pixel.

## Crédits

- Animations inspirées du template Saltline de MotionSites.ai
- Polices : Bodoni Moda et Figtree (Google Fonts)
- Réalisé par [YNS](https://ynskourri.vercel.app)

Site de démonstration : marque, chiffres et projets fictifs.
