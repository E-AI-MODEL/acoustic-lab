# Geluid in 3D · Lokaal 01

Dit is een berekend **driedimensionaal drukveld** in een fictief lokaal, niet een vlak met een perspectiefeffect en niet een meting. In beide schermstanden bewegen golven in x, y én z. De film toont plaats en vorm van de oppervlakken met dezelfde positieve of negatieve relatieve druk (±0,72); niet alle drukwaarden zijn tegelijkertijd zichtbaar.

## Geometrie, eenheden en grenzen

- Het [originele maatplan](../lokaal.svg) en de [3D-onderdelen](../geometry.py) bepalen de rekengeometrie én de film. 8 × 6 × 3 m, bron en ontvanger op 1,45 m hoogte, scherm 1,35 m verschoven. De 24 vaste onderdelen omvatten tafelbladen en -poten, stoelen, kast en scherm. De rechte wanden, vloer en plafond worden als gesloten buitengrens berekend. Deuren en ramen zijn gesloten en krijgen dezelfde harde randvoorwaarde als de wand. In de film zijn wanden en plafond opengewerkt om de druk te zien.
- Het model gebruikt ∂²p/∂t² = c²∇²p + s, c = 343 m/s, een korte ruimtelijk gespreide 360 Hz Ricker-bron (breedbandpuls, niet één zuivere toon), zes celvlakken, en nul normale drukflux op geblokkeerde vlakken (ideale starre grens). Tijdstap 40 µs, raster 2,5 cm, 320 × 240 × 120 cellen, Courantgetal 0,5488 < 1/√3. De reproduceerbare deeltijdstap is expliciet begrensd. Model-ID: `acoustic-3d-rigid-fdtd-v1`. Ondersteunt deze metrische scène en axis-aligned doosvormen; gewijzigde of onopgeloste geometrie mag niet stilzwijgend als geldig doorgaan.
- Het scherm blokkeert doorgang dóór het materiaal. Geluid komt er wél omheen en overheen; vloer en plafond reflecteren. Aannames: homogene lucht, starre objecten; geen materiaalabsorptie, transmissie, temperatuurgradiënten, absolute dB, betrouwbare nagalmtijd of voorspelling voor een gemeten lokaal. Dunne delen in de orde van één cel en de kleine opening onder het scherm zijn slechts grof benaderd. Resolutievergelijking is geen garantie voor ieder detail of iedere frequentie. De druk in de film is een relatieve schaal, niet Pa.
- Methodische referentie: [Bilbao, Hamilton, Botts & Savioja (2016)](https://doi.org/10.1109/TASLP.2015.2500018). De C++-code is nieuw geschreven, geen overname van paper- of solvercode. De proef gebruikt een eenvoudiger starre-wandgeval dan het algemene impedantiemodel in het artikel. VTK (BSD-3-Clause), Blender (GPL), NumPy (BSD-3-Clause), Pillow (HPND) en FFmpeg (bouwafhankelijke licentie; H.264-encoder) zijn losse ontwikkeltools; geen daarvan wordt in de website gebundeld.

## Onafhankelijke vergelijkingen binnen deze proef

| Controle | Uitkomst |
|---|---|
| Analytische 3D-staande golf, afhankelijk van alle drie assen | Genormaliseerde L2-fout bij 10 / 5 / 2,5 cm: 0,006572 / 0,000642 / 0,000159 op 20 ms. |
| Afgesloten wand | Exact nul aan de andere kant. |
| Vrije voortplanting, 0,8 m tussen twee proefpunten | 2,274 ms tussen berekende drukpieken, 2,332 ms uit afstand / geluidssnelheid. Dezelfde korte puls en voor de eerste reflectie; drie hoofdrichtingen geven dezelfde respons binnen 10⁻⁴. |
| Gemeenschappelijke drukdrempel op meetpunt | A 14,8 ms; B 13,2 ms. Beide ook op het fijnere 2 cm-raster (0,4 ms uitvoerinterval). Dit is de eerste overschrijding van 8% van de vroege B-piek, geen exacte aankomst- of isolatiemeting. |
| Herleiding van getoonde drukoppervlakken | 312.140 hoekpunten gecontroleerd op acht actieve volumeframes over beide opstellingen. Grootste afwijking van de gekozen relatieve druk: 0,0000109; geen overlap met vaste onderdelen. |

De ruwe drukreeksen zijn [A](A-receiver.csv) en [B](B-receiver.csv); zie [rekenrapport](report.json) voor posities, geometrie, rooster en hashes. Voor empirische validatie zijn een gemeten lokaal, materiaaldata en impulsresponsen met en zonder scherm nodig. Geen productie-integratie.

## Reproduceren

Vanaf deze map, met GCC (OpenMP), Python 3 met NumPy/SciPy/VTK/Pillow, Blender en FFmpeg/Noto Sans:

```sh
mkdir -p /tmp/lokaal-3d
g++ -std=c++17 -O3 -march=native -fopenmp solve.cpp -o /tmp/lokaal-3d/solve
python experiment.py /tmp/lokaal-3d --binary /tmp/lokaal-3d/solve
python contours.py /tmp/lokaal-3d
python check-views.py /tmp/lokaal-3d
blender -b --factory-startup --python-exit-code 1 -t 4 -P room-view.py -- /tmp/lokaal-3d
python film.py /tmp/lokaal-3d
```

Per opstelling 101 drukvolumes over 40 ms op een uitvoerraster van 5 cm in alle drie assen; berekening zelf op 2,5 cm. VTK bepaalt de iso-oppervlakken uit die opnames. Vlak bij vaste delen wordt een strook van één uitvoercel weggelaten uit het **beeld** om geen schijnvlakken te tonen door interpolatie naar fictieve nuldruk in het vaste materiaal. Werkelijke drukvelden worden niet geclipt rond die delen. De twee camera's hebben identieke instellingen, klok en drempel.
