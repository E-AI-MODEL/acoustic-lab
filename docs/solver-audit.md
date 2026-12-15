# Scientific Foundation & Solver Audit — 2026-12-08

## Documentatieonderzoek (geen volledige licentie- of broncodeaudit)

| Kandidaat | Vastgestelde documentatiefeiten | Besluit in deze PR | Open toetsing |
|---|---|---|---|
| [algo-acoustics](https://pkg.go.dev/github.com/cwbudde/algo-acoustics) | Go, MIT, browserdemo in Go/WASM worker, image source, ray tracing; work in progress, Go module zonder stabiele v1 | Eerste kandidaat voor browser-room solver, nog niet ingebouwd | Pin commit, transitieve licenties, reproduceerbare WASM build, offline assets, BRAS-case en CPU/geheugen |
| [Pyroomacoustics v0.10.1](https://github.com/LCAV/pyroomacoustics/releases/tag/v0.10.1) | MIT, Python/C++, 2D/3D, image source/ray tracing; [CPython 3.12 Linux wheel](https://pypi.org/project/pyroomacoustics/0.10.1/) beschikbaar | CI-only cross-solver smoke test: vrije directe weg, 2 en 4 m. Geen browserdependency | Resultaat CI en uitbreiding naar reflectie; dependency/licentieaudit voor distributie |
| [NoiseModelling](https://github.com/Universite-Gustave-Eiffel/NoiseModelling) | Java, GPL-3.0, H2GIS, CNOSSOS-gebaseerd; meerdere diffractie-/reflectiepaden | Kandidaat voor offline onafhankelijke buitenreferentie, geen browserintegratie | Pin release, GPL-verplichtingen, modelversie, installatie, referentiecases, afzonderlijke uitvoering |
| [acmap](https://www.stline.it/en/wiki/acmap/) | JS, Apache-2.0 volgens maker; vereenvoudigde overdracht, geen volledige ISO 9613-2 | Alleen vergelijken als functioneel/browser-voorbeeld | Pin bron, code- en dependency-audit, numerieke toets; geen ISO-claim |
| [BRAS v3](https://depositonce.tu-berlin.de/items/38410727-febb-4769-8002-9c710ba393c4) | Versie 2020-10-06, afzonderlijke geometrie-, bron-, materiaal- en meetbestanden; grote ZIP's | Referentiedataset kiezen per verschijnsel, niet blind alle bestanden in Git | Exacte subset, licentietekst, hash, eenheden, meetcondities, toegestane opslag |
| [TU/e dataset](https://research.tue.nl/en/datasets/comparing-room-acoustics-simulation-tools-dataset-for-reproducing/) | CR2/CR4, geometrieën, materiaalparameters, solverresultaten en scripts | Tweede onafhankelijke vergelijkingsbron voor kamerakoestiek | Download/pin/licentie en reproduceerbaarheid |
| [PDOK 3D Geluid](https://api.pdok.nl/kadaster/3d-geluid/ogc/v1) | Kandidaat voor geometrie, geen geluidsmetingen | Nog geen integratie | API, CORS, CRS, hoogte/schaal, licentie, ontbrekende waarden |

Geen externe solver is onderdeel van de productieapp. Pyroomacoustics, NumPy en SciPy worden uitsluitend door CI gebruikt; exacte pakketversies vastgelegd, geen volledige transitive lock/hash-audit. De audit is gefaseerd; de bron- en meetdatabanken zijn niet ingelezen.

## F02: Maekawa-Tatge, één scherm

Bron [Recent Developments of Noise Attenuation Using Acoustic Barriers for a Specific Edge Geometry, Computers 2021, 9(12),129](https://www.mdpi.com/2079-3197/9/12/129), Maekawa-Tatge formule A=10log10(3+20N), N=2 delta f/c. [FHWA hoofdstuk 3](https://www.fhwa.dot.gov/ENVIRonment/noise/noise_barriers/design_construction/design/design03.cfm) onderbouwt geometrie en frequentieafhankelijkheid. Dit is een gepubliceerde empirische benadering; geen nieuwe formule en geen implementatie van ISO 9613-2 of CNOSSOS. De bron is via zoekindex ingezien; volledige artikeltekst was niet toegankelijk tijdens deze audit.

Implementatie: ideale puntbron, twee horizontale afstanden, hoogten, één ondoorlatend dun star scherm met oneindig lange bovenrand; verticale doorsnede; constante c=343 m/s; geïdealiseerd vrij veld. Strikte geometrische schaduw (hoogte groter dan zichtlijn), geen resultaat bij vrij zicht of aanraking. Voor de demo gekozen numeriek domein 0<N<=10; dat is geen gevalideerde fysische betrouwbaarheidsgrens. Geen afkapping of schatting buiten bereik. Geen reflectie, grond, zijranden, transmissie, wind, materiaalspectrum, normconformiteit of advies. Referentieniveau op 1 m heeft betrekking op de geselecteerde frequentie, geen dB(A) of spectrum. De afschermingsgrafiek toont afzonderlijke toonwaarden, geen gezamenlijke energie. Vergelijking berekent Lp zonder scherm minus A.

### Bewijs en grenzen

- Analytische/algoritmische fixture: twee 3-4-5 driehoeken, direct 6 m, omweg 10 m, delta 4 m, 343 Hz -> lambda 1 m, N=8, A=10log10(163). Tests voor symmetrie, monotoniciteit binnen domein, afwijzing van niet-ondersteunde gevallen en import/export.
- Onafhankelijke solver-smoketest: Pyroomacoustics v0.10.1, max_order=0, twee afstanden 2 en 4 m, verhouding van RIR-energie; tolerantie 0.1 dB tegenover eigen F01. Dit toetst uitsluitend directe bolvormige verspreiding. De CI schrijft de numerieke waarden naar cross-solver-free-field.json.
- F02 empirische validatie open. Vooraf vastleggen van geschikt gemeten enkelvoudig-randgeval, bron-/ontvangergeometrie, frequenties, materiaal/grondcondities en relevante onzekerheid; vergelijking met NoiseModelling alleen wanneer dezelfde toepassingsvoorwaarden te configureren zijn. Geen fysieke foutmarge uit analytische tests afleiden.

## UI/UX/UCX

Navigatie tussen echte experimenten, geselecteerde frequentie, directe vergelijking zonder/met scherm, schaalgelijke doorsnede, niet-ondersteunde resultaten zichtbaar afwezig, tabel met afgeleide grootheden, bronlinks, lokaal herstel, projectexport/import. Desktop en 390 px mobiel geautomatiseerd getoetst via CI. Werkelijke gebruikerstest, visuele beoordeling en toetsenbord/a11y buiten de geautomatiseerde route blijven open.
