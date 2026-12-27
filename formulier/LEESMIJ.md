# Formulier rechtstreeks laten binnenkomen

Zonder deze stap werkt het formulier al: het zet een e-mail klaar naar info@kleiduif.be. Met deze stap verschijnt in het formulier ook de knop *Affiche toevoegen*. Je krijgt een mail met de affiche als bijlage en een link om goed te keuren. Daarna komen de schieting en de affiche vanzelf in de agenda en op de site, en krijgt de aanvrager een bevestiging.

Gebruik een apart Google-account voor Kleiduif.be, niet je eigen account.

1. Maak in Google Agenda een agenda "Kleiduif.be" en maak ze openbaar. Kopieer bij *Agenda integreren* de **Agenda-ID** en het **openbare adres in iCal-indeling**.
2. Plak het iCal-adres in `data/config.json` bij `googleAgendaIcal`.
3. Ga naar script.google.com, maak een nieuw project en plak de inhoud van `Code.gs`. Vul bovenaan `AGENDA_ID` in. Zet bij *Projectinstellingen* de tijdzone op Brussel.
4. Kies *Implementeren > Nieuwe implementatie > Web-app*. Uitvoeren als: **ik**. Toegang: **iedereen**. Geef de gevraagde toestemming (agenda, mail versturen en Drive, voor de affiches).
5. Kopieer het adres dat eindigt op `/exec` en zet het in `data/formulier.json`: `{"url": "https://script.google.com/macros/s/.../exec"}`.
6. Test het formulier op de site met een schieting die je daarna weigert.

Zet het adres van de goedkeuringslink nergens openbaar: wie de link heeft, kan beslissen.

## Meteen online na goedkeuring

1. Maak op GitHub een *fine-grained token* met enkel toegang tot de repository `kleiduif` en het recht *Actions: Read and write*.
2. Zet hem in Apps Script bij *Projectinstellingen > Scripteigenschappen* onder de naam `GITHUB_SLEUTEL`. Zet hem nooit in de code of op GitHub.
3. Voer de functie `instellen` een keer uit en geef de gevraagde toestemming. Doe dit voor je de nieuwe versie implementeert.
4. *Implementeren > Implementaties beheren > potlood > Nieuwe versie*.

Verloopt de sleutel, dan blijft alles werken, maar wacht een schieting weer op de volgende gewone update.

## Meldingen in de app

`instellen` maakt ook alles klaar voor de meldingen: een eigen sleutelpaar (blijft in de scripteigenschappen) en een taak die om de 5 minuten kijkt of er een schieting bijkwam. Meldingen vertrekken enkel tussen 8 en 22 uur. Voer `meldStand` uit om te zien hoeveel toestellen meedoen. Wis `MELD_PRIVE` en `MELD_PUBLIEK` nooit: dan moet iedereen zijn meldingen opnieuw aanzetten.

## Iets uit het archief halen

Voorbije schietingen staan in `data/archief.json`. Verwijder daar het blok van de schieting.
