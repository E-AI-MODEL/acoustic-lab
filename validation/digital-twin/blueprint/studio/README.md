# Lokaal 01 · Atelier

Hetzelfde lokaal, van maatplan naar schaalmodel. Het begint altijd stil in 2D. **Bekijk in 3D** opent de camera en bouwt vloer, wanden, kozijn en meubels op. Overzicht is draaibaar; Ooghoogte heeft een aparte camera. Versleep het scherm in 2D of gebruik de schuif in 2D en 3D. Het scherm kan over 1,35 m verschuiven in stappen van 1 cm. De kamer, meubels, bron en ontvanger blijven vast. Terug naar 2D bewaart je eigen stand. Bij de toegankelijkheidsvoorkeur *minder beweging* gaat de overgang direct.

## Bediening

Onderin wissel je tussen **Ruimte**, **Luisteren** en **Geluidsgolven**. Zo blijft het lokaal zichtbaar terwijl alleen de bediening voor de gekozen taak wordt getoond. Gebruik in Ruimte de schuif of de −/+ knoppen voor stappen van één centimeter. A en B zijn de twee vaste standen. De 2D/3D-keuze en de 3D-kijkhoek staan samen bij het beeld. De onderste navigatie bevat alleen de drie werkstanden en gebruikt een onderstreping in plaats van gekleurde pillen. Met **Geluidsgolven** open je vanuit de plattegrond in één tik het 3D-golfbeeld rond 11,2 ms. Speel de puls af of schuif door de eerste 40 ms. A/B gebruikt dezelfde tijd en schaal; hiervoor zijn alleen de twee vaste standen berekend. Het rekenmodel is niet gewijzigd.

## Wat echt samenhangt

- [blueprintEAI](https://github.com/E-AI-MODEL/blueprintEAI/blob/main/SKILL.md) levert de methode: eerst maten, dan delen op hun echte plek, van bovenaanzicht naar ruimte, daarna controleren op gekozen beelden. Dit is een interactieve toepassing van die methode: eigen WebGL 2-renderer, geen overgenomen 3D-bestand, geen CDN, geen texturen of tracking van buiten.
- De 2D-tekening, de 3D-onderdelen en de wetenschappelijke proef nemen dezelfde [metrische bron](../lokaal.svg) en [onderdelenfunctie](../geometry.py). De cutaway, het houtbeeld, licht, kozijnprofielen en decoratieve details zijn weergave; ze wijzigen de akoestische materiaaleigenschappen niet. De door de solver gebruikte grenzen blijven gesloten.
- **Geluidsgolven** toont in eerste instantie twee driedimensionale oppervlakken van gelijke druk uit het [berekende 3D-volume](../wave3d/), voor +0,36 en −0,36 relatieve druk. De browser haalt ze uit dezelfde samples met marching tetrahedra op elke tweede rasterpositie (stap 20 cm); hellingen uit het 10 cm beeldraster verzachten alleen de belichting. Er zijn geen getekende bollen, stralen, ingevulde paden of animaties van ontbrekende tijdsamples. Dunne halftransparante fronten laten de ruimte en andere fronten zichtbaar. Selecteer **Vergelijk A/B** voor twee gelijktijdige beelden met dezelfde camera en dezelfde projectieschaal. Bij een smal scherm staan ze onder elkaar. Tijd en kijkhoek bedien je voor beide tegelijk. Kleuren blijven gelijk tussen A en B. De tijdstappen worden vertraagd afgespeeld. Vlakken zijn geselecteerde drukwaarden, geen fysieke schillen. De horizontale of verticale doorsnede toont contourlijnen op ±0,18, ±0,36 en ±0,72 en een lichte druklaag eronder. De lijnen interpoleren uitsluitend de 10cm-samples van de gekozen snede. Ruimte, daglicht en afwerking veranderen niet bij het openen van de golflaag. Bron en meetpunt hebben dezelfde metrische positie als in het maatplan.
- Voor het interactieve beeld is het geëxporteerde veld gereduceerd tot een raster van 10 cm en stappen van 0,8 ms. De positieve en negatieve druk worden met dezelfde vaste schaal getekend; kleur verzadigt boven ±1,35 relatieve eenheid. De solver zelf gebruikt 2,5 cm en 40 µs. De build weigert andere geometrie/onjuiste volumebestanden op basis van de gemeten SHA-256. Geen herberekening van het volledige drukvolume, onbeperkt versleepbare meubels, gemeten geluidsdruk, absolute dB of productiepublicatie. Bij een eigen stand wordt de druklaag uitgeschakeld; de volumebestanden gelden alleen voor A en B.
- Het model ondersteunt WebGL 2. Zonder die mogelijkheid blijft de basisplattegrond met de twee standen beschikbaar. Het bestandsvoorbeeld werkt offline in een volledige browser; een bestandsvoorbeeld op iOS is niet hetzelfde als Safari. Drukbeeld vereist ook DecompressionStream.

## Op het meetpunt

Open **Geluidsgolven → Meetpunt**. De grafiek toont de relatieve druk op (6; 3; 1,45) m in dezelfde 3D-proef. Beide sporen gebruiken dezelfde schaal en dezelfde klok als de golf. Sleep over de grafiek of gebruik de tijdschuif; de grafiek gebruikt de oorspronkelijke stappen van 0,4 ms, de golfweergave toont elke tweede stap. Er is geen afzonderlijke audio- of zichtlijnsimulatie gebruikt om deze grafiek te maken.

De stippellijnen zijn ±8% van de vroege piek van B (eerste 45 samples). In deze proef overschrijdt A de drempel voor het eerst bij 14,8 ms en B bij 13,2 ms. Dit is een reproduceerbare modelvergelijking, geen meting van geluidsdruk, hoorbaarheid of algemene tijdwinst. De build weigert andere CSV's dan de bij dit volume behorende [A](../wave3d/A-receiver.csv)- en [B](../wave3d/B-receiver.csv)-sporen en controleert tijdstappen, meetpositie en beide eerste drempeloverschrijdingen.

## Zelf verplaatsen en luisteren

1. Sleep in het maatplan het scherm naar beneden of gebruik **Scherm opzij**. Dezelfde verplaatsing is meteen zichtbaar in 3D.
2. Open **Luisteren** en kies **Bereken geluid**. De browser rekent de vaste referentie A én je huidige stand lokaal opnieuw uit in een Web Worker. Als je het scherm daarna verplaatst, worden het luisterresultaat en eventuele audio ongeldig.
3. Vergelijk **Luister A** en **Luister hier**. Beide gebruiken dezelfde drie synthetische testtikjes en dezelfde versterking binnen het paar. Het gaat om het verschil, niet om een meting van het volume in de werkelijkheid.

De invoer is hetzelfde maatplan met 326 driehoeken; alleen de 12 driehoeken van het scherm krijgen de gekozen verplaatsing. De browser gebruikt de bestaande geleende mesh-ISM uit [algo-acoustics](https://github.com/CWBudde/algo-acoustics/tree/4c4e5f82b97677b2eb14e56c5bb9606a3c7f74cf), gepind op die revisie en met [de correctie voor zichtlijn](../../opaque-screen-probe.patch). Methodereferentie voor de beeldbronnen: [Allen & Berkley (1979)](https://doi.org/10.1121/1.382599). Dit is de vroege respons tot 80 ms: 343 m/s, speculaire reflectie tot orde twee, diffractie tot orde één, 24 kHz. De materiaalwaarden zijn aannames uit de metrische proef, geen gemeten materiaaleigenschappen. Geen late nagalm, geen absolute geluidsdruk, geen empirisch gevalideerd vertrek.

[Luistermetingen](luistermetingen.json): bij 125 cm verschuiving ziet de solver een vrij direct pad van vier meter, dus 11,66 ms bij 343 m/s; bij A blijft het directe pad geblokkeerd. In vier Chromium-vensters is voor beide standen een verschillende afspeelbuffer aan Web Audio aangeboden, zonder clipping, met gelijk testfragment en schaal. De test controleert de exacte scène-hash, verplaatsing in beide weergaven en het verwerpen van verouderde resultaten. Tijden zijn alleen duur van de betreffende tweede berekening in het paar, exclusief het starten van WebAssembly; geen telefoonprestatie.

## Bouwen en toetsen

Draai eerst de twee volumes uit [de 3D-golfproef](../wave3d/). Gebruik daarna:

```sh
# Go 1.25.5; eerst een checkout van de solver met de gepinde commit.
sh build-listening.sh /pad/naar/algo-acoustics /tmp/lokaal-wasm
python build.py /tmp/lokaal-3d /tmp/lokaal-atelier.html \
  --wasm /tmp/lokaal-wasm/listening.wasm \
  --wasm-runtime /tmp/lokaal-wasm/wasm_exec.js \
  --notices /tmp/lokaal-wasm/THIRD-PARTY-NOTICES.txt
node test-listening.mjs /tmp/lokaal-atelier.html /tmp/luistermetingen.json
node test-studio.mjs /tmp/lokaal-atelier.html /tmp/atelier-stills
node capture.mjs /tmp/lokaal-atelier.html /tmp/atelier-filmframes
ffmpeg -framerate 12 -i /tmp/atelier-filmframes/%03d.jpg -c:v libx264 -pix_fmt yuv420p -movflags +faststart /tmp/lokaal-atelier.mp4
```

Browsertests checken: expliciete start in 2D, één tik naar het golfbeeld, lege begintoestand, uit het volume komende driehoeken na de puls, afspelen, synchroon vergelijken, optionele opbouw, toetsenbordrotatie, ooghoogte, verschuifbare horizontale/verticale snede, dezelfde tijd in A/B, terugkeer met behoud schermstand, geen netwerkverzoeken, geen documentscroll bij vier schermgroottes. Statische beelden van plattegrond, opbouw, overzicht, ooghoogte en de snede worden gemaakt om visueel te beoordelen. De geautomatiseerde schermgroottes zijn geen fysieke iPhone-test.

Maak een portretopname van de daadwerkelijke golfweergave (A, B, daarna een snede):

```sh
node capture-waves.mjs /tmp/lokaal-atelier.html /tmp/golf-filmframes
ffmpeg -framerate 8 -i /tmp/golf-filmframes/%03d.png -c:v libx264 -pix_fmt yuv420p -movflags +faststart /tmp/geluidsgolven.mp4
```
