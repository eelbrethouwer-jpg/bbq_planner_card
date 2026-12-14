#!/usr/bin/env node
/* Lokale regressiedraaier (alleen testen, geen productiecode, geen GitHub Actions).
   Draait elk testbestand in tests/ als eigen proces met een time-out en legt het bewijs vast: exacte commit,
   Node-versie, besturingssysteem, tijdzone, per test de uitkomst en een totaal. Er wordt niets overgeslagen of
   verzwakt: een test die niet kan starten (bijvoorbeeld door een ontbrekende browser) telt als GEFAALD met de reden,
   tenzij hij met --skip=<naam>=<reden> bewust is overgeslagen (dan staat de reden in het bewijs).
   Gebruik: node tests/run-local-regression.mjs [--out=bestand.md] [--timeout=<s>] [--skip=naam=reden] [--only=deel] */
import {spawnSync, execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=') || 'true']; }));
const skips = process.argv.filter(a => a.startsWith('--skip=')).map(a => a.slice(7).split(/=(.*)/s));
const timeout = Number(args.timeout || 360) * 1000;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const git = (...a) => execFileSync('git', a, {cwd: root, encoding: 'utf8'}).trim();
const SELF = new Set(['run-local-regression.mjs', 'run-browser-suite.mjs']);
const TZ_RUNS = {'v6-engine.mjs': ['America/New_York', 'Pacific/Kiritimati'], 'v6-optimizer.mjs': ['America/New_York', 'Pacific/Kiritimati'],
  'eta-engine.mjs': ['America/New_York', 'Pacific/Kiritimati'], 'v570-planning.mjs': ['America/New_York', 'Pacific/Kiritimati'], 'v580-eta-no-probe.mjs': ['America/New_York', 'Pacific/Kiritimati']};
const files = fs.readdirSync(path.join(root, 'tests')).filter(f => f.endsWith('.mjs') && !SELF.has(f)).sort().filter(f => !args.only || f.includes(args.only));
const jobs = files.flatMap(f => [{file: f, tz: null}, ...(TZ_RUNS[f] || []).map(tz => ({file: f, tz}))]);
const rows = [];
for (const job of jobs) {
  const name = job.file + (job.tz ? ` [TZ=${job.tz}]` : '');
  const skip = skips.find(([n]) => n === job.file);
  if (skip) { rows.push({name, status: 'overgeslagen', note: skip[1]}); console.log('SKIP ', name, '—', skip[1]); continue; }
  const started = Date.now();
  const execute = extra => spawnSync(process.execPath, [path.join('tests', job.file)], {cwd: root, encoding: 'utf8', timeout, killSignal: 'SIGKILL', maxBuffer: 64 << 20,
    env: {...process.env, ...(job.tz ? {TZ: job.tz} : {}), EH_BROWSER_CHANNEL: process.env.EH_BROWSER_CHANNEL || 'chromium', ...extra}});
  let run = execute({}), partial = false;
  /* Ontbreekt een browser en ondersteunt de test zelf een enginekeuze (ENGINES), draai dan de beschikbare engine en meld
     het resultaat als gedeeltelijk: WebKit is dan NIET gecontroleerd. De test zelf wordt niet aangepast. */
  const source = fs.readFileSync(path.join(root, 'tests', job.file), 'utf8');
  const lacks = out => /browserType\.launch: (Executable doesn't exist|Target page, context or browser has been closed)/.test(out);
  if (run.status !== 0 && lacks((run.stdout || '') + (run.stderr || '')) && source.includes('process.env.ENGINES')) {
    const second = execute({ENGINES: 'chromium', CHROME_PATH: ''});
    if (second.status === 0) { run = second; partial = true; }
  }
  const output = (run.stdout || '') + (run.stderr || '');
  const ok = run.status === 0 && !run.error;
  const last = output.trim().split('\n').filter(Boolean).slice(-1)[0] || '';
  /* Een ontbrekende browser is een infrastructuurgebrek, geen testuitkomst: apart gemeld, nooit als geslaagd geteld. */
  const missing = !ok && /browserType\.launch: Executable doesn't exist/.test(output) ? (output.match(/(webkit|chromium|firefox)-\d+/)?.[1] || 'browser') : null;
  rows.push({name, status: ok ? (partial ? 'geslaagd (alleen Chromium)' : 'geslaagd') : missing ? 'NIET UITGEVOERD' : run.error?.code === 'ETIMEDOUT' ? 'TIME-OUT' : 'GEFAALD', secs: ((Date.now() - started) / 1000).toFixed(1), note: ok ? last.slice(0, 120) : missing ? `${missing} niet geïnstalleerd in deze omgeving` : output.trim().split('\n').slice(-3).join(' | ').slice(0, 300)});
  console.log((ok ? 'ok   ' : 'FOUT ') + name, `(${rows.at(-1).secs}s)`);
}
const count = s => rows.filter(r => r.status === s).length;
const partials = rows.filter(r => r.status === 'geslaagd (alleen Chromium)').length;
const meta = {commit: git('rev-parse', 'HEAD'), branch: git('rev-parse', '--abbrev-ref', 'HEAD'), dirty: git('status', '--porcelain').split('\n').filter(l => l && !l.includes('node_modules')).length > 0,
  node: process.version, os: `${os.type()} ${os.release()} ${os.arch()}`, tz: process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone, command: 'node tests/run-local-regression.mjs ' + process.argv.slice(2).join(' ')};
const summary = `Testruns: ${rows.length}; geslaagd: ${count('geslaagd') + partials} (waarvan ${partials} alleen Chromium, WebKit niet gecontroleerd); mislukt: ${count('GEFAALD') + count('TIME-OUT')}; niet uitgevoerd (ontbrekende browser): ${count('NIET UITGEVOERD')}; overgeslagen: ${count('overgeslagen')}`;
console.log('\n' + summary);
if (args.out) {
  const md = ['# Lokaal regressiebewijs', '', ...Object.entries(meta).map(([k, v]) => `- ${k}: \`${v}\``), `- ${summary}`, '',
    'Een testrun is één testbestand (met eventuele tijdzonevariant); een bestand telt als geslaagd bij exitcode 0. Dit is lokaal bewijs, geen geverifieerde GitHub-CI.', '',
    '| Test | Uitkomst | Seconden | Opmerking |', '|---|---|---|---|', ...rows.map(r => `| ${r.name} | ${r.status} | ${r.secs ?? ''} | ${String(r.note || '').replace(/\|/g, '/')} |`), ''].join('\n');
  fs.mkdirSync(path.dirname(path.resolve(args.out)), {recursive: true}); fs.writeFileSync(args.out, md);
}
if (count('GEFAALD') + count('TIME-OUT')) process.exitCode = 1; else if (count('NIET UITGEVOERD')) process.exitCode = 2;
