// Tekst van de pagina over schieten in het buitenland. Pas NAGEKEKEN aan als je de bronnen opnieuw naleest.
export const NAGEKEKEN = '29 december 2026';
export const PAD = '/standen/schieten-in-het-buitenland.html';
// Kort bericht bij een stand buiten België
export const overDeGrens = land => land === 'BE' ? '' : `<p class="grens"><strong>${land === 'NL' ? 'Met je eigen geweer naar Nederland?' : 'Met je eigen geweer de grens over?'}</strong> Dan heb je een Europese vuurwapenpas nodig${land === 'NL' ? ', en je schiet er met staalhagel' : ''}. <a href="${PAD}">Lees wat je vooraf regelt</a></p>`;
export const BUITENLAND = `<p class="intro-art">Een stand net over de grens is vaak dichtbij, maar er gelden andere regels. Met je eigen geweer moet je vooraf papieren in orde brengen.</p>
<h2>In het kort</h2>
<ul><li>Je eigen geweer mee? Dan moet het op je <strong>Europese vuurwapenpas</strong> staan.</li><li>Vraag de stand om een <strong>schriftelijke uitnodiging</strong>.</li><li>In Nederland schiet je met <strong>staalhagel</strong>, niet met lood.</li><li>Geen eigen geweer? Vraag de stand of je onder begeleiding met een geweer van daar kan schieten.</li></ul>
<h2>1. Vraag een Europese vuurwapenpas aan</h2>
<p>De pas toont in andere EU-landen dat je je wapen in België wettig bezit. Je vraagt ze aan bij de wapendienst van de gouverneur van je provincie.</p>
<ul><li>De pas is gratis en hoogstens vijf jaar geldig.</li><li>Vraag ze op tijd aan, liefst minstens twee maanden vooraf.</li><li>Je voegt een kopie toe van je sportschutterslicentie of jachtverlof, en van de papieren van elk wapen.</li><li>Enkel de wapens die op de pas staan, mogen mee. Verandert er iets, dan laat je de pas aanpassen.</li></ul>
<p><strong>Vragen over je aanvraag?</strong> Neem contact op met de wapendienst van je eigen provincie. Die zegt welke documenten je nodig hebt en hoelang het duurt.</p>
<p>De pas vervangt je Belgische papieren niet. Neem dus ook je licentie of jachtverlof, de papieren van je wapen en je identiteitskaart mee.</p>
<h2>2. Vraag een uitnodiging</h2>
<p>Je moet kunnen tonen waarom je met een wapen reist. Voor sportschutters vraagt de Nederlandse regeling een schriftelijke uitnodiging of verklaring van een Nederlandse schietvereniging, met de periode waarin je er schiet. Ze geldt vanaf twee dagen voor tot twee dagen na die periode.</p>
<p>Sommige standen laten je zonder uitnodiging toe. Vraag er toch een, zodat je onderweg bij een controle in orde bent. Heb je enkel een jachtverlof en geen sportschutterslicentie, vraag dan vooraf aan de stand welke papieren je nodig hebt.</p>
<h2>3. Kies de juiste munitie</h2>
<ul><li>Loodhagel is in Nederland bij het kleiduifschieten verboden, op enkele uitzonderingen na. Reken op staalhagel.</li><li>Vraag je wapenhandelaar of je geweer en je chokes geschikt zijn voor staalhagel.</li><li>Je mag hoogstens 1.000 patronen meenemen naar Nederland.</li><li>Elke stand bepaalt zelf de maximale lading en korrelgrootte. Vraag het na voor je munitie koopt.</li></ul>
<h2>4. Vervoer alles veilig</h2>
<ul><li>Je geweer is ongeladen en zit in een afgesloten koffer of etui.</li><li>De munitie zit apart, ook in een afgesloten verpakking.</li><li>Alles ligt uit het zicht en buiten handbereik, in de afgesloten kofferruimte.</li><li>Rijd rechtstreeks en laat je wapen niet onbewaakt achter.</li></ul>
<h2>5. Volg de regels van de stand</h2>
<p>Lees het reglement voor je vertrekt. Meestal meld je je eerst aan met je papieren. Reken op verplichte gehoorbescherming, een schietbril en een pet. Draag je geweer altijd gebroken of in een gesloten koffer of hoes, en laad het pas op de schietplaats.</p>
<h2>Checklist voor je vertrekt</h2>
<ul><li>identiteitskaart</li><li>Europese vuurwapenpas, nog geldig en met het juiste wapen erop</li><li>sportschutterslicentie of jachtverlof, en de papieren van je wapen</li><li>uitnodiging van de stand of vereniging</li><li>toegelaten munitie</li><li>gehoorbescherming, schietbril en pet</li></ul>
<h2>Naar een ander land?</h2>
<p>De Europese vuurwapenpas geldt in de hele EU, en ook in Noorwegen, IJsland en Zwitserland. Elk land kan extra voorwaarden stellen, ook de landen waar je door rijdt. Vraag ze na bij de stand en bij de overheid van dat land.</p>
<h2>Lees het na bij de bron</h2>
<p>Dit is een praktische uitleg, geen juridisch advies. Regels kunnen wijzigen. Je wapendienst, de stand en de wettekst hebben het laatste woord. Je blijft zelf verantwoordelijk voor je papieren.</p>
<ul><li><a href="https://justitie.belgium.be/nl/themas_en_dossiers/veiligheid_en_criminaliteit/wapens/uitvoer_en_doorvoer/voorafgaande_vergunning">Reizen met een wapen binnen de EU, FOD Justitie</a></li><li><a href="https://justitie.belgium.be/sites/default/files/downloads/Wapenwetgeving-Omzendbrief%20versie%20BS.pdf">Omzendbrief over de wapenwet, FOD Justitie (hoofdstuk 14: de Europese vuurwapenpas)</a></li><li><a href="https://www.fdfa.eu/nl/civiele-vuurwapens">Geen vergunning nodig binnen de Benelux, Vlaamse overheid</a></li><li><a href="https://hvv.be/wetgeving/de-wapenwet/opslag-en-vervoer/">Wapens vervoeren, Hubertus Vereniging Vlaanderen</a></li><li><a href="https://wetten.overheid.nl/BWBR0008800/">Nederlandse Regeling wapens en munitie, artikel 41</a></li><li><a href="https://www.knsa.nl/de-knsa/accommodaties/schieten-met-loodhagel-op-kleiduiven/">Loodhagel in Nederland, KNSA</a></li></ul>
<p>Nagekeken op ${NAGEKEKEN}.</p>`;
