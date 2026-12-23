# Byggespillkloss

Ludvigs byggespill i 3D, sett ovenfra som i The Sims. Man starter på land, går ut i vannet, drar opp store flate plater og hus, setter inn dør og vinduer, bygger gjerder, innreder, får husdyr og bygger en båt med seil og propell.

Ingen byggesteg, men spillet må kjøres fra en server (`python3 -m http.server`), fordi det henter filer fra `foto/`.

* `foto.js`: lastes først. Henter `foto/`, lager fotomaterialer, lys fra himmelbildet, pels, grunn og vann, og starter så `modeller.js` og `spill.js`.
* `foto/`: `modeller.bin` og `modeller.json` (møbler, trær, gutten med skjelett, dyrekropper) og bildene. Lages av `verktoy/` (`hent.py`, `menneske.py`, `dyr.py`, `trer.mjs`, `pakk.py`, krever Blender som Python-pakke). Kilder: Poly Haven, ambientCG og MakeHuman (CC0), EZ-Tree (MIT, Daniel Greenheck).
* `modeller.js`: figurer, møbler, hundebur, påhengsmotor og båter. `Samler` gir hver farge et fotomateriale (`FM`).
* `spill.js`: landskap, vann, bygging, kamera og styring. Plater er rektangler, vegger og gjerder står på kantene mellom ruter (`S.kant`), og et hus er gulv som er omringet av vegger med minst én dør (`regnUt`).
* `lib/three.min.js`: samme versjon som i ludvigr, fordi den virker på iOS 12.
* Skrogtypene ligger i `SKROG`. Motorer kan settes på båten (`S.baat.motorer`) og på ytterkanten av plater (`S.motor`). Plater og hus med motor kan kjøres (`startKjor`, `landKjor`).
* Vegger kan stå oppå hverandre: etasjene over den første ligger i `S.kant[..].o`, høyst `MAKSET`. Taket kommer når alle ytterveggene er like høye.
* Hver hund kan ha sitt eget hundebur (`d.bur` peker på `t.id`). Den går dit for å sove.
* Mot hakking: `klargjor` laster opp alle bilder, tegner menybildene og viser alle modeller én gang før START. Nye ting i `MOBEL`, `DYR`, `SKROG` og `BAATDEL` kommer med av seg selv, nye materialer må legges til i `proveVisning`. Planter langt unna bruker en lett utgave (`lettGeo`, `velgDetalj`), speilbildet og skyggene tegnes annenhver gang (`tegnAlt`), og ferdige hus huskes i `byggLager`. Kvaliteten huskes en uke (`byggespillkloss_kval`).
* Verden er 240 × 192 ruter. z starter på `-OZ`, så gamle lagringer passer fortsatt. Øyene ligger i `OYER` og telles når man finner dem (`S.funnet`). Skog langt unna er bilder av trær (`ROM`).
* Motorstørrelsene ligger i `MOTORER` (`m.s` er nummeret, uten `s` er den vanlig). `motorGruppe` tegner mange motorer på én gang. Fart og sving for båten ligger i `toppfart` og `baatSteg`.
* Spillet lagres på enheten i localStorage (`byggespillkloss_v2`).
* Koden må virke på iOS 12. Ikke bruk `?.`, `??`, CSS `inset`, `gap` i flex eller PointerEvent. Spillet senker kvaliteten selv i tre trinn (`kval`) hvis det går tregt, og `?lett` starter i lett modus.

`main` publiseres automatisk til byggespillkloss.vercel.app. En kopi ligger i mappen `byggespillkloss/` i ludvigr-repoet (ludvigr.vercel.app/byggespillkloss/), så spillet også virker uten nett der. Kopier `index.html`, `foto.js`, `modeller.js`, `spill.js`, `lib/` og `foto/` dit ved hver ny versjon.
