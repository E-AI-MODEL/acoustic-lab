# Lokaal 01 · Atelier

Hetzelfde lokaal, van maatplan naar schaalmodel. Het begint altijd stil in 2D. **Bekijk in 3D** opent de camera en bouwt vloer, wanden, kozijn en meubels op. Overzicht is draaibaar; Ooghoogte heeft een aparte camera. De twee bekende schermstanden mogen in beide weergaven worden gekozen. Terug naar 2D bewaart die keuze. Bij de toegankelijkheidsvoorkeur *minder beweging* gaat de overgang direct.

## Wat echt samenhangt

- [blueprintEAI](https://github.com/E-AI-MODEL/blueprintEAI/blob/main/SKILL.md) levert de methode: eerst maten, dan delen op hun echte plek, van bovenaanzicht naar ruimte, daarna controleren op gekozen beelden. Dit is een interactieve toepassing van die methode: eigen WebGL 2-renderer, geen overgenomen 3D-bestand, geen CDN, geen texturen of tracking van buiten.
- De 2D-tekening, de 3D-onderdelen en de wetenschappelijke proef nemen dezelfde [metrische bron](../lokaal.svg) en [onderdelenfunctie](../geometry.py). De cutaway, het houtbeeld, licht, kozijnprofielen en decoratieve details zijn weergave; ze wijzigen de akoestische materiaaleigenschappen niet. De door de solver gebruikte grenzen blijven gesloten.
- De knop **Drukveld** toont een horizontaal of verticaal vlak in het daadwerkelijk [berekende 3D-volume](../wave3d/). Tijd en snedepositie zijn bedienbaar en dezelfde index blijft behouden als je A en B vergelijkt. Bron en meetpunt staan op hun metrische posities.
- Voor het interactieve beeld is het geëxporteerde veld gereduceerd tot een raster van 10 cm en stappen van 0,8 ms. De positieve en negatieve druk worden met dezelfde vaste schaal getekend; kleur verzadigt boven ±1,35 relatieve eenheid. De solver zelf gebruikt 2,5 cm en 40 µs. De build weigert andere geometrie/onjuiste volumebestanden op basis van de gemeten SHA-256. Geen realtime herberekening, onbeperkt versleepbare meubels, gemeten geluidsdruk, absolute dB of productiepublicatie.
- Het model ondersteunt WebGL 2. Zonder die mogelijkheid blijft de basisplattegrond met de twee standen beschikbaar. Het bestandsvoorbeeld werkt offline in een volledige browser; een bestandsvoorbeeld op iOS is niet hetzelfde als Safari. Drukbeeld vereist ook DecompressionStream.

## Bouwen en toetsen

Draai eerst de twee volumes uit [de 3D-golfproef](../wave3d/). Gebruik daarna:

```sh
python build.py /tmp/lokaal-3d /tmp/lokaal-atelier.html
node test-studio.mjs /tmp/lokaal-atelier.html /tmp/atelier-stills
node capture.mjs /tmp/lokaal-atelier.html /tmp/atelier-filmframes
ffmpeg -framerate 12 -i /tmp/atelier-filmframes/%03d.jpg -c:v libx264 -pix_fmt yuv420p -movflags +faststart /tmp/lokaal-atelier.mp4
```

Browsertests checken: expliciete start in 2D, optionele opbouw, toetsenbordrotatie, ooghoogte, verschuifbare horizontale/verticale snede, dezelfde tijd in A/B, terugkeer met behoud schermstand, geen netwerkverzoeken, geen documentscroll bij vier schermgroottes. Statische beelden van plattegrond, opbouw, overzicht, ooghoogte en de snede worden gemaakt om visueel te beoordelen. De geautomatiseerde schermgroottes zijn geen fysieke iPhone-test.
