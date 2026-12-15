# Geluid in beweging · Lokaal 01

De route- en aankomsttijdproef in [paths](../paths/) toont geen golven in de hele ruimte. Dit is een afzonderlijke verificatieproef: beelden van de **berekende relatieve luchtdruk** in een horizontale snede, bij exact dezelfde bron, ontvanger en twee schermstanden. De golf breidt zich uit, reflecteert, buigt rond het scherm en interfereert. De doorlopende drukvelden zijn de uitkomst van de golfvergelijking, niet van een animatie langs gereconstrueerde paden.

## Reproduceerbaar

Vanuit deze map, met Python 3, NumPy en Pillow (open-source), voor de film ook FFmpeg met H.264 en Noto Sans Regular/Bold. Geen externe modelcode gekopieerd; de bestanden vallen onder de repo-licentie. Het resultaat is zonder netwerk te openen. De HTML en film zijn afgeleide bestanden, geen bronbestanden.

```sh
python test_field.py
python render.py /tmp/wavefield
# Optioneel: --no-film
node test-viewer.mjs /tmp/wavefield/geluidsgolven.html
```

Het platform moet deflate via DecompressionStream ondersteunen voor het interactieve bestand. De film is een alternatief. Voor de browsertest kunnen PLAYWRIGHT_MODULE en CHROMIUM naar bestaande installaties wijzen.

## Model en herkomst

- Model-ID: acoustic-2d-rigid-fdtd-v1. Expliciete, celcentrische tweede-orde tijdstappen voor ∂²p/∂t² = c²∇²p + s. Gedeelde flux per open roostervlak; nul normale flux aan harde wanden en het scherm. Courantgetal 0,53594; grens 1/√2. Een frame per 0,25 ms, ruimtelijke stap 0,02 m, numerieke stap 31,25 µs, c = 343 m/s, één korte 420 Hz Ricker-bron (piek van het bronsignaal op 3 ms).
- Zelfde [maattekening](../lokaal.svg) en [3D-onderdelen](../geometry.py). Alleen doorsneden van daadwerkelijk in het vlak aanwezige vaste onderdelen worden afgebeeld en meegenomen. Bron en ontvanger staan beide op 1,45 m. Op die hoogte snijdt alleen het scherm het interieur; tafels, stoelen, kast, vloer en plafond niet. Raam en deur zijn delen van de harde, gesloten buitenwand. De echte schuifafstand is 1,35 m; grenzen zijn op het rooster benaderd.
- Achter het ondoordringbare scherm ontstaat druk langs de twee open randen. Er is hier geen breking door een overgang naar een ander medium: overal in de lucht geldt dezelfde geluidssnelheid. Geen doorlaat, absorptie, materiaalverschillen, kalibratie, nagalmmeting, 3D-propagatie, normvalidatie of hoorbaar geluid uit deze demonstratie.
- Eén symmetrische kleurschaal voor beide schermstanden en alle tijden. Tooncurve benadrukt zwakke drukvariaties; waarden nabij de bron boven de aangegeven limiet kleuren verzadigd. De grafiek gebruikt onbewerkte tijdsignalen op dezelfde relatieve schaal. Het afwijkende model maakt tijdwaarden uit de eerdere 3D-routeproef niet rechtstreeks vergelijkbaar.
- Methodische referentie: [S. Bilbao (2013), Modeling of Complex Geometries and Boundary Conditions in Finite Difference/Finite Volume Time Domain Room Acoustics Simulation](https://www.pure.ed.ac.uk/ws/portalfiles/portal/11222001/TASL2256897.pdf). Dit prototype implementeert een eenvoudiger 2D starre-wandmodel, niet alle schema’s en materialen uit die publicatie.

## Verificatie

- Exacte staande golf in een rechthoek met harde wanden: genormaliseerde L2-fout 0,003395 (8 cm), 0,000848 (4 cm), 0,000212 (2 cm), ongeveer viermaal kleiner per halvering.
- Vrij veld vóór de eerste reflectie: radiale drukpiek na 4 ms op 1,42 m tegen 1,372 m voor c × t. De breedte van de initiële puls maakt de gemeten drukpiek geen exacte golffrontgrens. Symmetrie binnen 1 × 10⁻⁵. Afgesloten wand: nul druk in het afgescheiden deel. Onstabiele tijdstap wordt geweigerd.
- Dezelfde drukdrempel in beide opstellingen: op het meetpunt verschijnt de eerste waarde boven deze drempel op 15,25 ms (midden) en 13,25 ms (opzij). Dezelfde waarden bij 2 cm en 1 cm raster. Dit zijn drempeloverschrijdingen voor deze puls en dit model, geen meting van geluidsisolatie of exacte fysieke aankomst.
- [Resultaatbestand](wavefield-results.json) bevat de herkomst en uitvoercontrole. Browsersimulatie controleert bediening en geen documentscroll bij vier schermgroottes, niet fysieke iPhone-weergave. Geen gemeten validatie, nog geen onderdeel van de werkbank of publicatie.
