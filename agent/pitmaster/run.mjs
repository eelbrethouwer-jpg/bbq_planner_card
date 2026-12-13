import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createReader} from './ha.mjs';
import {PitmasterAgent, PROBES} from './agent.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const [command = 'once', configArg] = process.argv.slice(2);
const clock = t => t ? new Date(t).toLocaleTimeString('nl-NL', {hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam'}) : '–';
const line = d => `${d.name}: ${d.core ?? '–'} °C · klaar rond ${clock(d.readyAt)} · serveren ${clock(d.serveAt)} · ${d.advice || d.note || d.level}`;

try {
  if (!['once', 'start'].includes(command)) throw Error('Gebruik: node agent/pitmaster/run.mjs [once|start] [config.json]');
  const file = path.resolve(configArg || path.join(here, 'config.json'));
  const config = JSON.parse(fs.readFileSync(file, 'utf8'));
  const reader = createReader({url: config.haUrl, token: process.env.HA_TOKEN});
  const agent = new PitmasterAgent({reader, stateDir: path.resolve(path.dirname(file), config.stateDir || './output'),
    probes: config.probes || PROBES, toleranceMin: config.toleranceMin ?? 10});
  let last = '';
  const run = async () => {
    const status = await agent.tick();
    const text = status.dishes.length ? status.dishes.map(line).join('\n') : 'Geen lopende bereiding.';
    if (text !== last) console.log(text);
    last = text;
    return status;
  };
  if (command === 'once') await run();
  else {
    console.log('Pitmaster Agent gestart (alleen lezen).');
    /* Elke minuut tijdens een bereiding, anders elke vijf minuten; geen overlappende rondes. */
    const loop = async () => {
      let wait = 60000;
      try { if ((await run()).status === 'idle') wait = 300000; }
      catch (error) { console.error(error.message); }
      setTimeout(loop, wait);
    };
    await loop();
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
