# EAI Acoustic Lab

Een zelfstandig, browser-first onderzoeksinstrument voor geluid en akoestiek, bestemd voor het EAI Science Observatory. Geen AI tijdens gebruik: geen taalmodellen, neurale beeldherkenning, API-sleutels of externe reken- of analysetelemetrie.

## Eerste werkende route

Open het vrijveldexperiment, verplaats een ideale puntbron en een meetpunt, pas het referentieniveau aan, leg een referentie vast en vergelijk. Bekijk de formule en haar toepassingsgrenzen. Sla het project lokaal op of exporteer/importeer JSON.

Dit is een **ideaal vrijveldmodel**, geen model van een werkelijk lokaal, verkeer, geluidscherm of vergunningsberekening. Geen wanden, reflecties, absorptie, diffractie, frequentieweging, werkelijke meting of advies. De 2D-kaart is een doorsnede door een ideaal 3D-geluidsveld, geen begrenzing.

## Lokaal ontwikkelen

Node 22+; installeer de vastgelegde buildpakketten. De publieke toepassing heeft geen externe runtime-diensten; PDF/OCR-assets zijn lokaal gebundeld.

```sh
npm install --ignore-scripts --no-audit --no-fund
npm test
npm run build
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000. De browser heeft geen netwerkverbinding nodig voor de berekeningen. Browser-QA: `npx playwright install chromium`, `npm run test:browser`, `npm run test:import`.

## Indeling

- `apps/web/`: statische front-end, relatieve paden.
- `packages/core/`: onafhankelijke natuurkunde en projectcontracten; één implementatie per formule.
- `data/`: kandidaatbronregister; geen ongetoetste materiaalgegevens.
- `docs/`: architectuur, gebruikersroutes, wetenschappelijke validatie, roadmap.
- `tests/`: analytische regressietests en browsergebruikerstaken.
- `scripts/`: reproduceerbare statische build.
- `dist/`: gegenereerd publicatieartifact (niet in Git).

## Publicatie

De EAI-website behoudt haar bestaande beschermde main/CI/Theory7-procedure. Een later integratie-PR importeert een gecontroleerd artifact op `tools/science-observatory/labs/akoestiek/`. Geen automatische productiedeploy vanuit deze repo. Zie [releaseprotocol](docs/release.md).

## Status en licentie

Foundation 0.1.0; analytische verificatie en browser-QA ingericht. Empirische validatie en volledige solver-/licentieaudit zijn nog open. Hergebruik van derden pas na licentie- en modelcontrole. De licentiekeuze voor eigen code is nog niet door de eigenaar vastgesteld.

## Scientific foundation kandidaat 0.2
Tweede experiment: [Maekawa-Tatge](docs/solver-audit.md), een ideaal enkelvoudig scherm. Geen werkelijke scherm-/omgevingsvoorspelling. De onafhankelijke Pyroomacoustics-test wordt alleen in CI gebruikt; geen productieafhankelijkheid. Zie CI voor uitgevoerde resultaten.

## Spatial Lab kandidaat 0.3
Open `spatial.html` in de build. Gedeeld 3D-coördinatenmodel, meerdere onafhankelijke puntbronnen en meetpunten, 2D-kaart met berekende celwaarden, draaibare orthografische 3D-projectie, één ideaal scherm, lokale projecten en scenariovergelijking. Zie [wetenschappelijke scope en UX](docs/spatial-lab.md). Geen algemene akoestieksolver, werkelijke materialen, grond/reflecties of normconformiteit.

## Data & Import kandidaat 0.4
Open `data.html`. Zes gepubliceerde, als referentiewaarden gelabelde absorptierecords; lokale eigen records; PDF-tekstextractie, afbeelding/PDF-rendering en klassieke OCR (Tesseract OEM 0, Nederlands/Engels); beperkte regelherkenning, broncontrole en handmatige beeldschaal; PDOK-catalogus en lokale GeoJSON-preview. Geen automatische 3D-reconstructie of materiaalactivering in de solver. Zie [importscope](docs/data-import.md). Dependencies en bestanden lokaal in dist, met SHA-256-manifest; volledige dependency-lock/licentiecontrole en empirische OCR-kwaliteit blijven releasecriteria.

## Ruimteakoestiek kandidaat 0.5
Open `room.html`. Rechthoekige ruimte met zes instelbare vlakken en echte, traceerbare materiaalrecords uit Data & Import. Bereken per octaafband Sabine en Eyring, vervang een deel van een oppervlak, vergelijk scenario's. ISO 354 gerapporteerde absorptie uitsluitend voor Sabine; onbekende meetbasis niet inzetbaar. Projecten bewaren de volledige materiaalsnapshot. Geen empirisch gevalideerde ruimtevoorspelling, reflectiepaden of normtoetsing. Zie [ruimteakoestiek](docs/room-acoustics.md). Ruimteakoestiek is apart van Spatial Lab; schermmodel blijft ongewijzigd. Browser-QA: `npm run test:room`.

## Fixed Workbench kandidaat 0.6
Vaste viewport op alle bestaande pagina's: footer Ruimte/Buiten/Proeven/Data, afzonderlijke instellingen en camera/OCR. Opstelling is het starttabblad van de kamer. Bewerkbare 2D/3D-geometrie, vier opstellingsvoorbeelden, acht objecttypes, verplaats/draai/verklein/dupliceer/verwijder, ruimteafmetingen, rasterstap en lokale projectopslag. Geometrie-objecten worden niet akoestisch doorgerekend; oppervlakteabsorptie via F04 blijft actief. Zie [UX-contract](docs/fixed-workbench.md). Extra browsercontrole: `npm run test:frame`.

## Foto naar ruimte kandidaat

Open Ruimte → Opstelling → Van foto naar ruimte. Meet de ruimte, kalibreer per foto een gemeten vlak, controleer hoekkandidaten en projecteer gekozen vloerpunten naar bewerkbare objecten. Geen automatische semantische herkenning, fotogrammetrie of objectakoestiek. Zie [fotoreconstructie](docs/photo-reconstruction.md).
