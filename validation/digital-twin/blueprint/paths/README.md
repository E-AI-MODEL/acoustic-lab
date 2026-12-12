# Geluidsroutes: twee opstellingen op dezelfde tijdlijn

Dit is de zichtbare tegenhanger van de [opbouwfilm en A/B-audio](../README.md). De werkelijke reflectiepunten komen uit dezelfde ISM-berekening als de vroege aankomsten. De lijn stopt bij de eerste doorsnijding van het scherm. Die rode lijn is een geometrisch afgebroken pad, geen extra aankomst. De bewegende punten geven de voortgang van afzonderlijke paden aan bij 343 m/s, geen gesimuleerd drukveld. Per paneel staat eronder de eerste 42 ms van de werkelijk berekende impulsrespons bij het meetpunt, op één gedeelde relatieve schaal.

| Opstelling | Direct | Eerste reflectie | Spiegelende reflectiepaden |
|---|---:|---:|---:|
| A · scherm ertussen | geen; geometrische blokkade na 1,90 m / 5,54 ms | 14,75 ms | 11 |
| B · scherm opzij | 4,00 m / 11,66 ms | 11,75 ms | 18 |

De telling omvat alle door deze proef geretourneerde spiegelende paden van eerste of tweede orde. De standaardweergave toont de vroegste aankomsten, niet alle lijnen tegelijk; selecteer elk individueel pad in het menu. Diffuse energie zit in de daadwerkelijk berekende respons, niet in de getekende paden. Dit blijft een proef met fictieve materiaaleigenschappen: geen SPL, gevalideerde nagalmtijd of meting.

## Herhalen

1. Genereer de oorspronkelijke scène en de drie responsen volgens de [werkwijze voor Lokaal 01](../README.md), op de vastgezette motor met de testcorrectie voor het ondoorlatende scherm.
2. Pas [trace-only.patch](trace-only.patch) toe in een tijdelijke checkout van die gecorrigeerde motor. Deze extra patch maakt de begin-, reflectie- en eindpunten beschikbaar zonder de berekening te wijzigen. Het originele browserproduct wordt niet gewijzigd.
3. Kopieer `export.go.txt` uit deze map als `cmd/eai-trace/main.go` naar die checkout en draai daar `go run -mod=readonly ./cmd/eai-trace /absoluut/pad/naar/blueprint-scene`.
4. Bouw de zelfstandige HTML met `python validation/digital-twin/blueprint/paths/build.py artifacts/blueprint-scene artifacts/blueprint-output/geluidsroutes.html` en toets met `node validation/digital-twin/blueprint/paths/test-paths.mjs artifacts/blueprint-output/geluidsroutes.html`. Voor een optionele video-export genereert `record.mjs` beelden op 10 fps voor FFmpeg.

**Gecontroleerd in de cloud:** 30/30 paden hebben correcte bron en eindpunt, en hun segmentlengtes en aankomsttijd sluiten aan op de solver. Alle drie opnieuw berekende impulsresponsen waren byte-identiek met en zonder de instrumentatiepatch. De interface is in vier Chromium-vensterformaten getest, met afspelen, pauzeren, terugspoelen, padselectie, gelijke plotpositie voor de gedeelde cursor en nul externe verzoeken. Geen fysieke telefoontest.
