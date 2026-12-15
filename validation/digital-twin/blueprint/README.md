# Lokaal 01: van plattegrond naar een vergelijking die je kunt horen

Dit is een zelfstandige proef, geen toevoeging aan de live toepassing. De bron is [een fictieve, op schaal getekende SVG](lokaal.svg) van 8 × 6 × 3 m. De SVG bevat de maten van de deur, het raam, de tafels, de stoelen, de kast en het scherm. Ook bron en meetpunt staan op de tekening. Het programma leest deze expliciete gegevens. Het reconstrueert geen ontbrekende maten en leest nog geen gescande bouwtekeningen.

Dezelfde onderdelen worden in Blender opgebouwd en vormen de invoer voor de bestaande geometrische rekenmotor. De wandstukken hebben een echte uitsparing voor het vlak van de gesloten deur of het gesloten raam; die vlakken hebben een eigen materiaal-ID. De camera laat het plafond en voorste wanden weg; die blijven in de Blender-bron en de rekeninvoer zitten. Bij A en B blijft de camera staan en schuift alleen het scherm 1,35 m opzij. Er zijn 43 benoemde onderdelen en 326 solverdriehoeken met scherm. De voortgangsfilm gebruikt hetzelfde model, niet afzonderlijk getekende varianten.

**Wat hoor je?** In beide varianten klinkt dezelfde synthetische reeks tikken, gefilterd door de berekende impulsrespons. Beide fragmenten krijgen exact dezelfde versterking, zodat het modelverschil niet wordt weggepoetst. In A blokkeert het scherm het directe pad; in B verschijnt de directe aankomst weer, na 11,66 ms. De proefpatch voor de rekenmotor wordt niet in de website geladen.

Het scherm is een fictieve, ondoorlatende variant. Materiaalcoëfficiënten zijn aannames; het ingesloten volume is in de samengestelde mesh nog niet bepaald door de rekenmotor. Daarom geen gemeten of betrouwbare RT60, absolute geluidsdruk, verstaanbaarheidsadvies of voorspelling voor een echt lokaal. De A/B-vergelijking werkt met twee doorgerekende standen; de beweging ertussen is illustratief, geen berekening per frame. De browserproef laat de twee bewijsbare standen en de originele tekening zien, zonder externe verzoeken.

## Opnieuw uitvoeren

Vereist: Python 3, Blender 4.3.2, Inkscape, FFmpeg, Pillow, NumPy en SciPy. De Go-proef gebruikt de vastgezette motor en correctie uit de bestaande [solverprocedure](../../../.github/workflows/digital-twin-probe.yml).

```sh
python validation/digital-twin/blueprint/geometry.py artifacts/blueprint-scene
python -m unittest discover -s validation/digital-twin/blueprint -p 'test_*.py'
```

Draai vervolgens de gecorrigeerde Go-proef tegen `artifacts/blueprint-scene`, inclusief de patch-hash in `EAI_TEST_PATCH_SHA256` zoals in de solverprocedure. Daarmee verschijnen de drie ongenormaliseerde impulsresponsen en het rapport. Daarna:

```sh
blender -b --factory-startup --python-exit-code 1 \
  -P validation/digital-twin/blueprint/animate.py -- artifacts/blueprint-scene artifacts/blueprint-frames
python validation/digital-twin/blueprint/assemble.py \
  artifacts/blueprint-scene artifacts/blueprint-frames artifacts/blueprint-output
node validation/digital-twin/blueprint/test-viewer.mjs artifacts/blueprint-output/lokaal01.html
```

Open `lokaal01.html` lokaal voor de vergelijking, of `lokaal01.mp4` voor de volledige opbouwfilm. De bijbehorende `lokaal01.blend` staat in de frame-uitvoer. De bron, solvermesh, materiaal-ID's en invoerhashes worden voor het renderen vergeleken. De HTML en MP4 zijn gegenereerde uitvoer, geen tweede bron van geometrie.

## Golfveld in de ruimte

De [2D-golfproef](wavefield/) toont de berekende druk in het hele horizontale vlak: uitbreiding, reflectie, buiging rond het scherm en interferentie. Dit is een afzonderlijk model, geen 3D-validatie of uitbreiding van de padvisualisatie.

Ook de [3D-volumeproef](wave3d/) gebruikt hetzelfde maatplan, met meubels, vloer en plafond. De drukoppervlakken komen uit het berekende volume. Voorwaarden, analytische vergelijkingen en grenzen zijn apart beschreven.

## Interactief atelier

De [atelierproef](studio/) begint in 2D. De gebruiker opent zelf het draaibare 3D-lokaal, en kan daarna een gesynchroniseerde drukdoorsnede inschakelen voor twee bekende schermstanden. Het maatplan en het berekende 3D-volume blijven herleidbaar.
