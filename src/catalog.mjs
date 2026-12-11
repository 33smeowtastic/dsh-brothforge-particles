export const DEFAULT_PARTICLE_WORD = '000 1011 0100 001 000';
export const DEFAULT_PARTICLE_SIZE = 12;
export const MAX_PARTICLE_CHARS = 160;
export const SOFT_TEXT_LIMIT = 640;
export const ROLES = ['primary', 'secondary', 'normal'];
export const defaultParticleWords = Object.freeze(
  Object.fromEntries(ROLES.map(role => [role, DEFAULT_PARTICLE_WORD])),
);

const unicode = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : undefined;
export const graphemes = text => unicode ? Array.from(unicode.segment(text), part => part.segment) : Array.from(text);

export function limitedText(text) {
  let result = '';
  let count = 0;
  const clean = text.replace(/[\r\n\t]/g, ' ');
  const iterator = unicode ? unicode.segment(clean) : clean;
  for (const item of iterator) {
    const value = typeof item === 'string' ? item : item.segment;
    if (count === MAX_PARTICLE_CHARS || result.length + value.length > SOFT_TEXT_LIMIT) break;
    result += value;
    count++;
  }
  return { text: result, count };
}

export function normalizePreferences(value) {
  const size = Number.isFinite(value?.size) ? Math.round(Math.max(8, Math.min(44, value.size))) : DEFAULT_PARTICLE_SIZE;
  return {
    size,
    words: Object.fromEntries(ROLES.map(role => [
      role, typeof value?.words?.[role] === 'string' ? limitedText(value.words[role]).text : defaultParticleWords[role],
    ])),
  };
}
