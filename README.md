# EAI Acoustic Lab

Een zelfstandig, browser-first onderzoeksinstrument voor geluid en akoestiek, bestemd voor het EAI Science Observatory. Geen AI tijdens gebruik: geen taalmodellen, neurale beeldherkenning, API-sleutels of externe reken- of analysetelemetrie.

## Eerste werkende route

Open het vrijveldexperiment, verplaats een ideale puntbron en een meetpunt, pas het referentieniveau aan, leg een referentie vast en vergelijk. Bekijk de formule en haar toepassingsgrenzen. Sla het project lokaal op of exporteer/importeer JSON.

Dit is een **ideaal vrijveldmodel**, geen model van een werkelijk lokaal, verkeer, geluidscherm of vergunningsberekening. Geen wanden, reflecties, absorptie, diffractie, frequentieweging, werkelijke meting of advies. De 2D-kaart is een doorsnede door een ideaal 3D-geluidsveld, geen begrenzing.

## Lokaal ontwikkelen

Node 22+; geen productie-afhankelijkheden.

```sh
npm test
npm run build
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000. De browser heeft geen netwerkverbinding nodig voor de berekeningen. Browser-QA (optioneel lokaal): `npm install --no-save --ignore-scripts playwright@1.56.1`, `npx playwright install chromium`, `npm run test:browser`.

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
