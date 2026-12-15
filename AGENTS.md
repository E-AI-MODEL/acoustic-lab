# Permanente ontwikkelafspraken

- Doel: wetenschappelijk controleerbare, laagdrempelige akoestische webapplicatie. Geen AI in runtime, ook geen neurale OCR/beeldherkenning; geen externe AI-API's, accounts of API-sleutels. Klassieke beeldbewerking en numerieke optimalisatie zijn toegestaan.
- Gebruikersbestanden, projecten en geluid blijven standaard lokaal. Geen upload, analytics of netwerkverkeer zonder expliciete ontwerpbeslissing en transparantie. Voeg geen persoonsgegevens aan voorbeelden of tests toe.
- Begin met een gebruikersvraag en een end-to-end route; elke functie moet een echte handeling ondersteunen. Geen actieve dummyknoppen, fictieve uitkomsten, onjuiste labels of ongemarkeerde illustraties.
- Onderscheid analytisch geverifieerd, cross-solver vergeleken, empirisch gevalideerd en niet onderzocht. Een groene CI bewijst geen empirische nauwkeurigheid of normconformiteit.
- Scheid geometrie, materiaaleigenschappen, solver, visualisatie, documentimport en interpretatie. Gebruik SI-eenheden, expliciete model-ID's, versies, bronverwijzingen en toepassingsgrenzen. Geen onzichtbare aannames. Ongeldige invoer geeft geen getal.
- Geen nieuwe solver of externe databank zonder bron-, licentie-, eenheden- en validatiecontrole. Geen eigen implementatie die bestaande software zonder reden dupliceert. Geen claim ISO/CNOSSOS-conformiteit zonder aantoonbare volledige implementatie.
- UI/UX/UCX zijn releasecriteria: direct starten, voorspelbare bediening, toetsenbord, duidelijke foutmeldingen, leesbaarheid, mobiele bediening, terugkeer, scenariovergelijking, herleidbaarheid en export. Geen onnodige onboarding. Technische verdieping achter tabs of details.
- Browser-first, geen afhankelijkheid van CDN voor werking; complexe rekentaken later in workers of eventueel een expliciet ontworpen backend. Geen blocking lange taken op UI-thread.
- Elke PR: concrete scope, wetenschappelijke tests waar relevant, browsergebruikerstaken, mobiel/desktop, ontbrekende tests benoemen. Werk op branches; geen productiepublicatie vanuit een ongecontroleerde branch.
- Raadpleeg docs/architecture.md, docs/experience.md, docs/validation.md, docs/roadmap.md, docs/release.md. Werk deze mee bij veranderingen. Leg bewijs vast, niet alleen intenties.

## Non-negotiable fixed-screen UX (owner decision, 2026-12-08)
- The document/body must not scroll. All main destinations use one fixed viewport (dynamic viewport height, safe areas). Persistent footer navigation; distinct settings and camera/OCR entry. Do not solve overflow by adding a long page. On smaller screens use explicit work panes and tab transitions; scrolling is allowed only within a bounded editor, table, document preview or dialog where content requires it. Keep primary scene and controls separately reachable and ensure header/footer remain visible.
- Physical layouts are first-class editable project data, with metric geometry, reusable arrangements, selection, movement, numeric fields, rotation, duplication and undo. Do not imply that a rendered object is accounted for by an acoustic solver unless that model has actually been implemented and verified.
- Regression checks must assert no document scroll, footer visibility and real user tasks on desktop/mobile and compact/landscape viewports. Automated viewport tests do not establish native iOS camera or actual touch-device compatibility.

## Acoustic digital twin release gate (owner correction)
- The editable physical scene is the input to acoustic computations, not a parallel visualization. Any unsupported acoustic object/parameter must be rejected or explicitly excluded; do not present a full-scene result if relevant geometry is ignored. Editing geometry invalidates stale results. Use one scene for before/after calculations and listening.
- Prioritize verified existing geometric/hybrid solver integration, measured reference validation, and end-to-end furnished-room tasks over additional isolated experiments. See [docs/digital-twin.md](docs/digital-twin.md) and release blocker #7. The fixed viewport requirement remains unchanged.
