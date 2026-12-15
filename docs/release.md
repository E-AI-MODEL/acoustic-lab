# Release en website-integratie

1. PR met eigen CI: analytische tests, projectcontract, browser desktop/mobiel, screenshots als artifact.
2. Review wetenschappelijke scope, UI/UX/UCX en licenties. Geen merge vóór geslaagde controles.
3. Na goedgekeurde merge: reproduceerbare dist-build van de exact goedgekeurde commit. Bewaar commit-ID, model- en appversie en SHA-256 per artifact.
4. Afzonderlijke PR in E-AI-MODEL/website: plaats dist onder tools/science-observatory/labs/akoestiek/, voeg navigatie/metadata toe in de juiste generator of bron, behoud assets/relatieve paden. Test site-build en beide talen waar van toepassing.
5. Website behoudt eigen beschermde main/validatie/publicatie van gecontroleerd artifact op Theory7. Geen tweede deployroute, geen directe productiemutatie vanuit deze repo.

Dit protocol is ontworpen maar nog niet uitgevoerd. De licentiekeuze voor eigen code, branchbeveiliging en daadwerkelijke hostingintegratie moeten worden vastgesteld.
