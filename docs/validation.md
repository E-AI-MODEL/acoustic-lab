# Wetenschappelijke validatie

F01 free-field-point-source@1.0.0. Relatie: Lp(r)=Lp(1 m)-20 log10(r/1 m). Zie FHWA en OSHA in data/sources.json. Model idealiseert bolvormige verspreiding van een puntbron in vrij veld. De kaart is een vlak in 3D, geen 2D-golfsolver. De ondergrens van 1 m is een gekozen domeinbeperking, geen fysische nabijveldgrens. Geen metingen, frequentieweging, materiaal, interferentie, reflectie of obstakels. Geen advies of normconformiteit.

Analytische cases: 90 dB op 1 m -> 83.97940008672037 op 2 m -> 77.95880017344075 op 4 m -> 70 op 10 m. Toetsing op afstand, verdubbeling, symmetrie, ongeldige invoer, scenariovergelijking en projectroundtrip. Geen empirische validatie. Tests moeten daadwerkelijk groen zijn voordat 'geverifieerd' als uitvoeringsstatus wordt geclaimd.

## Vervolg audit

Per kandidaat: oorspronkelijke methode en versie, implementatie, licentie inclusief dependencies/data, ondersteunde fenomenen, invoer/uitvoer, numerieke methode en foutmarge, browserhaalbaarheid. Test analytische gevallen, vergelijk met onafhankelijke solver, vergelijk waar relevant met BRAS-gemeten referenties. Leg datasetversie, meetopstelling, foutmetriek en tolerantie vooraf vast. ISO 9613-2 en CNOSSOS pas claimen na norm-/implementatietoets. Geen zelfbedachte ontbrekende eigenschappen.

## F02 en onafhankelijke solver
Zie [solver-audit.md](solver-audit.md) voor de bronformule, modelgrenzen, analytische fixtures en CI-only cross-solver-test van F01. Geen empirische validatie van F02. CI-resultaten worden als artifact vastgelegd; geen bewijsclaim voor niet-uitgevoerde tests.

## F03 spatial
See [Spatial Lab](spatial-lab.md) for scope, equations, numerical fixtures and what still lacks empirical evidence. Prior F01 Pyroomacoustics check passed in PR #2; it does not validate F03 or the screen.

## F04 statistical room decay
Analytic tests and a uniform-coefficient comparison with Pyroomacoustics theory (CI-only). This tests formula implementation, not actual room decay or material validity. See [room-acoustics.md](room-acoustics.md).

## Fotogeometrie kandidaat

Zie [fotoreconstructie](photo-reconstruction.md) voor analytische perspectiefcases, klassieke hoekkandidaten en browserroute. Echte foto- en apparaatmetingen blijven noodzakelijk.
