# Roadmap en acceptatie

| Fase | Levering | Afsluitcriterium | Status |
|---|---|---|---|
| 0 Foundation | Werkend vrijveldexperiment, projectcontract, UI, CI | Analytische tests + browser desktop/mobiel + review | CI groen op PR #1; review open |
| 1 Solver audit | Model-/bronregister, licentieaudit, benchmarkcases | Onafhankelijke testresultaten en vastgestelde grenzen | CI groen in PR #2; empirische toets en integratie open |
| 2 Spatial Lab | Maatvaste coördinaten, 2D/3D-projectie, bronnen, meetpunten, één ideaal scherm | Werkende gebruikersroutes en gecontroleerde berekeningen | CI groen in PR #3; echte objecten/materialen en empirische toets open |
| 3 Import | Materiaalregister, PDF/klassieke OCR, beperkte regelherkenning, kalibratie en PDOK-catalogus | Herkomst, gecontroleerde extractie, foutanalyse | CI groen in PR #4; grafiekextractie, automatische geometrie en echte OCR-benchmarks open |
| 3b Room acoustics | Sabine/Eyring, materiaalkeuze en oppervlakken | Formule-, bron- en gebruikersroutecontrole; empirische toets apart | CI groen in PR #5; gemeten referenties en reflectiemodel open |
| 3c Fixed Workbench | Vaste viewport, camera, instellingen, fysieke opstellingseditor | Geen documentscroll, bewerkbare geometrie, mobiele/desktop routes | Kandidaat 0.6; werkelijke obstakelakoestiek blijft open |
| 4 Measurement | Signaalanalyse, kalibratie, vergelijking | Eenheden en beperkingen, meetbenchmarks | Open |
| 5 Optimization | Gevalideerde maatregelen vergelijken | Effect, onzekerheid, kosten, reproduceerbaarheid | Open |
| 6 Release | Website-integratie, toegankelijkheid, prestaties | Gecontroleerde release en site-CI | Open |

Per fase gelijkwaardige beoordeling van natuurkunde, data, functionele gebruikershandelingen, UI, UX, UCX, performance, privacy en release. Geen percentage voltooid zonder expliciete teller/noemer en bewijs. Geen empirische nauwkeurigheidsclaim op basis van alleen unit-tests. Roadmap wordt pas bijgewerkt nadat bewijs beschikbaar is.

Foto-naar-ruimte kandidaat: bevestigde vlakke perspectiefcorrectie en objectinvoer via foto's, onafhankelijk van autonome reconstructie. Zie [scope en testplan](photo-reconstruction.md). CI-resultaat en praktijktests nog te verifiëren.
