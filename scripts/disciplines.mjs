// Tekst van de pagina over de disciplines. Pas NAGEKEKEN aan als je de reglementen opnieuw naleest.
export const NAGEKEKEN = '30 december 2026';
export const PAD = '/schietingen/disciplines.html';
const rij = (a, b, c, d) => `<li><b>${a}</b><span>${b}, ${c}, ${d}</span></li>`;
export const DISCIPLINES = `<p class="intro-art">Kleiduifschieten, ook kleiduivenschieten genoemd, bestaat in verschillende vormen. Ze verschillen in waar je staat, waar de kleiduiven vandaan komen en of je hun baan vooraf kent.</p>
<h2>In het kort</h2>
<ul class="stapel">${rij('Trap', '5 posten', '25 kleiduiven', 'ze vliegen van je weg')}${rij('Skeet', '8 posten', '25 kleiduiven', 'uit twee torens')}${rij('Dubbeltrap', '5 posten', 'altijd per twee', 'ze vliegen van je weg')}${rij('Jachtparcours', 'je stapt van post naar post', '25 kleiduiven', 'alle richtingen')}${rij('Compak Sporting', '5 posten naast elkaar', '25 kleiduiven', 'alle richtingen')}${rij('DTL', '5 posten', '25 kleiduiven', 'ze vliegen van je weg')}</ul>
<h2>Trap</h2>
<p>De kleiduiven vertrekken uit een bunker, 15 meter voor de schutters, en vliegen van je weg. Je weet niet vooraf in welke richting. Je schiet vanop vijf posten naast elkaar en schuift telkens een post op. Je mag twee keer schieten op elke kleiduif. Trap is een olympische discipline. Je komt ook <strong>universele trap</strong> tegen: die werkt gelijkaardig, met vijf werpmachines in de bunker in plaats van vijftien.</p>
<h2>Skeet</h2>
<p>Links staat een hoge toren, rechts een lage. De kleiduiven volgen altijd dezelfde baan, maar jij verandert van plaats: je schiet vanop acht posten, die samen een halve cirkel vormen. Soms komt er één kleiduif, soms komen er twee tegelijk. Je hebt één schot per kleiduif. Ook skeet is olympisch.</p>
<h2>Dubbeltrap</h2>
<p>Dit lijkt op trap, maar er vertrekken telkens twee kleiduiven tegelijk. Je hebt één schot voor elke kleiduif. Dubbeltrap stond tot en met 2016 op de Olympische Spelen.</p>
<h2>Jachtparcours</h2>
<p>Je stapt in een groep van hoogstens zes schutters van post naar post door het terrein. De kleiduiven bootsen wild na: ze komen van links, rechts, voor of achter je, en rollen soms als een konijn over de grond. Je brengt je geweer pas aan de schouder als je de kleiduif ziet. Op een enkele kleiduif mag je twee keer schieten. Je komt ook de namen <strong>sporting</strong> en <strong>JPC</strong> tegen, van het Franse <em>parcours de chasse</em>.</p>
<h2>Compak Sporting</h2>
<p>Compak brengt het jachtparcours samen op een klein terrein. Je schiet vanuit vijf hokjes naast elkaar, met vijf kleiduiven per post. Zes werpmachines gooien ze in verschillende richtingen, alleen of per twee. Op een enkele kleiduif mag je twee keer schieten, bij een dubbel één keer per kleiduif. Anders dan bij het jachtparcours mag je geweer al aan je schouder zitten als je de kleiduif vraagt.</p>
<h2>DTL</h2>
<p>DTL staat voor <em>down the line</em>, een Britse vorm van trap. Eén werpmachine gooit de kleiduiven van je weg, met minder grote hoeken dan bij olympische trap. Een treffer met je eerste schot levert drie punten op, met je tweede schot twee.</p>
<h2>Welke discipline kies je als beginner?</h2>
<p>Begin op een oefenstand of met eenvoudige kleiduiven die van je weg vliegen. Een begeleider kiest een rustige baan en helpt je met je houding. Daarna probeer je best verschillende disciplines, want elke stand en club biedt iets anders aan. Lees eerst <a href="/clubs/beginnen-met-kleiduifschieten.html">hoe je begint met kleiduifschieten</a>.</p>
<h2>Welke discipline schiet je op een weideschieting?</h2>
<p>Vaak zijn er een oefenstand, een trapstand en een jachtstand. <a href="/schietingen/wat-is-een-weideschieting.html">Lees hoe een weideschieting verloopt</a>.</p>
<p class="acties"><a class="knop" href="/standen/">Bekijk de standen</a><a class="knop lijn" href="/schietingen/">Schietingen</a></p>
<h2>De officiële reglementen</h2>
<p>We beschrijven hier de grote lijnen. Voor een wedstrijd telt het reglement van de organisator of de federatie.</p>
<ul><li><a href="https://www.issf-sports.org">ISSF, voor trap en skeet</a></li><li><a href="https://www.fitasc.com/en/sports-disciplines/sports-regulations">FITASC, voor jachtparcours, compak en universele trap (Engels en Frans)</a></li><li><a href="https://www.sportschieten.be/kleischieten">Reglementen in het Nederlands, bij VSK</a></li><li>Reglementen bij FBTC-BFK: <a href="https://fbtc-bfk.be/nl/trap/reglementen">trap</a>, <a href="https://fbtc-bfk.be/nl/skeet/reglementen">skeet</a>, <a href="https://fbtc-bfk.be/nl/jpc-compak/reglementen">jachtparcours en compak</a></li></ul>
<p>Nagekeken op ${NAGEKEKEN}.</p>`;
