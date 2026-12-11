import { defaultAppearance, observeShell, registerSlot } from './host.js';
import { defaultParticleWords, DEFAULT_PARTICLE_SIZE, limitedText, MAX_PARTICLE_CHARS, normalizePreferences, ROLES, SOFT_TEXT_LIMIT } from './catalog.mjs';
import { CENTRAL_CONVERSATION, mountSurface } from './surface.js';
import styles from './style.css';

const PACKAGE = '@brothforge/dsh-particles';
const PREFERENCES = 'brothforge.workshop.particles.v1';
const TITLES = { zh: '字符背景', en: 'Character Field', ja: '文字背景' };
const CHAR_LABELS = {
  primary: ['主题色字符', 'Primary characters', 'メインカラーの文字'],
  secondary: ['副主题色字符', 'Secondary characters', 'サブカラーの文字'],
  normal: ['普通色字符', 'Neutral characters', '中間色の文字'],
};

export const inject = ['slots'];

function make(doc, tag, className, text) {
  const element = doc.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function storedPreferences() {
  try { return normalizePreferences(JSON.parse(window.localStorage.getItem(PREFERENCES))); }
  catch { return normalizePreferences(); }
}

function resetIcon(doc) {
  const ns = 'http://www.w3.org/2000/svg';
  const icon = doc.createElementNS(ns, 'svg');
  for (const [key, value] of Object.entries({
    width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
  })) icon.setAttribute(key, value);
  for (const d of ['M3 12a9 9 0 1 1 9 9 9 9 0 0 1-6.74-2.74L3 15', 'M3 21v-6h6']) {
    const path = doc.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    icon.append(path);
  }
  return icon;
}

function mountControls(node, runtime, withHeading = false) {
  const doc = node.ownerDocument;
  const local = (zh, en, ja) => ({ zh, en, ja })[runtime.appearance().language] ?? zh;
  const form = make(doc, 'div', 'bfw-particles-controls');
  let root = form, heading, resetLabel;
  if (withHeading) {
    root = make(doc, 'section', 'bfw-particles-native bfs-settings-body bfs-settings-group');
    const header = make(doc, 'header', 'bfs-settings-cap bfs-settings-cap-row');
    heading = make(doc, 'h3');
    const reset = make(doc, 'button', 'bfs-settings-button');
    reset.type = 'button';
    resetLabel = make(doc, 'span');
    reset.append(resetIcon(doc), resetLabel);
    reset.addEventListener('click', runtime.reset);
    header.append(heading, reset);
    root.append(header, form);
  }

  const sizeRow = make(doc, 'label', 'bfs-settings-row bfs-settings-range bfw-particles-control');
  const sizeName = make(doc, 'span');
  const sizeInput = make(doc, 'input');
  sizeInput.type = 'range';
  sizeInput.min = '8';
  sizeInput.max = '44';
  const sizeOutput = make(doc, 'output');
  sizeRow.append(sizeName, sizeInput, sizeOutput);
  form.append(sizeRow);
  sizeInput.addEventListener('input', () => runtime.set({ size: sizeInput.valueAsNumber }));

  const rows = ROLES.map(role => {
    const row = make(doc, 'label', 'bfs-settings-row bfs-settings-char-row bfw-particles-control');
    const label = make(doc, 'span', 'bfs-settings-char-label');
    const area = make(doc, 'div', 'bfs-settings-char-control bfw-particles-input');
    const input = make(doc, 'input', 'bfs-settings-character');
    input.type = 'text';
    input.dir = 'auto';
    input.maxLength = SOFT_TEXT_LIMIT;
    input.spellcheck = false;
    const output = make(doc, 'output', 'bfs-settings-char-count');
    area.append(input, output);
    row.append(label, area);
    form.append(row);

    let composing = false;
    const save = () => {
      const limited = limitedText(input.value);
      if (limited.text !== input.value) input.value = limited.text;
      runtime.set({ words: { [role]: limited.text } });
    };
    input.addEventListener('compositionstart', () => { composing = true; });
    input.addEventListener('compositionend', () => { composing = false; save(); });
    input.addEventListener('input', event => { if (!event.isComposing && !composing) save(); });
    return { role, input, output, label, composing: () => composing };
  });

  const note = make(doc, 'p', 'bfs-settings-note bfw-particles-note');
  form.append(note);
  function refresh() {
    const prefs = runtime.read();
    if (heading) {
      const { language, mode, primary } = runtime.appearance();
      root.lang = language === 'zh' ? 'zh-CN' : language;
      root.dataset.bfsTheme = mode;
      root.style.setProperty('--s-accent', primary);
      heading.textContent = local(TITLES.zh, 'Character field', TITLES.ja);
      resetLabel.textContent = local('重置', 'Reset', 'リセット');
    }
    sizeName.textContent = local('字符大小', 'Character size', '文字サイズ');
    sizeInput.value = String(prefs.size);
    sizeOutput.textContent = prefs.size + ' px';
    for (const { role, input, output, label, composing } of rows) {
      label.textContent = local(...CHAR_LABELS[role]);
      const word = prefs.words[role];
      if (!composing() && input.value !== word) input.value = word;
      const { count } = limitedText(word);
      if (count >= MAX_PARTICLE_CHARS) output.dataset.limit = 'true';
      else delete output.dataset.limit;
      output.textContent = count + '/' + MAX_PARTICLE_CHARS;
      output.setAttribute('aria-label', local(
        '已输入 ' + count + ' 字，上限 ' + MAX_PARTICLE_CHARS + ' 字',
        count + ' of ' + MAX_PARTICLE_CHARS + ' characters',
        count + ' 文字（上限 ' + MAX_PARTICLE_CHARS + ' 文字）',
      ));
    }
    note.textContent = local(
      '支持多语言字符，单行完整展示后自体循环；留空可关闭对应颜色。',
      'Supports multilingual text with self-looping streams. Leave empty to hide that color.',
      '多言語の文字列を繰り返し表示します。空欄にすると、その色の文字は表示されません。',
    );
  }
  const stop = runtime.subscribe(refresh);
  refresh();
  node.append(root);
  return () => { stop(); root.remove(); };
}

function mountOverlay(node, runtime) {
  node.classList.add('bfw-particles-slot');
  const doc = node.ownerDocument;
  let surface = null;
  let dispose;
  function update() {
    const preview = doc.querySelector('[data-bfw-stage]');
    const conversation = Array.from(doc.querySelectorAll(CENTRAL_CONVERSATION)).find(element => !element.closest('[data-rightbar-col]'));
    const next = preview ?? conversation ?? null;
    if (next === surface) return;
    dispose?.();
    surface = next;
    dispose = next ? mountSurface(next, runtime) : undefined;
  }
  const candidateSelector = '[data-bfw-stage], [data-conversation-content]';
  const observer = new doc.defaultView.MutationObserver(records => {
    if (!surface?.isConnected || records.some(record => [...record.addedNodes].some(added =>
      added.nodeType === 1 && (added.matches(candidateSelector) || added.querySelector(candidateSelector)),
    ))) update();
  });
  observer.observe(doc.body, { childList: true, subtree: true });
  update();
  return () => { observer.disconnect(); dispose?.(); node.classList.remove('bfw-particles-slot'); };
}

export function apply(ctx) {
  let appearance = defaultAppearance;
  let preferences = storedPreferences();
  const listeners = new Set();
  const changed = () => [...listeners].forEach(listener => listener());
  const runtime = {
    read: () => preferences,
    appearance: () => appearance,
    set(patch) {
      preferences = normalizePreferences({ size: patch.size ?? preferences.size, words: { ...preferences.words, ...patch.words } });
      try { window.localStorage.setItem(PREFERENCES, JSON.stringify(preferences)); } catch { /* session-only if unavailable */ }
      changed();
    },
    reset: () => runtime.set({ size: DEFAULT_PARTICLE_SIZE, words: defaultParticleWords }),
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };

  ctx.effect(() => {
    const style = make(document, 'style', null, styles);
    style.dataset.brothforge = 'particles';
    document.head.append(style);
    let release = () => {};
    function coordinator(bus) {
      release();
      release = () => {};
      const change = () => {
        const next = bus?.getSnapshot()?.appearance ?? defaultAppearance;
        if (['mode', 'primary', 'secondary', 'language', 'fontScale'].some(key => next[key] !== appearance[key])) {
          appearance = next;
          changed();
        }
      };
      change();
      if (!bus) return;
      const stop = bus.subscribe(change);
      const disposeSettings = bus.registerSettings('particles', {
        title: TITLES,
        mount: node => mountControls(node, runtime),
        reset: runtime.reset,
      });
      release = () => { stop(); disposeSettings(); };
    }
    const stopObservation = observeShell(coordinator);
    return () => { stopObservation(); release(); style.remove(); };
  });

  registerSlot(ctx, 'shell.overlay', { id: 'brothforge-particles', order: -40 }, node => mountOverlay(node, runtime));
  registerSlot(ctx, 'plugins.bundle.config', { key: PACKAGE, priority: 0 }, (node, props) => {
    if (props?.view !== 'page') return undefined;
    return mountControls(node, runtime, true);
  });
}
