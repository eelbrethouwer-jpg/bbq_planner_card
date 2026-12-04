/* Controleert de afhankelijkheden van het pakket zonder iets te installeren of te downloaden: jsdom (voor de jsdom-tests) en playwright + Chromium (voor de browsertests). */
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import path from 'node:path';
const req = createRequire(path.join(process.cwd(), 'package.json'));
let fout = 0;
const probeer = (naam, paden) => { for (const p of paden) { try { req.resolve(p); console.log(`OK ${naam}: ${p}`); return true; } catch { /* volgende */ } } console.error(`ONTBREEKT ${naam}`); fout++; return false; };
probeer('jsdom', ['jsdom']);
if (probeer('playwright', ['playwright', 'playwright-core'])) {
  try { const pw = req('playwright'); const exe = pw.chromium.executablePath(); if (existsSync(exe)) console.log('OK chromium: ' + exe); else { console.error('ONTBREEKT chromium-uitvoerbaar bestand: ' + exe); fout++; } } catch (e) { console.error('chromium niet te bepalen: ' + e.message); fout++; }
}
console.log(fout ? `${fout} afhankelijkheid/afhankelijkheden ontbreken` : '1 geslaagd, 0 mislukt — afhankelijkheden aanwezig');
process.exit(fout ? 1 : 0);
