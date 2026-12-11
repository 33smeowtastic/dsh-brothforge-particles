import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_PARTICLE_WORD, graphemes, limitedText, normalizePreferences } from '../src/catalog.mjs';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const { outputFiles: [engine] } = await build({ entryPoints: [fileURLToPath(new URL('../src/particles-engine.ts', import.meta.url))], bundle: true, format: 'esm', write: false });
const { createParticleGlyphs, drawStream, MAX_WAKES, trailWindows, WAKE_SPACING } = await import(`data:text/javascript;base64,${Buffer.from(engine.contents).toString('base64')}`);
const ink = { primary: '#bff55c', secondary: '#ebbc63', neutral: '#101316' };
const defaultWords = { normal: DEFAULT_PARTICLE_WORD, primary: DEFAULT_PARTICLE_WORD, secondary: DEFAULT_PARTICLE_WORD };
function capture() {
  const calls = [];
  const ctx = {
    fillRect(...args) { calls.push(['rect', this.fillStyle, this.globalAlpha, ...args]); },
    fillText(...args) { calls.push(['text', this.fillStyle, this.globalAlpha, ...args]); },
  };
  return {ctx, calls};
}

// Decode the two public point-matrix glyphs from their pen strokes. The first
// stroke of 1 is two units wide, while the top edge of 0 is three units wide.
function drawnBits(calls) {
  const bits = [], carriers = [];
  for (let index = 0; index < calls.length;) {
    const [kind, color, alpha, x, y, width, unit] = calls[index];
    assert.equal(kind, 'rect');
    if (width === .68) { carriers.push(calls[index++]); continue; }
    const bit = Math.round(width / unit) === 2 ? '1' : '0';
    const length = bit === '1' ? 3 : 4;
    assert.ok(Math.abs(width / unit - (bit === '1' ? 2 : 3)) < 1e-8);
    const strokes = calls.slice(index, index + length);
    assert.equal(strokes.length, length);
    assert.ok(strokes.every(row => row[1] === color && row[2] === alpha));
    bits.push({ bit, color, x: x + 1.5 * unit, y, unit });
    index += length;
  }
  return { bits, carriers };
}

function render(size, words, time = 300) {
  const { ctx, calls } = capture();
  drawStream(ctx, ink, [{ x: 0, y: 0, strength: 1 }], 480, time, createParticleGlyphs(size, words));
  assert.equal(ctx.globalAlpha, 1);
  return calls;
}

function checkLoop(sequence, expected) {
  assert.ok(sequence.length >= expected.length * 2, 'at least two complete phrases must be visible');
  assert.ok(expected.repeat(Math.ceil(sequence.length / expected.length) + 1).includes(sequence),
    'cropped ends may begin midphrase, but every subsequent glyph must stay in sequence');
}

test('each lane repeats its complete configured phrase in order', () => {
  for (const time of [0, 1100]) {
    const { bits } = drawnBits(render(12, defaultWords, time));
    const center = bits.filter(glyph => Math.abs(glyph.x) < 5);
    checkLoop(center.map(glyph => glyph.bit).join(''), DEFAULT_PARTICLE_WORD.replaceAll(' ', ''));
  }
  const words = { normal: '秋潮松石', primary: '春雨蓝天', secondary: '夏梦红花' };
  const calls = render(12, words).filter(([kind]) => kind === 'text');
  for (const [role, phrase] of Object.entries({neutral: words.normal, primary: words.primary, secondary: words.secondary})) {
    const rows = calls.filter(row => row[1] === ink[role]);
    // Drawing proceeds down one column at a time. A lower y starts a new column;
    // reveal edges can clip its beginning or end, so check a complete inner lane.
    const lanes = [];
    for (const row of rows) {
      if (!lanes.length || row[5] < lanes.at(-1).at(-1)[5]) lanes.push([]);
      lanes.at(-1).push(row);
    }
    const longest = lanes.sort((a, b) => b.length - a.length)[0];
    assert.ok(longest, role);
    checkLoop(longest.map(row => row[3]).join(''), phrase);
  }
});

test('changing words preserves per-lane colors, emits whole Unicode graphemes and keeps empty groups silent', () => {
  const {ctx, calls} = capture();
  const words = {normal:'重👩🏽‍🚀', primary:'e\u0301', secondary:''};
  drawStream(ctx, ink, [{x:105, y:140, strength:1}], 114, 1245, createParticleGlyphs(18, words));
  const text = calls.filter(([kind]) => kind === 'text');
  assert.ok(text.some(([, color, , value]) => color === ink.neutral && value === '👩🏽‍🚀'));
  assert.ok(text.some(([, color, , value]) => color === ink.primary && value === 'e\u0301'));
  assert.ok(calls.every(([, color]) => color !== ink.secondary));
  assert.ok(calls.some(([kind]) => kind === 'rect'));
});

test('blank neutral input suppresses neutral glyphs and carrier lines', () => {
  const calls = render(12, {...defaultWords, normal:''});
  assert.ok(calls.length > 0);
  assert.ok(calls.every(([, color]) => color !== ink.neutral));
});

test('larger glyphs grow and space out while neutral carriers and theme-colored lanes remain visible', () => {
  function measure(size) {
    const { bits, carriers } = drawnBits(render(size, defaultWords));
    assert.deepEqual(new Set(bits.map(glyph => glyph.color)), new Set(Object.values(ink)));
    assert.ok(carriers.length > 0 && carriers.every(([, color, alpha, , , , height]) =>
      color === ink.neutral && alpha > 0 && alpha < 1 && height > 0));
    const center = bits.filter(glyph => Math.abs(glyph.x) < 5);
    assert.ok(center.length > 5);
    const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
    return {
      unit: center[0].unit,
      rowSpacing: median(center.slice(1).map((glyph, i) => glyph.y - center[i].y)),
      glyphCount: bits.length,
    };
  }
  const small = measure(12), large = measure(32);
  assert.ok(large.unit > small.unit * 2);
  assert.ok(large.rowSpacing > small.rowSpacing);
  assert.ok(large.glyphCount < small.glyphCount, 'larger glyphs need more space in both directions');
});

test('wake envelopes retain old attack, hold, release and live interpolation', () => {
  assert.equal(MAX_WAKES, 7);
  assert.equal(WAKE_SPACING, 26);
  const wake = {x:20, y:40, openedAt:100, releasedAt:164};
  const atHold = trailWindows([wake], null, null, 164 + 115);
  assert.equal(atHold.windows[0].strength, (1 - (1 - 64 / 110) ** 2));
  const atFade = trailWindows([wake], null, null, 164 + 115 + 195);
  assert.equal(atFade.windows[0].strength, (1 - (1 - 64 / 110) ** 2) * .5 ** 1.6);
  assert.deepEqual(trailWindows([wake], null, null, 164 + 115 + 390), {windows:[], surviving:[]});
  const live = {x:10, y:20, openedAt:500};
  const {windows:[point]} = trailWindows([], live, {x:110, y:70}, 555);
  assert.deepEqual(point, {x:52, y:41, strength:0.75});
});

test('new settings start with the authority defaults and keep intentionally blank streams', () => {
  const explicitDefault = '000 1011 0100 001 000';
  assert.deepEqual(normalizePreferences(), {
    size: 12, words: { primary: explicitDefault, secondary: explicitDefault, normal: explicitDefault },
  });
  const cluster = '👩🏽‍🚀';
  const prefs = normalizePreferences({ size: 99, words: { primary: '', secondary: cluster + '\n' + 'e\u0301' } });
  assert.equal(prefs.size, 44);
  assert.equal(prefs.words.primary, '');
  assert.deepEqual(graphemes(prefs.words.secondary), [cluster, ' ', 'e\u0301']);
  assert.equal(limitedText('界'.repeat(161)).count, 160);
  const limited = limitedText(cluster.repeat(160));
  assert.ok(limited.text.length <= 640);
  assert.ok(graphemes(limited.text).every(item => item === cluster));
});
