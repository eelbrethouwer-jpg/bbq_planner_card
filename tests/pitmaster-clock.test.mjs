// Synthetische fixtures. Geen verbinding met Home Assistant.
import test from 'node:test';
import assert from 'node:assert/strict';
import {reading} from '../agent/pitmaster/assess.mjs';
const now = Date.parse('2026-12-19T20:45:00Z');
const sample = offset => ({state: '62', last_reported: new Date(now + offset).toISOString()});
test('toekomstige meting wordt niet als actueel geaccepteerd', () => {
  assert.equal(reading(sample(1), now).core, null);
  assert.equal(reading(sample(59999), now).core, null);
});
test('grenzen voor geldige en verouderde metingen blijven behouden', () => {
  assert.equal(reading(sample(0), now).core, 62);
  assert.equal(reading(sample(-300000), now).core, 62);
  assert.equal(reading(sample(-300001), now).core, null);
});
