# Byggespillkloss

Ludvigs byggespill. Man starter på land, går ut i vannet, legger flate klosser, bygger hus med vegger, dør og vinduer, innreder med møbler og husdyr, og bygger en båt som kan seile til øya.

Alt ligger i `index.html`, uten byggesteg og uten bildefiler. Åpne fila i en nettleser for å prøve spillet.

* Grafikken er egen pikselgrafikk som tegnes i kode (se `KLOSS`, `MOBEL`, `DYR` og `gutt`).
* Et hus er klossegulv som er helt omringet av vegger, med minst én dør (`regnUt`).
* Spillet lagres på enheten i localStorage (`byggespillkloss_v1`).
* Koden må virke på iOS 12. Ikke bruk `?.`, `??`, CSS `inset`, `gap` i flex eller PointerEvent.
