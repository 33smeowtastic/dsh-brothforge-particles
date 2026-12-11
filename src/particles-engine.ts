// Self-looping non-overlapping character field engine for Brothforge Workshop.
import { DEFAULT_PARTICLE_SIZE as CATALOG_DEFAULT_SIZE, DEFAULT_PARTICLE_WORD, graphemes } from './catalog.mjs';

export type Point = { x: number; y: number };
export type Ink = { neutral: string; primary: string; secondary: string };
export type Reveal = Point & { openedAt: number };
export type Wake = Reveal & { releasedAt: number };
export type FieldReveal = Point & { strength: number };
export type Bounds = { left: number; top: number; right: number; bottom: number };
export type Words = { primary: string; secondary: string; normal: string };

type StreamEntry = {
  glyph: string;
  isBit: boolean;
  bit: 0 | 1;
  offsetUnits: number;
};

type CompiledStream = {
  entries: readonly StreamEntry[];
  totalUnits: number;
  hasTextGlyphs: boolean;
};

export const WAKE_SPACING = 26;
export const MAX_WAKES = 7;
const ATTACK = 110;
export const HOLD = 115;
export const RELEASE = 390;
export const DEFAULT_PARTICLE_SIZE = CATALOG_DEFAULT_SIZE;
const FONT_STACK = '"Cascadia Mono", "DM Mono", "Segoe UI", "Noto Sans", "Noto Sans CJK SC", "Microsoft YaHei UI", "PingFang SC", "Hiragino Sans", sans-serif';

export const clamp = (value: number) => Math.max(0, Math.min(1, value));

function compileStream(word: string | undefined): CompiledStream | null {
  const raw = word === undefined ? DEFAULT_PARTICLE_WORD : word;
  const chars = graphemes(raw.replace(/[\r\n\t]/g, ' '));
  if (!chars.length || chars.every(ch => !ch.trim())) return null;

  const entries: StreamEntry[] = [];
  let cursor = 0;
  let hasTextGlyphs = false;

  for (const ch of chars) {
    if (!ch.trim()) {
      // Natural rhythm gap for spaces inside the string
      cursor += 0.78;
      continue;
    }
    const isBit = ch === '0' || ch === '1';
    if (!isBit) hasTextGlyphs = true;
    // Place glyph centered at cursor + 0.5, then advance full cell + breathing gap
    entries.push({
      glyph: ch,
      isBit,
      bit: ch === '1' ? 1 : 0,
      offsetUnits: cursor + 0.5,
    });
    cursor += isBit ? 1.15 : 1.32;
  }

  if (!entries.length) return null;
  // Add a clean end-of-phrase tail pause so the entire string finishes before looping
  const tailPause = hasTextGlyphs ? 2.1 : 1.85;
  return {
    entries,
    totalUnits: Math.max(entries.length * 1.15 + tailPause, cursor + tailPause),
    hasTextGlyphs,
  };
}

function sample(lane: number, salt: number) {
  const seed = Math.imul(lane + 17, 374761393) ^ Math.imul(salt + 59, 668265263);
  return ((Math.imul(seed ^ seed >>> 13, 1274126177) >>> 0) % 1024) / 1024;
}

function drawBit(context: CanvasRenderingContext2D, bit: 0 | 1, x: number, y: number, unit: number) {
  if (bit) {
    context.fillRect(x + unit, y + unit, unit * 2, unit);
    context.fillRect(x + unit * 2, y, unit, unit * 6);
    context.fillRect(x + unit, y + unit * 5, unit * 3, unit);
  } else {
    context.fillRect(x + unit, y, unit * 3, unit);
    context.fillRect(x, y + unit, unit, unit * 4);
    context.fillRect(x + unit * 4, y + unit, unit, unit * 4);
    context.fillRect(x + unit, y + unit * 5, unit * 3, unit);
  }
}

export function intensity(reveal: Reveal, time: number) {
  return 1 - (1 - clamp((time - reveal.openedAt) / ATTACK)) ** 2;
}

export function trailWindows(wakes: Wake[], live: Reveal | null, target: Point | null, time: number) {
  const windows: FieldReveal[] = [];
  const surviving = wakes.filter(wake => time - wake.releasedAt < HOLD + RELEASE);
  for (const wake of surviving) {
    const fade = clamp(1 - (time - wake.releasedAt - HOLD) / RELEASE) ** 1.6;
    windows.push({ ...wake, strength: intensity(wake, wake.releasedAt) * fade });
  }
  if (live && target) {
    live.x += (target.x - live.x) * .42;
    live.y += (target.y - live.y) * .42;
    windows.push({ x: live.x, y: live.y, strength: intensity(live, time) });
  }
  return { windows, surviving };
}

export function createParticleGlyphs(size: number, words: Words) {
  const clampedSize = Number.isFinite(size) ? Math.min(44, Math.max(8, size)) : DEFAULT_PARTICLE_SIZE;
  const scale = clampedSize / DEFAULT_PARTICLE_SIZE;
  const palettes = {
    neutral: compileStream(words.normal),
    primary: compileStream(words.primary),
    secondary: compileStream(words.secondary),
  };
  const anyText = Boolean(palettes.neutral?.hasTextGlyphs || palettes.primary?.hasTextGlyphs || palettes.secondary?.hasTextGlyphs);
  return { scale, baseSize: clampedSize, anyText, palettes };
}

type Glyphs = ReturnType<typeof createParticleGlyphs>;

export function drawStream(
  context: CanvasRenderingContext2D,
  ink: Ink,
  windows: FieldReveal[],
  radius: number,
  time: number,
  glyphs: Glyphs,
): Bounds {
  const height = radius * 1.18;
  const left = Math.min(...windows.map(({ x }) => x)) - radius - 12;
  const right = Math.max(...windows.map(({ x }) => x)) + radius + 12;
  const top = Math.min(...windows.map(({ y }) => y)) - height - 14;
  const bottom = Math.max(...windows.map(({ y }) => y)) + height + 14;

  // Dynamic horizontal lane step prevents wide CJK / large-size columns from overlapping
  const laneStep = glyphs.anyText
    ? Math.max(18, Math.ceil(glyphs.baseSize * 1.48))
    : Math.max(14, Math.ceil(14 * Math.max(1, glyphs.scale * 0.72)));

  for (let lane = Math.floor(left / laneStep); lane <= Math.ceil(right / laneStep); lane++) {
    const jitter = Math.min(laneStep * 0.28, 7);
    const x = lane * laneStep + (sample(lane, 0) - .5) * jitter;
    const nearby = windows.filter((window) => Math.abs(window.x - x) < radius);
    if (!nearby.length) continue;

    const tint = sample(lane, 4);
    const role = tint > .83 ? 'primary' : tint < .13 ? 'secondary' : 'neutral';
    const stream = glyphs.palettes[role];
    if (!stream) continue;

    const depth = sample(lane, 1);
    const depthScale = 0.62 + depth ** 1.45 * 0.42;
    const bitUnit = depthScale * glyphs.scale;
    const fontPx = Math.max(8, glyphs.baseSize * (0.72 + depth * 0.34));
    // Vertical cell height strictly larger than rendered glyph height -> guaranteed zero overlap
    const cellHeight = stream.hasTextGlyphs
      ? Math.max(fontPx * 1.24, 12)
      : Math.max(bitUnit * 7.8, 9.5);
    const repeat = stream.totalUnits * cellHeight;
    const speed = 17 + depth * 29;
    const rawOffset = (time / 1000 * speed + sample(lane, 3) * repeat) % repeat;
    const offset = rawOffset < 0 ? rawOffset + repeat : rawOffset;
    const minY = Math.min(...nearby.map(({ y }) => y)) - height;
    const maxY = Math.max(...nearby.map(({ y }) => y)) + height;

    if (stream.hasTextGlyphs) {
      context.font = `${fontPx.toFixed(1)}px ${FONT_STACK}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.direction = 'inherit';
    }

    const startCycle = Math.floor((minY - offset) / repeat) - 1;
    const endCycle = Math.ceil((maxY - offset) / repeat);

    for (let cycle = startCycle; cycle <= endCycle; cycle++) {
      const cycleBaseY = cycle * repeat + offset;
      // Quick vertical bounds cull for whole cycle
      if (cycleBaseY + repeat < minY || cycleBaseY > maxY) continue;

      for (let i = 0; i < stream.entries.length; i++) {
        const entry = stream.entries[i];
        const y = cycleBaseY + entry.offsetUnits * cellHeight;
        if (y < minY || y > maxY) continue;

        let exposure = 0;
        let bendX = 0;
        let bendY = 0;
        for (const window of nearby) {
          const dx = (x - window.x) / radius;
          const dy = (y - window.y) / height;
          const distance = dx * dx + dy * dy;
          if (distance >= 1) continue;
          const local = (1 - distance) ** 2 * window.strength;
          if (local <= exposure) continue;
          exposure = local;
          bendX = dx;
          bendY = dy;
        }
        if (exposure < .014) continue;

        const bend = (bendX / Math.sqrt(.075 + bendX * bendX)) * Math.exp(-2.4 * bendY * bendY) * 10 * exposure;
        const placedX = x + bend + Math.sin(y * .019 + lane * 1.7) * 1.4;

        if (depth > .28 && glyphs.palettes.neutral) {
          const carrier = cellHeight * 0.56;
          context.fillStyle = ink.neutral;
          context.globalAlpha = exposure * (.07 + depth * .10);
          context.fillRect(placedX - (entry.isBit ? 2.4 : fontPx * 0.58), y - carrier / 2, .68, carrier);
        }

        context.fillStyle = ink[role];
        context.globalAlpha = exposure * (.38 + depth * .46);
        if (entry.isBit) {
          drawBit(context, entry.bit, placedX - bitUnit * 2.5, y - bitUnit * 3, bitUnit);
        } else {
          context.fillText(entry.glyph, placedX, y);
        }
      }
    }
  }
  context.globalAlpha = 1;
  const pad = Math.max(16, Math.ceil(glyphs.baseSize * 1.6));
  return { left: left - pad, top: top - pad, right: right + pad, bottom: bottom + pad };
}
