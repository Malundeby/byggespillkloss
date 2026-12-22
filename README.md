# Byggespillkloss

Ludvigs byggespill i 3D, sett ovenfra som i The Sims. Man starter på land, går ut i vannet, drar opp store flate plater og hus, setter inn dør og vinduer, bygger gjerder, innreder, får husdyr og bygger en båt med seil og propell.

Ingen byggesteg. Åpne `index.html` i en nettleser.

* `modeller.js`: gutten, dyrene, møblene, båten, trærne og materialene. Alt er laget i kode.
* `spill.js`: landskap, vann, bygging, kamera og styring. Plater er rektangler, vegger og gjerder står på kantene mellom ruter (`S.kant`), og et hus er gulv som er omringet av vegger med minst én dør (`regnUt`).
* `lib/three.min.js`: samme versjon som i ludvigr, fordi den virker på iOS 12.
* Skrogtypene ligger i `SKROG`. Motorer kan settes på båten (`S.baat.motorer`) og på ytterkanten av plater (`S.motor`). Plater og hus med motor kan kjøres (`startKjor`, `landKjor`).
* Spillet lagres på enheten i localStorage (`byggespillkloss_v2`).
* Koden må virke på iOS 12. Ikke bruk `?.`, `??`, CSS `inset`, `gap` i flex eller PointerEvent. Spillet senker kvaliteten selv hvis det går tregt, og `?lett` starter i lett modus.

`main` publiseres automatisk til byggespillkloss.vercel.app. En kopi ligger i mappen `byggespillkloss/` i ludvigr-repoet (ludvigr.vercel.app/byggespillkloss/), så spillet også virker uten nett der. Kopier `index.html`, `modeller.js`, `spill.js` og `lib/` dit ved hver ny versjon.
