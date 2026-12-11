import { defaultAppearance } from './host.js';
import { createParticleGlyphs, drawStream, MAX_WAKES, trailWindows, WAKE_SPACING } from './particles-engine.ts';

export const CENTRAL_CONVERSATION = '[data-phase] > [data-conversation-content]';
const FOREGROUND = [
  '.deck-instrument', '.deck-left-rail', '.deck-decisions', '.deck-command',
  '[data-bfs-inline]', '[data-composer-seat]', 'button', 'a[href]', 'input', 'textarea', 'select', '[contenteditable=true]',
  'pre', '[role=dialog]', 'dialog', '[data-bfw-dial-ring]',
].join(', ');

function validHex(color, fallback) {
  return typeof color === 'string' && /^#[\da-f]{6}$/i.test(color) ? color : fallback;
}

// A manually selected Workshop palette need not match the DSH conversation.
function neutralForSurface(surface, win, fallbackMode) {
  for(let node=surface; node; node=node.parentElement) {
    const color=win.getComputedStyle(node).backgroundColor;
    const match=/^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/.exec(color);
    if(!match || Number(match[4] ?? 1)<.98) continue;
    const [red,green,blue]=match.slice(1,4).map(n=>{
      const x=Number(n)/255;
      return x<=.04045 ? x/12.92 : ((x+.055)/1.055)**2.4;
    });
    return .2126*red + .7152*green + .0722*blue < .18 ? '#f2f2f2' : '#101316';
  }
  return fallbackMode==='dark' ? '#f2f2f2' : '#101316';
}

// The body engine's pointer lifecycle on the surface provided by the independent host.
export function mountSurface(surface, runtime) {
  const doc = surface.ownerDocument;
  const win = doc.defaultView;
  const canvas = doc.createElement('canvas');
  canvas.className = 'bfs-character-field bfw-particles';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d');
  if (!context) return () => {};
  const position = win.getComputedStyle(surface).position === 'static';
  if (position) surface.classList.add('bfw-particles-relative');
  surface.prepend(canvas);

  const reduceMotion = win.matchMedia('(prefers-reduced-motion: reduce)');
  let config;
  let live = null;
  let target = null;
  let anchor = null;
  let wakes = [];
  let painted = null;
  let frame = 0;
  let radius = 108;

  const erase = () => {
    if (!painted) return;
    const { left, top, right, bottom } = painted;
    context.clearRect(left - 16, top, right - left + 32, bottom - top);
    painted = null;
  };

  const paint = time => {
    erase();
    const { windows, surviving } = trailWindows(wakes, live, target, time);
    wakes = surviving;
    const { ink, glyphs } = config;
    if (windows.length) painted = drawStream(context, ink, windows, radius, time, glyphs);
    frame = windows.length ? win.requestAnimationFrame(paint) : 0;
  };

  const leaveWake = (point, openedAt, time) => {
    if (wakes.length === MAX_WAKES) wakes.shift();
    wakes.push({ ...point, openedAt, releasedAt: time });
  };

  const retire = () => {
    if (live) leaveWake(live, live.openedAt, win.performance.now());
    live = target = anchor = null;
  };

  const clear = () => {
    if (frame) win.cancelAnimationFrame(frame);
    frame = 0;
    live = target = anchor = null;
    wakes = [];
    erase();
  };

  const resize = () => {
    clear();
    const dpr = Math.min(win.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    radius = Math.max(65, Math.min(114, width * .16));
  };

  const move = event => {
    if (reduceMotion.matches || doc.hidden || !event.isPrimary || event.pointerType === 'touch') return;
    if (event.target instanceof win.Element && event.target.closest(FOREGROUND)) {
      retire();
      return;
    }
    const bounds = canvas.getBoundingClientRect();
    const next = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    const now = win.performance.now();
    if (!live || !anchor) {
      live = { ...next, openedAt: now };
      anchor = next;
    } else if (Math.hypot(next.x - anchor.x, next.y - anchor.y) > WAKE_SPACING) {
      leaveWake(live, live.openedAt, now);
      anchor = next;
    }
    target = next;
    if (!frame) frame = win.requestAnimationFrame(paint);
  };

  const refresh = () => {
    const { mode, primary: main, secondary: aux, fontScale } = runtime.appearance();
    const primary = validHex(main, defaultAppearance.primary);
    const secondary = validHex(aux, defaultAppearance.secondary);
    const neutral = neutralForSurface(surface, win, mode);
    const { size, words } = runtime.read();
    config = { ink: { neutral, primary, secondary }, glyphs: createParticleGlyphs(size, words) };
    Object.assign(canvas.dataset, {
      mode, neutral, primary, secondary, fontScale: String(fontScale),
      motion: reduceMotion.matches || doc.hidden ? 'static' : 'interactive',
    });
    canvas.style.setProperty('--bfw-particles-primary', primary);
    canvas.style.setProperty('--bfw-particles-secondary', secondary);
  };

  const visibility = () => { clear(); refresh(); };
  const boundsObserver = new win.ResizeObserver(resize);
  boundsObserver.observe(canvas);
  const stop = runtime.subscribe(refresh);
  const colorObserver = new win.MutationObserver(refresh);
  for(let node=surface; node; node=node.parentElement) {
    colorObserver.observe(node, {attributes:true, attributeFilter:['class','style','data-theme','data-color-scheme','data-mode']});
  }
  refresh();
  resize();
  surface.addEventListener('pointermove', move, { passive: true });
  surface.addEventListener('pointerleave', retire);
  surface.addEventListener('pointercancel', retire);
  win.addEventListener('scroll', retire, { capture: true, passive: true });
  win.addEventListener('blur', retire);
  reduceMotion.addEventListener('change', visibility);
  doc.addEventListener('visibilitychange', visibility);

  return () => {
    clear();
    surface.removeEventListener('pointermove', move);
    surface.removeEventListener('pointerleave', retire);
    surface.removeEventListener('pointercancel', retire);
    win.removeEventListener('scroll', retire, true);
    win.removeEventListener('blur', retire);
    reduceMotion.removeEventListener('change', visibility);
    doc.removeEventListener('visibilitychange', visibility);
    boundsObserver.disconnect();
    colorObserver.disconnect();
    stop();
    canvas.remove();
    if (position) surface.classList.remove('bfw-particles-relative');
  };
}
