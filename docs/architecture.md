# Architectuur en grenzen

Foundation: statische ES-modules, geen runtime-dependencies. De bouwstap kopieert de webapp en onafhankelijke kernmodules naar dist. Geen CDN, backend of gebruikersaccount. Projectcontract versie 1: schemaVersion, modelId, modelVersion, scene {source{x,y}, receiver{x,y}, referenceDb}, baseline (zelfde scene of null). Alle posities in meter; 2D-coördinaten op gelijke hoogte. Decibels zijn geluidsdrukniveaus ten opzichte van een gegeven referentieniveau, niet bronvermogen.

## Doelstructuur (niet geïmplementeerd tenzij expliciet aangegeven)

| Gebied | Contract |
|---|---|
| Physics (v0 aanwezig) | Strikte invoer, model-ID/versie, waarde/eenheid of onbeschikbaar; toepassingsgrenzen |
| Geometry | Maatvaste 2D/3D representatie met posities, objecten, herkomst en onzekerheid; visuele mesh gescheiden van solvergeometrie |
| Materials | Frequentieband, absorptie/transmissie/verstrooiing apart, meetmethode, configuratie, herkomst/licentie |
| Import | Originele invoer, extractiekandidaten, eenheden, brongebied, bevestigde waarden; nooit rechtstreeks in solver |
| Solvers | Adapters naar getoetste libraries, modelselectie, limieten, status; zwaar werk in Web Workers |
| Measurement | Gekalibreerd vs ongekalibreerd expliciet; relatieve audioanalyse geen absolute dB SPL |
| Comparison | Identieke modelversies en gecontroleerde scenario-inputs, verschil met referentie, waarschuwingen |
| Optimization | Numerieke zoekmethoden en reproduceerbare rangschikking; kosten als invoer, geen ongetoetst advies |
| UI | Eenzelfde projectstate; 2D/3D, technisch tabblad, relevante bediening, export |

Geen lege module-implementaties die de indruk wekken al te functioneren. Voeg directories toe bij concrete getoetste functies. Verdiepingen: indoor, outdoor, golfverschijnselen. Interoperabel projectformaat pas wijzigen met expliciete migratie.

## Documentimport zonder AI

Voorrang aan originele PDF-tekst en vectorinformatie (PDF.js), CAD-geometrie indien beschikbaar. Voor scans: klassieke Tesseract Legacy (OEM 0, geschikte legacy traineddata, lokale worker/assets) en klassieke OpenCV-contourdetectie. Kandidaten: tabel- en grafiekextractie via geometrie; eigen vocabulaire voor frequenties, eenheden, Lp/Lw, absorptie, nagalm en isolatie. Geen neurale herkenning. Verifieer browsercompatibiliteit, licentie, dataprovenance en nauwkeurigheid vóór opname. Waarden altijd door gebruiker bevestigen. Beelden van één foto leveren niet automatisch betrouwbare maatvoering. Meerdere foto's/fotogrammetrie: apart haalbaarheidsonderzoek, schaalverankering vereist.

## Spatial candidate
[Spatial Lab 0.3](spatial-lab.md) defines a new spatial-project schema. Both plan and rotating orthographic projection use one metric scene. Source/receiver positions are 3D, levels share one frequency, one ideal infinite screen only. Real objects/materials and general solvers remain unimplemented; unsupported input is rejected rather than ignored.

## Room acoustics
F04 (`room.mjs`) is a separate statistical solver with a rectangular metric scene, six face areas and optional replacement fractions. Only source-bearing validated material records with known basis are usable. Project and reference contain material snapshots. F04 is not a ray/ISM solver and does not change F03. See [room-acoustics.md](room-acoustics.md).

## Physical layout data and application frame
Room project schema v1 accepts optional layout (missing becomes empty). The normalized layout is a validated list of at most 100 geometric objects, each a metric point or rotated rectangular box, confined to room bounds. Room dimension and surface changes preserve this geometry. The statistical solver intentionally ignores layout: furniture and obstacle acoustics remain unsupported. Shared frame controls viewport, settings, panes and navigation, not physics. Camera capture file input reuses existing local document import. See [fixed-workbench.md](fixed-workbench.md).

## Fotogeometrie kandidaat

De aparte photo-geometry-kern gebruikt een homografie voor bevestigde coplanaire punten en valideert objecten via de bestaande layout-contracten. Een klassieke hoekdetector draait in een worker. Zie [fotoreconstructie](photo-reconstruction.md).
