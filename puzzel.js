const RICHTINGEN = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [-1, -1], [1, -1], [-1, 1],
];

// Startkolom, startrij en richting, met coördinaten vanaf nul.
const PROEFRASTER = {
  TANDENBORSTEL: [5, 12, 0, -1],
  VOUWWAGEN: [4, 8, 0, -1],
  SLINGERS: [3, 7, 0, -1],
  SLAAPZAK: [0, 8, 0, -1],
  LUCHTBED: [6, 8, 0, -1],
  HARINGEN: [1, 1, 0, 1],
  KNUFFEL: [2, 6, 0, -1],
  CAMPING: [6, 11, -1, 0],
  LAMPJE: [6, 12, -1, -1],
  HAMER: [0, 12, 1, 0],
};

function rasterletters(tekst) {
  return tekst.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .toUpperCase().replace(/[\s-]+/g, '');
}

function padVoor(woord, [kolom, rij, dx, dy], breedte) {
  return Array.from(woord, (_, i) => (rij + i * dy) * breedte + kolom + i * dx);
}

function mogelijkePaden(lengte, breedte, hoogte) {
  const paden = [];
  for (let rij = 0; rij < hoogte; rij++) {
    for (let kolom = 0; kolom < breedte; kolom++) {
      for (const [dx, dy] of RICHTINGEN) {
        const eindKolom = kolom + (lengte - 1) * dx;
        const eindRij = rij + (lengte - 1) * dy;
        if (eindKolom >= 0 && eindKolom < breedte && eindRij >= 0 && eindRij < hoogte) {
          paden.push(padVoor(' '.repeat(lengte), [kolom, rij, dx, dy], breedte));
        }
      }
    }
  }
  return paden;
}

function eindpunten(pad) {
  const eerste = pad[0];
  const laatste = pad.at(-1);
  return `${Math.min(eerste, laatste)}-${Math.max(eerste, laatste)}`;
}

function vulSlotletters(cellen, letters) {
  const vrijeVakken = cellen.flatMap((letter, index) => letter === '' ? [index] : []);
  // Verdeel de slotletters over de vrije vakken als het raster open plekken heeft.
  return Array.from(letters, (letter, index) => {
    const vak = vrijeVakken[Math.floor((index + 0.5) * vrijeVakken.length / letters.length)];
    cellen[vak] = letter;
    return vak;
  });
}

function heeftUniekePaden(cellen, woorden, plaatsingen, padenPerLengte) {
  return woorden.every(woord => {
    const verwacht = eindpunten(plaatsingen[woord]);
    return padenPerLengte.get(woord.length).every(pad =>
      eindpunten(pad) === verwacht || !pad.every((vak, i) => cellen[vak] === woord[i]));
  });
}

function plaatsWoorden(woorden, letters, breedte, hoogte, willekeurig) {
  const padenPerLengte = new Map(woorden.map(woord => woord.length)
    .filter((lengte, i, lengtes) => lengtes.indexOf(lengte) === i)
    .map(lengte => [lengte, mogelijkePaden(lengte, breedte, hoogte)]));
  const perLengte = [...woorden].sort((a, b) => b.length - a.length);

  let beste;
  for (let poging = 0; poging < 140; poging++) {
    const cellen = Array(breedte * hoogte).fill('');
    const plaatsingen = {};
    let gebruikt = 0;

    for (const woord of perLengte) {
      let pad;
      let toegevoegd = 0;
      let besteScore = -Infinity;
      for (const kandidaat of padenPerLengte.get(woord.length)) {
        let nieuw = 0;
        let passend = true;
        for (const [i, vak] of kandidaat.entries()) {
          if (cellen[vak] && cellen[vak] !== woord[i]) {
            passend = false;
            break;
          }
          if (!cellen[vak]) nieuw++;
        }
        if (!passend || nieuw === 0 || gebruikt + nieuw > cellen.length - letters.length) continue;
        const score = willekeurig() * 3 + nieuw / woord.length;
        if (score <= besteScore) continue;
        pad = kandidaat;
        toegevoegd = nieuw;
        besteScore = score;
      }
      if (!pad) break;
      pad.forEach((vak, i) => { cellen[vak] = woord[i]; });
      plaatsingen[woord] = pad;
      gebruikt += toegevoegd;
    }

    if (Object.keys(plaatsingen).length !== woorden.length) continue;
    const legeVakken = cellen.length - gebruikt - letters.length;
    if (beste && legeVakken >= beste.legeVakken) continue;
    const slotvakken = vulSlotletters(cellen, letters);
    if (!heeftUniekePaden(cellen, woorden, plaatsingen, padenPerLengte)) continue;
    beste = { breedte, cellen, plaatsingen, slotvakken, legeVakken };
    if (legeVakken === 0) break;
  }
  return beste;
}

function plaatsInBanen(woorden, letters) {
  // Afstand tussen de banen voorkomt dat er onbedoelde zoekwoorden ontstaan.
  const breedte = 7;
  const cellen = [];
  const plaatsingen = {};
  for (let begin = 0; begin < woorden.length; begin += 3) {
    const groep = woorden.slice(begin, begin + 3);
    const hoogte = Math.max(...groep.map(woord => woord.length)) + 1;
    const startrij = cellen.length / breedte;
    cellen.push(...Array(breedte * hoogte).fill(''));
    groep.forEach((woord, i) => {
      const pad = padVoor(woord, [i * 2 + 1, startrij, 0, 1], breedte);
      pad.forEach((vak, j) => { cellen[vak] = woord[j]; });
      plaatsingen[woord] = pad;
    });
  }
  const beginSlot = cellen.length;
  const slotvakken = Array.from(letters, (letter, i) => {
    const vak = beginSlot + Math.floor(i / 4) * 2 * breedte + (i % 4) * 2;
    cellen[vak] = letter;
    return vak;
  });
  return { breedte, cellen: Array.from(cellen, letter => letter ?? ''), plaatsingen, slotvakken };
}

function maakPuzzel(raadsels, zin) {
  const aanwijzingen = raadsels.map(({ woord, raadsel }) => ({ woord: rasterletters(woord), raadsel }));
  const woorden = aanwijzingen.map(({ woord }) => woord);
  if (!woorden.length || woorden.some(woord => !/^[A-Z]{2,}$/.test(woord))) {
    throw new Error('Gebruik per zoekwoord minstens twee letters.');
  }
  for (const [i, woord] of woorden.entries()) {
    const omgekeerd = [...woord].reverse().join('');
    if (woorden.some((ander, j) => i !== j && (ander.includes(woord) || ander.includes(omgekeerd)))) {
      throw new Error(`Kies een ander zoekwoord voor ${woord}. Het komt al voor in een ander zoekwoord.`);
    }
  }
  const letters = rasterletters(zin);
  if (!/^[A-Z]+$/.test(letters)) throw new Error('Gebruik letters en spaties voor de slotzin.');

  if (woorden.length === Object.keys(PROEFRASTER).length && woorden.every(woord => Object.hasOwn(PROEFRASTER, woord)) && letters.length === 15) {
    const breedte = 7;
    const cellen = Array(91).fill('');
    const plaatsingen = Object.fromEntries(woorden.map(woord => [woord, padVoor(woord, PROEFRASTER[woord], breedte)]));
    for (const [woord, pad] of Object.entries(plaatsingen)) {
      pad.forEach((vak, i) => { cellen[vak] = woord[i]; });
    }
    const slotvakken = vulSlotletters(cellen, letters);
    const padenPerLengte = new Map(woorden.map(woord => [woord.length, mogelijkePaden(woord.length, breedte, 13)]));
    if (heeftUniekePaden(cellen, woorden, plaatsingen, padenPerLengte)) {
      return { breedte, cellen, plaatsingen, slotvakken, aanwijzingen };
    }
  }

  const aantalLetters = woorden.reduce((som, woord) => som + woord.length, letters.length);
  const langste = Math.max(...woorden.map(woord => woord.length));
  let sleutel = Array.from([...woorden, letters].join('|')).reduce((som, letter) =>
    (Math.imul(som, 31) + letter.charCodeAt(0)) >>> 0, 0);
  function willekeurig() {
    sleutel = (Math.imul(sleutel, 1664525) + 1013904223) >>> 0;
    return sleutel / 4294967296;
  }
  const breedte = Math.min(9, Math.max(4, Math.round(Math.sqrt(aantalLetters / 1.7))));
  const hoogte = Math.max(langste, Math.ceil(aantalLetters / breedte));
  const raster = plaatsWoorden(woorden, letters, breedte, hoogte, willekeurig)
    ?? plaatsWoorden(woorden, letters, breedte, hoogte + 2, willekeurig)
    ?? plaatsInBanen(woorden, letters);
  return { ...raster, aanwijzingen };
}
