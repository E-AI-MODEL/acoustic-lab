# Eén lokaal, dezelfde geometrie voor beeld en geluid

![Drie beelden van dezelfde proefruimte: vrije baan, scherm in de baan en scherm opzij.](blueprint-room.jpg)

De proef gebruikt een fictieve ruimte van **8 × 6 × 3 m**, een vaste geluidsbron, één meetpunt en een verplaatsbaar, ideaal opaak scherm. Blender leest exact de drie meshbestanden die de rekenmotor krijgt. De render laat twee wanden en het plafond weg om naar binnen te kijken; alle vlakken blijven in het Blender-bestand én in de rekeninvoer aanwezig. Groen is de bron, blauw het meetpunt, oranje het scherm.

## Wat de proef aantoonde

Blender 4.3.2 en de bestaande Go-proef zijn in de cloud uitgevoerd. De controle verifieert per scène de SHA-256 van het invoerbestand, de driehoekcoördinaten en de posities van bron en meetpunt. 57 bestaande Node-tests slaagden afzonderlijk.

| Situatie | Verwachte directe aankomst | Originele motor | Met testcorrectie |
|---|---:|---:|---:|
| Vrije baan | 1 | 1 | 1 |
| Scherm ertussen | 0 | **1** | 0 |
| Scherm opzij | 1 | 1 | 1 |

De vastgezette motor voegde een direct signaal toe zonder eerst te controleren of de mesh de baan afdekte. De correctie gebruikt de al aanwezige segmentcontrole van de motor. De [proefpatch](../validation/digital-twin/opaque-screen-probe.patch) geldt alleen op de vastgezette solverrevisie in deze validatie; er is geen wijziging aan de live toepassing of upstream aangebracht. In beide vrije situaties komt het directe signaal na 11,66 ms aan: 4 m bij 343 m/s.

**Geen betrouwbare nagalmuitkomst voor dit lokaal.** Het losse scherm leidt bij deze solver tot een ongedefinieerd ingesloten volume; de berekende T20 en C50 blijven diagnostiek, geen valide praktijkvoorspelling. De proef zegt ook niet dat een echt scherm volledig ondoorlatend is of dat er geen geluid omheen gaat. Deur, raam en gemeten materialen zijn niet ingevuld of geïmproviseerd.

## Herhalen

1. Genereer de invoer met `node validation/digital-twin/fixtures.mjs artifacts/twin-fixtures`.
2. Voer de [solverprocedure](../.github/workflows/digital-twin-probe.yml) uit of download het artefact van die run. Die bewaart zowel het originele als het gecorrigeerde rapport. De verwachte fout in de originele motor blijft zichtbaar.
3. Render met Blender 4.3.2 of een compatibele versie:

   ```sh
   blender -b --factory-startup --python-exit-code 1 \
     -P validation/digital-twin/blender_scene.py -- artifacts/twin-fixtures artifacts/blender
   node validation/digital-twin/check-render.mjs artifacts/twin-fixtures artifacts/blender
   ```

Open `clear.blend`, `blocked.blend` en `moved.blend` om de drie situaties te inspecteren. Er zijn geen externe materialen, AI-diensten of accounts nodig.
