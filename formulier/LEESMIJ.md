# Formulier rechtstreeks laten binnenkomen

Zonder deze stap werkt het formulier al: het zet een e-mail klaar naar info@kleiduif.be. Met deze stap krijg je een mail met een knop *Goedkeuren*, en komt de schieting daarna vanzelf in de agenda en op de site.

Gebruik een apart Google-account voor Kleiduif.be, niet je eigen account.

1. Maak in Google Agenda een agenda "Kleiduif.be" en maak ze openbaar. Kopieer bij *Agenda integreren* de **Agenda-ID** en het **openbare adres in iCal-indeling**.
2. Plak het iCal-adres in `data/config.json` bij `googleAgendaIcal`.
3. Ga naar script.google.com, maak een nieuw project en plak de inhoud van `Code.gs`. Vul bovenaan `AGENDA_ID` in. Zet bij *Projectinstellingen* de tijdzone op Brussel.
4. Kies *Implementeren > Nieuwe implementatie > Web-app*. Uitvoeren als: **ik**. Toegang: **iedereen**. Geef de gevraagde toestemming.
5. Kopieer het adres dat eindigt op `/exec` en zet het in `data/formulier.json`: `{"url": "https://script.google.com/macros/s/.../exec"}`.
6. Test het formulier op de site met een schieting die je daarna weigert.

Zet het adres van de goedkeuringslink nergens openbaar: wie de link heeft, kan beslissen.
