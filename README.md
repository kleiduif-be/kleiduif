# Kleiduif.be

Statische site zonder database, login of plug-ins. Een taak op GitHub, drie keer per dag, haalt de gegevens op en publiceert de site.

## Online zetten

1. Maak een gratis account op github.com, met tweestapsverificatie.
2. Maak een nieuwe **openbare** repository, bijvoorbeeld `kleiduif`, met `main` als hoofdtak.
3. Upload de inhoud van deze map, **ook de verborgen map `.github`**. Op een Mac zie je die map met Cmd + Shift + punt. Lukt slepen niet, kies dan *Add file > Create new file*, geef als naam `.github/workflows/site.yml` op en plak de inhoud.
4. Ga naar *Settings > Pages* en kies bij *Source* voor **GitHub Actions**.
5. Ga naar *Actions > Site bijwerken en publiceren > Run workflow*. Na een paar minuten staat de site op het adres dat je daar ziet.
6. Werkt alles, vul dan bij *Settings > Pages > Custom domain* `www.kleiduif.be` in. Laat daarna bij je domeinbeheerder een CNAME-record voor `www` naar `<jouw-gebruikersnaam>.github.io` wijzen. Volg voor `kleiduif.be` zonder www de A-records in de GitHub-documentatie. Vink ten slotte *Enforce HTTPS* aan.

Laat de mailrecords (MX) van het domein ongemoeid als je er e-mail op gebruikt.

## Een schieting toevoegen

Het makkelijkst gaat dat vanuit Google Agenda, ook op je telefoon:

1. Maak een aparte agenda "Kleiduif.be" en maak ze openbaar.
2. Kopieer in de instellingen het **openbare adres in iCal-indeling**.
3. Plak dat adres in `data/config.json` bij `googleAgendaIcal`.

Zet het soort tussen vierkante haken voor de titel, en de details als aparte regels in de beschrijving:

```
Titel:        [Weideschieting] Schieting Heers
Locatie:      Dorpsstraat 1, 3870 Heers
Beschrijving: Organisator: Club X
              Uren: 9 tot 18 uur
              Disciplines: Compak
              Tel: 0470 00 00 00
              Web: https://...
              Opmerkingen: Inschrijven tot 16 uur
```

Heb je een affiche, zet het bestand (jpg, png, webp of pdf) dan in `beeld/affiches/` en voeg de regel `Affiche: heers.jpg` toe aan de beschrijving. Affiches uit het formulier komen vanzelf mee.

Het adres in *Locatie* zorgt voor de knop *Navigeer*. Maak voor elke datum een aparte afspraak: van een herhaling komt enkel de eerste datum mee. Zet niets privé in deze agenda. Wil je dat inzendingen via het formulier hier vanzelf in komen, volg dan `formulier/LEESMIJ.md`.

Je kan ook `data/agenda-handmatig.json` aanpassen.

## Een nieuwsartikel plaatsen

Maak in `content/nieuws/` een bestand zoals `2027-01-15-titel.md`. Dat kan gewoon op github.com, ook op je telefoon.

```
---
titel: Titel van het artikel
datum: 2027-01-15
intro: Eén of twee zinnen voor de voorpagina en Facebook.
beeld: merk/beeld/foto.jpg
---
Tekst. Witregel tussen alinea's. **Vet**, [link](https://...), ## voor een tussentitel, - voor een lijst.
```

`beeld` mag je weglaten. Met de extra regel `concept: ja` blijft een artikel onzichtbaar op de site. In een openbare repository kan iedereen het bestand wel lezen.

## Een partner toevoegen

Het onderdeel *Partners* is verborgen zolang `data/partners.json` leeg is.

Zet een logo (liefst SVG) in `merk/partners/` en vul `data/partners.json` aan. Logo's staan in grijstinten en krijgen kleur als je erover beweegt. Kies een versie met doorzichtige achtergrond.

```
[{ "naam": "Naam", "logo": "merk/partners/naam.svg", "url": "https://..." }]
```

## Bezoekcijfers

Zet de *Website ID* van Umami in `data/statistiek.json`. Leeg betekent: er wordt niets geteld. Open `https://www.kleiduif.be/#niet-tellen` op je eigen toestellen, dan tel je jezelf niet mee.

## Huisstijl

De kleuren en lettertypes staan bovenaan in `css/site.css`. In `merk/` vind je het logo als SVG en PNG, een omslag voor Facebook, het deelbeeld en prompts voor sfeerbeelden.

## Uitlegpagina's

De teksten staan in `scripts/beginnen.mjs`, `scripts/buitenland.mjs`, `scripts/weideschieting.mjs` en `scripts/disciplines.mjs`. Lees ze elk jaar na en pas dan `NAGEKEKEN` aan.

## Schrijfwijze

`scripts/netjes.mjs` maakt de gegevens uit de Google-agenda netjes: hoofdletters, spaties, telefoonnummers, gemeentenamen en bekende disciplines. De agenda zelf blijft ongewijzigd.

## Wat gaat vanzelf

| Gegeven | Bron |
|---|---|
| Federatiewedstrijden | fbtc-bfk.be, staat uit tot de FBTC toestemming geeft (`fbtcToestemming` in `data/config.json`) |
| Eigen schietingen | Jouw Google Agenda |
| Wijzigingsdatum wetgeving | Justel en Vlaamse Codex |
| Weer per stand | Open-Meteo, drie keer per dag |
| Abonneerkalender `agenda.ics` | Samengesteld uit het bovenstaande |

Als een bron uitvalt of van opbouw verandert, blijft de vorige versie staan. Je ziet dan een waarschuwing bij *Actions*, net als wanneer een wet wijzigt of de website van een stand niet meer werkt.

## Wat je zelf nakijkt

- `data/standen.json`: openingsuren en sluitingen. Een tijdelijke sluiting zet je bij `tijdelijk`, met een einddatum. Ze verdwijnt daarna vanzelf. Pas ook de datum bij `gezien` aan.
- `data/standen-offline.json`: standen die voorlopig niet op de site staan. Verplaats een blok terug naar `standen.json` om de stand weer te tonen.
- `data/clubs.json`: de clublijst. Kijk ze twee keer per jaar na in de databank van Sport Vlaanderen (sporttak *Schieten - Kleischieten*). Enkel clubs die geen ander schieten aanbieden, los van hun federatie. Pas ook de datum bij `nagekeken` aan.

## Bron van de postcodes

`data/postcodes.json` is afgeleid van https://github.com/jief/zipcode-belgium, met coördinaten van OpenStreetMap. © OpenStreetMap-bijdragers, beschikbaar onder de [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).

Na een wijziging in `css/` of `js/`: voer `node scripts/versie.mjs` uit en upload ook `index.html`, `404.html` en `privacy.html`. Zo zien bezoekers meteen de nieuwe opmaak.
