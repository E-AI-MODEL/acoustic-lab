# UI, UX en UCX

Referentie: EAI website, bestaande Science Observatory en Melkweg-lab. Ontwerpafspraak: dark scientific workspace, leesbare typografie, beperkt kleurpalet, status/eenheden direct bij gegevens. Overgenomen als ontwerprichtlijn, niet als kopie van een bestaande codebase of beweerde gemeten gebruikersvoorkeur.

## Eerste gebruikersroute

Bezoeker opent direct een experiment zonder account. Verplaatst bron en meetpunt via kaart of bereikvelden. Ziet berekend niveau plus afstand en modelgrenzen. Legt referentie vast, wijzigt positie, vergelijkt en raadpleegt de formule. Export/import en lokale opslag ondersteunen vervolggebruik. Op mobiel herschikken kaart/bediening; geen verplicht vast scherm of horizontale scroll. Inactieve functies staan uitsluitend in Ontwikkelstatus. Tabnavigatie via toetsenbord; drag heeft een alternatief.

## Gebruikersroutes die nog ontworpen en getoetst moeten worden

- Ontdekken: experimenten per natuurkundig verschijnsel, uitleg pas waar relevant.
- Simuleren: voorbeeldomgeving of eigen maatvoering; kies model naar onderzoeksvraag.
- Importeren: foto, PDF, CAD, kaartselectie; controleer geometrie en materiaal vóór berekening.
- Meten: audio en kalibratie, meetresultaat versus berekening.
- Vergelijken/optimaliseren: verander maatregel, behoud uitgangssituatie; frequentie en meetpunt, beperkingen.
- Kennisbank: formules, materiaalgegevens, toepassingsbereik, originele bronnen en validatie.

UI: contrast, focus, schaalbaarheid, duidelijke legenda en numerieke labels. UX: taakvoltooiing, foutpreventie, terugkeer, consistentie, keyboard en touch. UCX: vindbaarheid, uitleg voor verschillende voorkennis, export, transparantie, privacy en vertrouwen. Geen analytics in runtime zonder nieuwe expliciete keuze. Werkelijke gebruikerstests zijn nog niet uitgevoerd; geautomatiseerde tests zijn geen vervanging. Observeer taakvoltooiing, fouten, tijd en begrip via vrijwillige gebruikerstests met leerlingen/docenten en niet-technische volwassenen.

## Tweede route: geluidsscherm
Twee echte experimenten met herkenbare navigatie. Verticaal zijaanzicht, frequentiekeuze, direct verschil voor/na en afleidingen in apart tabblad. Geen schijnresultaat bij vrije zichtlijn. Beide experimenten behouden hun eigen schema en lokale opslag; een schermproject mag niet stilzwijgend als vrijveldproject worden ingelezen. Samenvoegen tot een gedeeld ruimtelijk project is pas in Spatial Lab voorzien.

## Spatial Lab route
Open example, select/add points, edit coordinates or drag on plan, see sampled calculated levels, rotate 3D view, add ideal screen, compare and inspect contributions; save/export and return. Mobile orders map, controls and detailed results, with a live result beside the controls. Fixed colour bins and explicit unavailable values; native keyboard controls. See [Spatial Lab](spatial-lab.md). Human user testing and visual review remain open.

## Room acoustics route
Open example, edit room size, choose one of six surfaces, inspect material provenance, set replacement percentage, confirm/apply, compare same-band estimates, save and return. Material selection links to the existing data workspace; no silent activation. Compact shared mobile navigation, editor-adjacent result, keyboard controls and clear unknown-band states. See [room-acoustics.md](room-acoustics.md).

## Fixed Workbench (owner requirement)
The former document-scroll layout is prohibited. Every destination uses a fixed viewport with persistent bottom navigation, separate settings and camera entry. Desktop shows bounded panes; mobile switches them using explicit pane controls. Only local pane/document/table/dialog overflow is allowed. The physical arrangement is the room entry tab; reuse existing calculation and provenance tabs. See [fixed-workbench.md](fixed-workbench.md).

## Foto naar ruimte

Opstelling bevat een begrensde werkruimte voor lokale foto's, expliciete gemeten referenties, controlepunten, plattegrond en bevestigde overgang naar de 2D/3D-editor. De foto is geen automatische reconstructie; een controleverslag is afzonderlijk exporteerbaar. Zie [fotoreconstructie](photo-reconstruction.md).
