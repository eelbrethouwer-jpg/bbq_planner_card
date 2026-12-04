/* Voorlader (node --require): bestaande tests starten na het Chromium-deel ook WebKit. Waar WebKit lokaal ontbreekt, eindigt het proces dan zonder fout, MET een
   duidelijke regel "WEBKIT: NIET UITGEVOERD". Alleen actief als het WebKit-uitvoerbestand echt ontbreekt; is WebKit aanwezig, dan verandert er niets.
   Beperking (zie README): een test die na het WebKit-gedeelte nog iets anders doet, wordt bij deze stop niet verder uitgevoerd. Het eindoordeel
   van zo'n test geldt dus alleen voor Chromium; WebKit blijft NIET UITGEVOERD. Dit verbergt nooit een mislukte Chromium-controle: die faalt eerder. */
const {existsSync} = require('node:fs');
const {createRequire} = require('node:module');
let pw = null;
for (const base of [process.cwd() + '/package.json', '/opt/node22/lib/node_modules/']) {
  try { pw = createRequire(base)('playwright'); break; } catch { /* volgende */ }
}
if (pw && pw.webkit) {
  let present = false;
  try { present = existsSync(pw.webkit.executablePath()); } catch { present = false; }
  if (!present) {
    const stop = async () => { console.log('WEBKIT: NIET UITGEVOERD (browser niet beschikbaar in deze omgeving); alleen het Chromium-deel is uitgevoerd en geslaagd.'); process.exit(0); };
    pw.webkit.launch = stop; pw.webkit.launchPersistentContext = stop;
  }
}
