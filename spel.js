function startSpel(puzzel) {
  const { breedte, cellen, plaatsingen, slotvakken, aanwijzingen } = puzzel;
  const bord = document.querySelector('#raster');
  const strepen = bord.querySelector('.woordstrepen');
  const status = document.querySelector('#status');
  const teller = document.querySelector('#teller');
  const slot = document.querySelector('#slot');
  const slotzin = document.querySelector('#slotzin');
  const huidigeTekst = document.querySelector('#huidig-raadsel');
  const lijst = document.querySelector('#raadselknoppen');
  const woordenPerPad = new Map(Object.entries(plaatsingen).map(([woord, pad]) => [eindpunten(pad), woord]));
  const gevonden = new Set();
  const zin = SLOTZIN.trim().toUpperCase().replace(/[\s-]+/g, ' ');
  const zoekInstructie = 'Veeg over de letters van een zoekwoord.';
  let beginvak = null;
  let selectie = [];
  let veeg = null;
  let onderdrukKlik = false;
  let actiefRaadsel = 0;
  let gelezen = 0;
  let focusvak = null;

  const knoppenRaadsels = aanwijzingen.map(({ raadsel }, index) => {
    const item = document.createElement('li');
    const knop = document.createElement('button');
    const nummer = document.createElement('span');
    const tekst = document.createElement('span');
    knop.type = 'button';
    knop.className = 'raadselknop';
    knop.setAttribute('aria-label', `Raadsel ${index + 1}. ${raadsel}`);
    nummer.className = 'raadselnummer';
    nummer.textContent = index + 1;
    nummer.setAttribute('aria-hidden', 'true');
    tekst.className = 'raadseltekst';
    tekst.textContent = raadsel;
    knop.append(nummer, tekst);
    knop.addEventListener('click', () => {
      actiefRaadsel = index;
      toonRaadsels();
    });
    item.append(knop);
    lijst.append(item);
    return knop;
  });

  function toonRaadsels() {
    knoppenRaadsels.forEach((knop, index) => {
      const { woord, raadsel } = aanwijzingen[index];
      const klaar = gevonden.has(woord);
      knop.classList.toggle('gevonden-raadsel', klaar);
      knop.setAttribute('aria-pressed', String(index === actiefRaadsel));
      knop.setAttribute('aria-label', `Raadsel ${index + 1}${klaar ? ', gevonden' : ''}. ${raadsel}`);
    });
    const aanwijzing = aanwijzingen[actiefRaadsel];
    huidigeTekst.textContent = aanwijzing?.raadsel ?? 'Alle raadsels zijn opgelost.';
    huidigeTekst.classList.toggle('gevonden-raadsel', gevonden.has(aanwijzing?.woord));
    teller.textContent = `${gevonden.size} van ${aanwijzingen.length} gevonden`;
  }

  function verplaatsFocus(index, richt = false) {
    if (focusvak !== null) knoppenLetters[focusvak].tabIndex = -1;
    focusvak = index;
    knoppenLetters[index].tabIndex = 0;
    if (richt) knoppenLetters[index].focus();
  }

  function toonSelectie(pad) {
    selectie.forEach(vak => knoppenLetters[vak].classList.remove('gekozen'));
    pad.forEach(vak => knoppenLetters[vak].classList.add('gekozen'));
    selectie = pad;
  }

  function tekenWoordstrepen() {
    const raster = strepen.getBoundingClientRect();
    const lijnen = [];
    for (const woord of gevonden) {
      const pad = plaatsingen[woord];
      const begin = knoppenLetters[pad[0]].getBoundingClientRect();
      const eind = knoppenLetters[pad.at(-1)].getBoundingClientRect();
      const x = begin.left + begin.width / 2 - raster.left;
      const y = begin.top + begin.height / 2 - raster.top;
      const dx = eind.left + eind.width / 2 - raster.left - x;
      const dy = eind.top + eind.height / 2 - raster.top - y;
      const lengte = Math.hypot(dx, dy);
      if (lengte === 0) continue;

      // Laat de lijn bij beide eindletters net voorbij het midden komen.
      const uitloop = 9 / lengte;
      const lijn = document.createElementNS(strepen.namespaceURI, 'line');
      lijn.setAttribute('x1', x - dx * uitloop);
      lijn.setAttribute('y1', y - dy * uitloop);
      lijn.setAttribute('x2', x + dx * (1 + uitloop));
      lijn.setAttribute('y2', y + dy * (1 + uitloop));
      lijnen.push(lijn);
    }
    strepen.replaceChildren(...lijnen);
  }

  function kiesLetter(index) {
    if (gelezen === slotvakken.length) return;

    if (gevonden.size === aanwijzingen.length) {
      if (index !== slotvakken[gelezen]) return;
      knoppenLetters[index].classList.add('gelezen');
      gelezen++;
      let aantal = 0;
      const tekst = Array.from(zin, letter => {
        if (letter === ' ') return letter;
        return ++aantal <= gelezen ? letter : '·';
      }).join('');
      slotzin.textContent = tekst;
      if (gelezen === slotvakken.length) {
        status.textContent = `De geheime zin is gevonden. ${zin}.`;
        slot.classList.add('opgelost');
      } else {
        status.textContent = `${gelezen} van ${slotvakken.length} losse letters aangetikt.`;
      }
      return;
    }

    if (beginvak === null) {
      beginvak = index;
      toonSelectie([index]);
      status.textContent = 'Tik nu op de andere eindletter van het woord.';
      return;
    }

    const eerste = beginvak;
    beginvak = null;
    toonSelectie([]);
    if (eerste === index) {
      status.textContent = zoekInstructie;
      return;
    }
    probeerWoord(eerste, index);
  }

  function probeerWoord(eerste, index) {
    const woord = woordenPerPad.get(eindpunten([eerste, index]));
    if (gevonden.has(woord)) {
      status.textContent = 'Dit woord heb je al gevonden.';
      return;
    }
    if (!woord) {
      status.textContent = 'Probeer opnieuw. Veeg over een zoekwoord.';
      return;
    }

    gevonden.add(woord);
    tekenWoordstrepen();
    if (actiefRaadsel === aanwijzingen.findIndex(aanwijzing => aanwijzing.woord === woord)) {
      actiefRaadsel = aanwijzingen.findIndex(aanwijzing => !gevonden.has(aanwijzing.woord));
    }
    if (gevonden.size === aanwijzingen.length) {
      actiefRaadsel = -1;
      bord.classList.remove('zoeken');
      slot.hidden = false;
      slotzin.textContent = zin.replace(/\S/g, '·');
      status.textContent = 'Tik de overgebleven letters één voor één aan, van links naar rechts en rij voor rij.';
    } else {
      status.textContent = 'Goed gevonden. Zoek het volgende woord.';
    }
    toonRaadsels();
  }

  function rastervakVan(element) {
    const knop = element?.closest('.letter');
    return knop ? knoppenLetters.indexOf(knop) : -1;
  }

  function padTussen(eerste, laatste) {
    const dx = laatste % breedte - eerste % breedte;
    const dy = Math.floor(laatste / breedte) - Math.floor(eerste / breedte);
    if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return [eerste];

    const stap = Math.sign(dy) * breedte + Math.sign(dx);
    const lengte = Math.max(Math.abs(dx), Math.abs(dy)) + 1;
    const pad = Array.from({ length: lengte }, (_, i) => eerste + i * stap);
    return pad.every(vak => knoppenLetters[vak]) ? pad : [eerste];
  }

  function werkVeegBij(event, vak) {
    if (!veeg.gesleept) {
      const verplaatst = Math.hypot(event.clientX - veeg.x, event.clientY - veeg.y);
      if ((vak < 0 || vak === veeg.begin) && verplaatst < 8) return;
      veeg.gesleept = true;
      beginvak = null;
      status.textContent = 'Laat los op de laatste letter.';
    }
    if (vak >= 0) veeg.eind = vak;
    toonSelectie(padTussen(veeg.begin, veeg.eind));
  }

  bord.style.setProperty('--kolommen', breedte);
  const knoppenLetters = cellen.map((letter, index) => {
    if (!letter) {
      const leeg = document.createElement('span');
      leeg.setAttribute('aria-hidden', 'true');
      bord.append(leeg);
      return null;
    }
    const knop = document.createElement('button');
    const tekst = document.createElement('span');
    knop.type = 'button';
    knop.className = 'letter';
    knop.tabIndex = -1;
    tekst.className = 'lettertekst';
    tekst.textContent = letter;
    knop.append(tekst);
    knop.setAttribute('aria-label', `${letter}, rij ${Math.floor(index / breedte) + 1}, kolom ${index % breedte + 1}`);
    knop.addEventListener('focus', () => verplaatsFocus(index));
    knop.addEventListener('click', event => {
      // Een pointerselectie is al verwerkt bij pointerup. Toetsen blijven via click werken.
      if (!onderdrukKlik || event.detail === 0) kiesLetter(index);
    });
    bord.append(knop);
    return knop;
  });

  bord.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || veeg) return;
    onderdrukKlik = false;
    if (gevonden.size === aanwijzingen.length) return;
    const vak = rastervakVan(event.target);
    if (vak < 0) return;

    veeg = { id: event.pointerId, begin: vak, eind: vak, x: event.clientX, y: event.clientY, gesleept: false };
    bord.setPointerCapture(event.pointerId);
  });

  bord.addEventListener('pointermove', event => {
    if (event.pointerId !== veeg?.id) return;
    werkVeegBij(event, rastervakVan(document.elementFromPoint(event.clientX, event.clientY)));
  });

  bord.addEventListener('pointerup', event => {
    if (event.pointerId !== veeg?.id) return;
    const vak = rastervakVan(document.elementFromPoint(event.clientX, event.clientY));
    werkVeegBij(event, vak);
    const { begin, eind, gesleept } = veeg;
    veeg = null;
    onderdrukKlik = true;

    if (!gesleept) {
      if (vak === begin) kiesLetter(begin);
      return;
    }

    const { left, right, top, bottom } = bord.getBoundingClientRect();
    const binnen = event.clientX >= left && event.clientX <= right && event.clientY >= top && event.clientY <= bottom;
    toonSelectie([]);
    if (binnen && begin !== eind) probeerWoord(begin, eind);
    else status.textContent = zoekInstructie;
  });

  function annuleerVeeg(event) {
    if (event.pointerId !== veeg?.id) return;
    if (veeg.gesleept) {
      toonSelectie([]);
      status.textContent = zoekInstructie;
    }
    veeg = null;
    onderdrukKlik = true;
  }

  bord.addEventListener('pointercancel', annuleerVeeg);
  bord.addEventListener('lostpointercapture', annuleerVeeg);

  const pijlen = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  bord.addEventListener('keydown', event => {
    if (!Object.hasOwn(pijlen, event.key) || focusvak === null) return;
    event.preventDefault();
    const [dx, dy] = pijlen[event.key];
    let kolom = focusvak % breedte + dx;
    let rij = Math.floor(focusvak / breedte) + dy;
    while (kolom >= 0 && kolom < breedte && rij >= 0 && rij * breedte + kolom < knoppenLetters.length) {
      const vak = rij * breedte + kolom;
      if (knoppenLetters[vak]) {
        verplaatsFocus(vak, true);
        return;
      }
      kolom += dx;
      rij += dy;
    }
  });
  verplaatsFocus(knoppenLetters.findIndex(Boolean));
  bord.classList.add('zoeken');
  new ResizeObserver(tekenWoordstrepen).observe(bord);
  status.textContent = zoekInstructie;
  toonRaadsels();
  document.querySelector('#speelveld').hidden = false;
}

try {
  startSpel(maakPuzzel(RAADSELS, SLOTZIN));
} catch (error) {
  const fout = document.querySelector('#fout');
  fout.textContent = `De woordzoeker kan niet worden geladen. ${error.message}`;
  fout.hidden = false;
}
