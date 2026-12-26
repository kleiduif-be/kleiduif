// Deelknop: op gsm het gewone deelmenu, op computer een klein venster met WhatsApp, Facebook en kopiëren.
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-deel]'); if (!b) return;
  const schoon = b.dataset.deel, met = via => schoon + '?via=' + via; // zo tellen we bezoeken via een gedeelde link
  const gedeeld = manier => dispatchEvent(new CustomEvent('schieting-gedeeld', { detail: { schieting: titel.slice(0, 100), manier } }));
  const titel = b.dataset.titel, tekst = b.dataset.tekst || titel;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: titel, text: tekst, url: met('gsm') }); gedeeld('Deelmenu gsm'); return; } catch (f) { if (f.name === 'AbortError') return; }
  }
  document.getElementById('deelvenster')?.remove();
  const v = document.createElement('dialog'); v.id = 'deelvenster'; v.setAttribute('aria-labelledby', 'deelkop');
  v.innerHTML = '<h2 id="deelkop">Deel deze schieting</h2><p></p><div><a class="knop" target="_blank" rel="noopener">WhatsApp</a><a class="knop lijn" target="_blank" rel="noopener">Facebook</a><button class="knop lijn" type="button">Kopieer de link</button></div><button class="knop lijn klein" type="button">Sluiten</button>';
  v.querySelector('p').textContent = titel;
  const [wa, fb] = v.querySelectorAll('a'), [kopie, sluit] = v.querySelectorAll('button');
  wa.href = 'https://wa.me/?text=' + encodeURIComponent(tekst + '\n' + met('whatsapp'));
  fb.href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(met('facebook'));
  wa.addEventListener('click', () => gedeeld('WhatsApp')); fb.addEventListener('click', () => gedeeld('Facebook'));
  kopie.addEventListener('click', async () => { try { await navigator.clipboard.writeText(met('link')); kopie.textContent = 'Gekopieerd'; gedeeld('Link gekopieerd'); } catch { kopie.replaceWith(Object.assign(document.createElement('code'), { textContent: schoon })); } });
  sluit.addEventListener('click', () => v.close());
  v.addEventListener('click', x => { if (x.target === v) v.close(); });
  v.addEventListener('close', () => { v.remove(); b.focus(); });
  document.body.append(v); v.showModal();
});
