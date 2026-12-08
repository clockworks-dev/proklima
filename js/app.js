// ---------- Isticanje sintakse ----------
const KEYWORDS = new Set(('const let var function return if else switch case default break continue for of in while do new throw try catch finally typeof instanceof import export from as class extends this async await delete void yield super static debugger').split(' '));
// get/set su ključne riječi samo ispred imena metode u klasi (ne kod map.get(...))
const CONTEXT_KW = new Set(['get', 'set']);
const LITERALS = new Set(['true', 'false', 'null', 'undefined', 'NaN', 'Infinity']);

const TOKEN_RE = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(`(?:\\[\s\S]|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|(\s+)|([\s\S])/g;

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function highlight(code) {
  let out = '';
  let m;
  let prevSig = '';
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(code))) {
    const [tok, com, str, num, ident, ws] = m;
    if (com) out += `<span class="tok-com">${esc(tok)}</span>`;
    else if (str) out += `<span class="tok-str">${esc(tok)}</span>`;
    else if (num) out += `<span class="tok-num">${esc(tok)}</span>`;
    else if (ident) {
      const rest = code.slice(TOKEN_RE.lastIndex);
      if (KEYWORDS.has(tok)) out += `<span class="tok-kw">${tok}</span>`;
      else if (CONTEXT_KW.has(tok) && prevSig !== '.' && /^[ \t]+[A-Za-z_$#]/.test(rest)) out += `<span class="tok-kw">${tok}</span>`;
      else if (LITERALS.has(tok)) out += `<span class="tok-lit">${tok}</span>`;
      else if (/^\s*\(/.test(rest)) out += `<span class="tok-fn">${tok}</span>`;
      else if (prevSig === '.' || prevSig === '?.') out += `<span class="tok-prop">${tok}</span>`;
      else out += tok;
    } else out += esc(tok);
    if (!ws) prevSig = tok === '.' && code[m.index - 1] === '?' ? '?.' : tok;
  }
  return out;
}

// ---------- Formatiranje vrijednosti za konzolu ----------
function fmt(v, depth = 0, top = true) {
  const pad = '  ';
  if (typeof v === 'string') return top && v !== '' ? v : JSON.stringify(v);
  if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'bigint') return String(v);
  if (v === undefined) return 'undefined';
  if (v === null) return 'null';
  if (typeof v === 'function') return `ƒ ${v.name || '(anonimna)'}()`;
  if (typeof v === 'symbol') return v.toString();
  if (v instanceof Error) return `${v.name}: ${v.message}`;
  if (depth > 4) return '…';
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    const parts = v.map((x) => fmt(x, depth + 1, false));
    const flat = `[ ${parts.join(', ')} ]`;
    if (flat.length <= 72 && !flat.includes('\n')) return flat;
    return `[\n${parts.map((p) => pad.repeat(depth + 1) + p).join(',\n')}\n${pad.repeat(depth)}]`;
  }
  if (v instanceof Map) {
    if (!v.size) return 'Map(0) {}';
    const parts = [...v].map(([k, val]) => `${fmt(k, depth + 1, false)} => ${fmt(val, depth + 1, false)}`);
    const flat = `Map(${v.size}) { ${parts.join(', ')} }`;
    if (flat.length <= 72 && !flat.includes('\n')) return flat;
    return `Map(${v.size}) {\n${parts.map((p) => pad.repeat(depth + 1) + p).join(',\n')}\n${pad.repeat(depth)}}`;
  }
  if (v instanceof Set) {
    if (!v.size) return 'Set(0) {}';
    const parts = [...v].map((x) => fmt(x, depth + 1, false));
    return `Set(${v.size}) { ${parts.join(', ')} }`;
  }
  if (typeof v === 'object') {
    // ime klase / konstruktora ispred objekta, kao u konzoli preglednika: Ventilator { ... }
    const proto = Object.getPrototypeOf(v);
    const ctor = proto && Object.hasOwn(proto, 'constructor') ? proto.constructor : null;
    const prefix = proto === null ? '[Object: null prototype] ' : ctor && ctor !== Object && ctor.name ? ctor.name + ' ' : '';
    const keys = Object.keys(v);
    if (!keys.length) return prefix + '{}';
    const parts = keys.map((k) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${fmt(v[k], depth + 1, false)}`);
    const flat = `${prefix}{ ${parts.join(', ')} }`;
    if (flat.length <= 72 && !flat.includes('\n')) return flat;
    return `${prefix}{\n${parts.map((p) => pad.repeat(depth + 1) + p).join(',\n')}\n${pad.repeat(depth)}}`;
  }
  return String(v);
}

// Ćelija tablice za console.table — kratko i u jednom retku
function cell(v) {
  const t = typeof v === 'string' ? JSON.stringify(v) : fmt(v, 3, false);
  const one = t.replace(/\s*\n\s*/g, ' ');
  return one.length > 28 ? one.slice(0, 27) + '…' : one;
}

function renderTable(data) {
  if (data === null || typeof data !== 'object') return null;
  const rows = data instanceof Map ? [...data] : Object.entries(data);
  if (!rows.length) return null;
  const cols = [];
  let hasValues = false;
  for (const [, row] of rows) {
    if (row !== null && typeof row === 'object' && !Array.isArray(row)) {
      Object.keys(row).forEach((k) => { if (!cols.includes(k)) cols.push(k); });
    } else hasValues = true;
  }
  const head = ['(index)', ...cols, ...(hasValues ? ['Values'] : [])];
  const body = rows.map(([k, row]) => {
    const isObj = row !== null && typeof row === 'object' && !Array.isArray(row);
    return [String(k), ...cols.map((c) => (isObj && c in row ? cell(row[c]) : '')), ...(hasValues ? [isObj ? '' : cell(row)] : [])];
  });
  const w = head.map((h, i) => Math.max(h.length, ...body.map((r) => r[i].length)));
  const line = (l, m, r) => l + w.map((n) => '─'.repeat(n + 2)).join(m) + r;
  const row = (cells) => '│' + cells.map((c, i) => ' ' + c.padEnd(w[i]) + ' ').join('│') + '│';
  return [line('┌', '┬', '┐'), row(head), line('├', '┼', '┤'), ...body.map(row), line('└', '┴', '┘')].join('\n');
}

function makeConsole(outEl) {
  outEl.innerHTML = '';
  const real = window.console; // ispisi idu i u pravu konzolu preglednika (F12)
  let indent = 0;
  const counts = {};
  const timers = {};
  const print = (cls, text) => {
    const line = document.createElement('span');
    line.className = 'line ' + cls;
    if (indent) line.style.paddingLeft = `${indent * 1.25}em`;
    line.textContent = text;
    outEl.appendChild(line);
  };
  const write = (cls, method) => (...args) => {
    print(cls, args.map((a) => fmt(a)).join(' '));
    real[method](...args);
  };
  return {
    log: write('', 'log'),
    info: write('info', 'info'),
    debug: write('', 'debug'),
    warn: write('warn', 'warn'),
    error: write('err', 'error'),
    dir: write('', 'dir'),
    table(data) {
      const t = renderTable(data);
      if (t) print('table', t); else print('', fmt(data));
      real.table(data);
    },
    group(...label) {
      print('group', label.length ? label.map((a) => fmt(a)).join(' ') : 'console.group');
      indent++;
      real.group(...label);
    },
    groupCollapsed(...label) { this.group(...label); },
    groupEnd() { indent = Math.max(0, indent - 1); real.groupEnd(); },
    assert(cond, ...args) {
      if (!cond) print('err', 'Assertion failed: ' + (args.length ? args.map((a) => fmt(a)).join(' ') : 'console.assert'));
      real.assert(cond, ...args);
    },
    count(label = 'default') {
      counts[label] = (counts[label] || 0) + 1;
      print('', `${label}: ${counts[label]}`);
      real.count(label);
    },
    countReset(label = 'default') { counts[label] = 0; real.countReset(label); },
    time(label = 'default') { timers[label] = performance.now(); real.time(label); },
    timeEnd(label = 'default') {
      if (timers[label] === undefined) { print('warn', `Timer "${label}" ne postoji`); return; }
      print('', `${label}: ${(performance.now() - timers[label]).toFixed(3)} ms`);
      delete timers[label];
      real.timeEnd(label);
    },
    trace(...args) {
      print('', 'console.trace ' + args.map((a) => fmt(a)).join(' ') + ' (stog poziva je u konzoli preglednika, F12)');
      real.trace(...args);
    },
    clear() { outEl.innerHTML = ''; },
  };
}

// Koliko redaka new Function dodaje ispred koda — mjeri se jednom, radi u svim preglednicima
const LINE_OFFSET = (() => {
  try { new Function('console', '"use strict";\nthrow new Error("probe");\n//# sourceURL=__probe.js')(); }
  catch (e) {
    const m = String(e.stack || '').match(/__probe\.js:(\d+)/);
    if (m) return Number(m[1]) - 1;
  }
  return null;
})();

function errorLine(err, fname) {
  if (LINE_OFFSET === null || !err || !err.stack || !fname) return null;
  const safe = fname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = String(err.stack).match(new RegExp(safe + ':(\\d+)'));
  if (!m) return null;
  const n = Number(m[1]) - LINE_OFFSET;
  return n > 0 ? n : null;
}

function printError(con, err, fname) {
  const name = err && err.name ? err.name : 'Error';
  const msg = err && err.message !== undefined ? err.message : String(err);
  const line = errorLine(err, fname);
  con.error(`Neuhvaćena greška — ${name}: ${msg}${line ? ` (redak ${line})` : ''}`);
}

// ---------- Uređivač ----------
function setupEditor(root, code) {
  const editor = document.createElement('div');
  editor.className = 'editor';
  editor.innerHTML = '<div class="editor-inner"><pre aria-hidden="true"><code></code></pre><textarea spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off"></textarea></div>';
  const ta = editor.querySelector('textarea');
  const codeEl = editor.querySelector('code');
  ta.value = code;
  const render = () => { codeEl.innerHTML = highlight(ta.value) + (ta.value.endsWith('\n') ? ' ' : ''); };
  ta.addEventListener('input', render);
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
      // Tab umeće 2 razmaka; Esc pa Tab izlazi iz polja
      if (ta.dataset.escaped === '1') { ta.dataset.escaped = '0'; return; }
      e.preventDefault();
      const s = ta.selectionStart, en = ta.selectionEnd;
      ta.value = ta.value.slice(0, s) + '  ' + ta.value.slice(en);
      ta.selectionStart = ta.selectionEnd = s + 2;
      render();
    } else if (e.key === 'Escape') {
      ta.dataset.escaped = '1';
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      root.dispatchEvent(new CustomEvent('run'));
    } else {
      ta.dataset.escaped = '0';
    }
  });
  render();
  return { el: editor, ta, render };
}

function dedent(s) {
  s = s.replace(/^\n+/, '').replace(/\s+$/, '');
  const lines = s.split('\n');
  const min = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
  return lines.map((l) => l.slice(min)).join('\n') + '\n';
}

// ---------- Primjeri koje se može pokrenuti ----------
function runCode(code, outEl, fname) {
  const con = makeConsole(outEl);
  try {
    // sourceURL: u DevTools → Sources primjer se vidi pod svojim imenom (npr. debugger.js)
    const fn = new Function('console', '"use strict";\n' + code + (fname ? `\n//# sourceURL=${fname}` : ''));
    const res = fn(con);
    if (!outEl.childElementCount) {
      const s = document.createElement('span');
      s.className = 'line ok';
      s.textContent = res === undefined ? '(kod je izvršen — nema ispisa)' : fmt(res);
      outEl.appendChild(s);
    }
  } catch (err) {
    printError(con, err, fname);
  }
}

document.querySelectorAll('.play[data-play]').forEach((play, i) => {
  const src = play.querySelector('script[type="text/plain"]');
  const original = dedent(src.textContent);
  const fname = play.dataset.file || `primjer-${i + 1}.js`;
  play.innerHTML = `
    <div class="code-bar">
      <span class="fname">${esc(fname)}</span>
      <span class="hint">uredi pa pokreni · Ctrl+Enter</span>
      <button class="btn-ghost" type="button" data-reset>Vrati</button>
      <button class="btn-run" type="button" data-run>▶ Pokreni</button>
    </div>`;
  const ed = setupEditor(play, original);
  ed.ta.setAttribute('aria-label', `Uređivač koda: ${fname}`);
  play.appendChild(ed.el);
  const out = document.createElement('output');
  out.className = 'console';
  out.setAttribute('aria-live', 'polite');
  play.appendChild(out);
  const run = () => runCode(ed.ta.value, out, fname);
  play.querySelector('[data-run]').addEventListener('click', run);
  play.addEventListener('run', run);
  play.querySelector('[data-reset]').addEventListener('click', () => { ed.ta.value = original; ed.render(); out.innerHTML = ''; });
});

// Statični blokovi koda (bez pokretanja)
document.querySelectorAll('.code[data-static]').forEach((box) => {
  const src = box.querySelector('script[type="text/plain"]');
  const code = dedent(src.textContent).replace(/<\\\//g, '</');
  const fname = box.dataset.file || '';
  const lang = box.dataset.lang || 'js';
  box.innerHTML = `<div class="code-bar"><span class="fname">${esc(fname)}</span><button class="btn-ghost" type="button" data-copy>Kopiraj</button></div><pre class="static"><code></code></pre>`;
  box.querySelector('code').innerHTML = lang === 'js' ? highlight(code) : esc(code);
  box.querySelector('[data-copy]').addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(code); e.target.textContent = 'Kopirano'; }
    catch { e.target.textContent = 'Označi i kopiraj'; }
    setTimeout(() => (e.target.textContent = 'Kopiraj'), 1600);
  });
});

// Kod u kvizovima
document.querySelectorAll('.quiz pre code, .hero-code code').forEach((c) => {
  if (c.closest('.hero-code')) return;
  c.innerHTML = highlight(c.textContent);
});

// ---------- Playground ----------
function setupModules(root) {
  const files = [...root.querySelectorAll('script[type="text/plain"]')].map((s) => ({ name: s.dataset.name, code: dedent(s.textContent) }));
  const entry = root.dataset.entry;
  root.innerHTML = `
    <div class="code-bar">
      <span class="fname">${files.length} datoteke · ulaz: ${esc(entry)}</span>
      <button class="btn-ghost" type="button" data-reset>Vrati</button>
      <button class="btn-run" type="button" data-run>▶ Pokreni ${esc(entry)}</button>
    </div>
    <div class="mod-tabs" role="tablist" aria-label="Datoteke modula"></div>`;
  const tabs = root.querySelector('.mod-tabs');
  const editors = {};
  files.forEach((f, idx) => {
    const tab = document.createElement('button');
    tab.className = 'mod-tab';
    tab.type = 'button';
    tab.setAttribute('role', 'tab');
    tab.id = `${root.id}-tab-${idx}`;
    tab.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    tab.textContent = f.name;
    tabs.appendChild(tab);
    const panel = document.createElement('div');
    panel.className = 'mod-panel';
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    if (idx !== 0) panel.hidden = true;
    const ed = setupEditor(root, f.code);
    ed.ta.setAttribute('aria-label', `Uređivač: ${f.name}`);
    panel.appendChild(ed.el);
    root.appendChild(panel);
    editors[f.name] = { ed, original: f.code, tab, panel };
    tab.addEventListener('click', () => {
      Object.values(editors).forEach((x) => { x.tab.setAttribute('aria-selected', 'false'); x.panel.hidden = true; });
      tab.setAttribute('aria-selected', 'true');
      panel.hidden = false;
    });
  });
  const out = document.createElement('output');
  out.className = 'console';
  out.setAttribute('aria-live', 'polite');
  root.appendChild(out);

  const norm = (from, spec) => {
    const base = from.split('/').slice(0, -1);
    for (const part of spec.split('/')) {
      if (part === '.' || part === '') continue;
      if (part === '..') base.pop();
      else base.push(part);
    }
    return base.join('/');
  };

  async function run() {
    const con = makeConsole(out);
    const urls = {};
    const visiting = new Set();
    const build = (name) => {
      if (urls[name]) return urls[name];
      if (!editors[name]) throw new Error(`Datoteka "${name}" ne postoji (provjeri putanju u import naredbi)`);
      if (visiting.has(name)) throw new Error(`Kružni import kod "${name}" — ovaj primjer ga ne podržava`);
      visiting.add(name);
      let code = editors[name].ed.ta.value;
      code = code.replace(/(\bfrom\s*|\bimport\s*)(["'])(\.{1,2}\/[^"']+)\2/g, (all, kw, q, spec) => {
        const target = norm(name, spec);
        return `${kw}${q}${build(target)}${q}`;
      });
      code = 'const console = globalThis.__jsVodicConsole;\n' + code;
      urls[name] = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      visiting.delete(name);
      return urls[name];
    };
    try {
      globalThis.__jsVodicConsole = con;
      const url = build(entry);
      await import(/* @vite-ignore */ url);
      if (!out.childElementCount) con.log('(kod je izvršen — nema ispisa)');
    } catch (err) {
      printError(con, err);
    } finally {
      Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
    }
  }
  root.querySelector('[data-run]').addEventListener('click', run);
  root.addEventListener('run', run);
  root.querySelector('[data-reset]').addEventListener('click', () => {
    Object.values(editors).forEach((x) => { x.ed.ta.value = x.original; x.ed.render(); });
    out.innerHTML = '';
  });
}
document.querySelectorAll('.play[data-modules]').forEach(setupModules);

// ---------- Kvizovi ----------
document.querySelectorAll('.quiz-block').forEach((block) => {
  const quizzes = block.querySelectorAll('.quiz');
  const scoreEl = block.querySelector('.quiz-score');
  let answered = 0, correct = 0;
  const upd = () => { if (scoreEl) scoreEl.textContent = `Riješeno ${answered}/${quizzes.length} · točno ${correct}`; };
  upd();
  quizzes.forEach((q) => {
    const answer = q.dataset.answer;
    const fb = q.querySelector('.quiz-fb');
    const opts = q.querySelectorAll('.quiz-opt');
    opts.forEach((btn) => {
      btn.addEventListener('click', () => {
        const ok = btn.dataset.opt === answer;
        opts.forEach((b) => {
          b.disabled = true;
          if (b.dataset.opt === answer) b.classList.add('right');
        });
        if (!ok) btn.classList.add('wrong');
        fb.insertAdjacentHTML('afterbegin', ok ? '<b class="r">Točno. </b>' : '<b class="w">Nije točno. </b>');
        fb.classList.add('show');
        answered++; if (ok) correct++;
        upd();
      });
    });
  });
});

// ---------- Provjera ----------
(() => {
  const list = document.querySelector('.checklist');
  if (!list) return;
  const boxes = list.querySelectorAll('input[type="checkbox"]');
  const bar = document.querySelector('.check-meter .bar span');
  const label = document.querySelector('.check-meter .count');
  const msg = document.querySelector('.check-msg');
  const upd = () => {
    const n = [...boxes].filter((b) => b.checked).length;
    bar.style.width = `${(n / boxes.length) * 100}%`;
    label.textContent = `${n} / ${boxes.length}`;
    const pct = n / boxes.length;
    msg.textContent = n === 0 ? 'Označi ono što već možeš napraviti bez pomoći.'
      : pct < 0.5 ? 'Dobar početak. Vrati se na poglavlja koja nisu označena i isprobaj primjere.'
        : pct < 1 ? 'Skoro si spreman. Prođi još neoznačene teme.'
          : 'Sve označeno — spreman si za rad na projektu.';
  };
  boxes.forEach((b) => b.addEventListener('change', upd));
  upd();
})();

// ---------- Sadržaj: aktivna sekcija, napredak, mobilni izbornik ----------
(() => {
  const links = [...document.querySelectorAll('.toc a[href^="#"]')];
  const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const targets = [...byId.keys()].map((id) => document.getElementById(id)).filter(Boolean);
  const progress = document.querySelector('.topbar-progress span');

  const onScroll = () => {
    const y = window.scrollY + 120;
    let current = null;
    for (const t of targets) if (t.offsetTop <= y) current = t;
    links.forEach((a) => a.classList.remove('active'));
    document.querySelectorAll('.toc > ol > li').forEach((li) => li.classList.remove('open'));
    if (current) {
      const a = byId.get(current.id);
      a.classList.add('active');
      const chapterLi = a.closest('.toc > ol > li');
      if (chapterLi) {
        chapterLi.classList.add('open');
        chapterLi.querySelector(':scope > a').classList.add('active');
      }
    }
    const h = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = `${h > 0 ? (window.scrollY / h) * 100 : 0}%`;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const btn = document.querySelector('.menu-btn');
  const side = document.querySelector('.sidebar');
  const scrim = document.querySelector('.scrim');
  const setOpen = (o) => {
    side.classList.toggle('open', o);
    scrim.classList.toggle('show', o);
    btn.setAttribute('aria-expanded', String(o));
  };
  btn.addEventListener('click', () => setOpen(!side.classList.contains('open')));
  scrim.addEventListener('click', () => setOpen(false));
  side.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
})();
