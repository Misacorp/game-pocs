(() => {
  'use strict';

  const CONFIG = {
    delayMs: 1200,          // wait so Jira looks like it loaded first
    unlockMinutes: 30,      // stay unlocked in this tab after solving
    solvesRequired: 1,
    proofStrokes: 10,       // drags on the chalkboard needed before a correct answer counts
    lockKey: 'KeyL',        // Alt+Shift+L: lock now
    escapeKey: 'KeyU',      // Alt+Shift+U: emergency unlock
  };

  if (window.__jiraGate) {
    window.__jiraGate.lock();
    return;
  }

  const STORE_KEY = '__jiraGateUnlockedAt';
  const isExtension = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;

  /* ---------- math ---------- */

  const rand = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const MINUS = '−';
  const fmt = (n) => (n < 0 ? MINUS + Math.abs(n) : String(n));

  function generate() {
    for (;;) {
      const a = pick([1, 1, 1, 1, 1, 2, -1]);
      const lim = a === 2 ? 5 : 9;
      const r1 = rand(-lim, lim);
      const r2 = rand(-lim, lim);
      if (r1 === r2) continue;
      const b = -a * (r1 + r2);
      const k = a * r1 * r2;          // c - y
      const y = pick([0, rand(-12, 12), rand(-12, 12)]);
      const c = k + y;
      if (Math.abs(c) > 40 || Math.abs(b) > 18) continue;
      return { a, b, c, y, k, roots: [r1, r2].sort((p, q) => p - q) };
    }
  }

  function termHTML(coef, varHTML, first) {
    if (coef === 0) return '';
    const neg = coef < 0;
    const abs = Math.abs(coef);
    const num = varHTML && abs === 1 ? '' : String(abs);
    const sign = first ? (neg ? MINUS : '') : neg ? ` ${MINUS} ` : ' + ';
    return sign + num + varHTML;
  }

  function equationHTML({ a, b, c, y }) {
    const x = '<i>x</i>';
    let lhs = termHTML(a, x + '<sup>2</sup>', true);
    lhs += termHTML(b, x, false);
    lhs += termHTML(c, '', false);
    return `${lhs} = ${fmt(y)}`;
  }

  function parseNum(s) {
    const t = String(s).trim().replace(/[−–]/g, '-').replace(/\s+/g, '');
    if (!/^[+-]?\d+$/.test(t)) return null;
    return parseInt(t, 10);
  }

  /* ---------- markup ---------- */

  const ICONS = {
    shield:
      '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 2.25 4.5 5.1v5.65c0 4.75 3.2 9.18 7.5 10.5 4.3-1.32 7.5-5.75 7.5-10.5V5.1L12 2.25Zm0 2.14 5.5 2.09v4.27c0 3.68-2.36 7.1-5.5 8.37-3.14-1.27-5.5-4.69-5.5-8.37V6.48L12 4.39Zm3.2 4.9-4.13 4.42-2.27-2.2-1.4 1.43 3.75 3.64 5.5-5.9-1.45-1.39Z"/></svg>',
    help:
      '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm0 2c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10Zm-.02-14c-1.11 0-1.95.62-2.24 1.6l-1.92-.56C8.36 7.24 10.02 6 11.98 6 14.36 6 16 7.48 16 9.5c0 1.45-.8 2.35-1.98 3.06-.86.52-1.02.79-1.02 1.44v.5h-2V14c0-1.5.69-2.3 1.98-3.08.84-.5 1.02-.82 1.02-1.42C14 8.6 13.2 8 11.98 8ZM12 18.25a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5Z"/></svg>',
    error:
      '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M8 15A7 7 0 1 0 8 1a7 7 0 0 0 0 14ZM7.25 4.5h1.5v4.75h-1.5V4.5ZM8 12.25a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"/></svg>',
    success:
      '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10Zm-1.2-6.2 6.2-6.6-1.46-1.37-4.78 5.08-2.3-2.2-1.38 1.44 3.72 3.65Z"/></svg>',
  };

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .root {
      --ds-text: #172B4D;
      --ds-text-subtle: #44546F;
      --ds-text-subtlest: #626F86;
      --ds-brand: #0C66E4;
      --ds-brand-hover: #0055CC;
      --ds-brand-pressed: #09326C;
      --ds-border: #091E4224;
      --ds-border-input: #8590A2;
      --ds-focus: #388BFF;
      --ds-danger: #AE2E24;
      --ds-danger-border: #E2483D;
      --ds-success: #22A06B;
      --ds-neutral-subtle-hover: #091E420F;
      --ds-neutral-subtle-pressed: #091E4224;
      --ds-info-bg: #E9F2FF;
      --ds-surface-sunken: #F7F8F9;
      font-family: "Atlassian Sans", ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Ubuntu, "Helvetica Neue", sans-serif;
      font-size: 14px;
      line-height: 20px;
      color: var(--ds-text);
      -webkit-font-smoothing: antialiased;
    }
    .blanket {
      position: fixed; inset: 0;
      background: rgba(9, 30, 66, 0.54);
      backdrop-filter: blur(8px) saturate(0.8);
      -webkit-backdrop-filter: blur(8px) saturate(0.8);
      display: flex; align-items: flex-start; justify-content: center;
      padding: 12vh 16px 16px; overflow: auto;
      opacity: 0; transition: opacity 220ms cubic-bezier(0.15, 1, 0.3, 1);
    }
    .blanket.in { opacity: 1; }
    .stage { display: flex; align-items: stretch; justify-content: center; gap: 16px; flex-wrap: wrap; }
    .modal, .board {
      width: 400px; max-width: calc(100vw - 32px);
      background: #FFFFFF;
      border-radius: 4px;
      box-shadow: 0 8px 12px #091E4226, 0 0 1px #091E424F;
      transform: translateY(16px); transition: transform 320ms cubic-bezier(0.15, 1, 0.3, 1);
      outline: none;
    }
    .board { display: flex; flex-direction: column; transition-delay: 40ms; }
    .blanket.in .modal, .blanket.in .board { transform: none; }
    .modal.shake, .board.shake { animation: shake 380ms cubic-bezier(0.36, 0.07, 0.19, 0.97); }
    @keyframes shake {
      10%, 90% { transform: translateX(-2px); }
      20%, 80% { transform: translateX(4px); }
      30%, 50%, 70% { transform: translateX(-8px); }
      40%, 60% { transform: translateX(8px); }
    }
    header { display: flex; align-items: center; gap: 8px; padding: 24px 24px 22px; }
    header .ico { color: var(--ds-brand); display: flex; }
    h1 { margin: 0; font-size: 20px; line-height: 24px; font-weight: 653; flex: 1; letter-spacing: -0.003em; }
    .body { padding: 2px 24px; }
    .eqrow { display: flex; align-items: center; justify-content: space-between; gap: 8px;
      background: var(--ds-surface-sunken); border-radius: 3px; padding: 14px 8px 14px 16px; }
    .eq { font-size: 22px; line-height: 28px; font-weight: 500; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .eq i, .formula i { font-family: "Times New Roman", Times, serif; font-size: 1.12em; }
    .eq sup { font-size: 0.6em; vertical-align: 0.8em; line-height: 0; }
    .iconbtn {
      all: unset; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
      width: 32px; height: 32px; border-radius: 3px; color: var(--ds-text-subtle); flex: none;
    }
    .iconbtn:hover { background: var(--ds-neutral-subtle-hover); }
    .iconbtn:active { background: var(--ds-neutral-subtle-pressed); }
    .iconbtn:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
    .iconbtn[aria-expanded="true"] { color: var(--ds-brand); background: var(--ds-info-bg); }
    .helper { display: none; margin-top: 8px; padding: 14px 16px; border-radius: 3px; background: var(--ds-info-bg); }
    .helper.open { display: block; }
    .formula { display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 18px; line-height: 24px; white-space: nowrap; }
    .frac { display: inline-flex; flex-direction: column; align-items: center; }
    .frac > span { padding: 0 4px; }
    .frac > span:first-child { border-bottom: 1.5px solid currentColor; padding-bottom: 3px; }
    .frac > span:last-child { padding-top: 3px; }
    .sqrt { display: inline-flex; align-items: stretch; }
    .sqrt > span { border-top: 1.5px solid currentColor; padding: 1px 2px 0; }
    .formula sup { font-size: 0.6em; vertical-align: 0.8em; line-height: 0; }
    .fields { display: flex; gap: 8px; margin-top: 16px; }
    .field { flex: 1; }
    label { display: block; font-size: 12px; line-height: 16px; font-weight: 653; color: var(--ds-text-subtle); margin-bottom: 4px; }
    label i { font-family: "Times New Roman", Times, serif; font-size: 1.35em; font-weight: 400; }
    label sub { font-size: 0.85em; }
    input {
      all: unset; box-sizing: border-box; display: block; width: 100%; height: 40px; padding: 0 12px;
      border: 1px solid var(--ds-border-input); border-radius: 3px; background: #FFFFFF;
      font: inherit; font-size: 14px; color: var(--ds-text); font-variant-numeric: tabular-nums;
      transition: background-color 0.2s ease-in-out, border-color 0.2s ease-in-out;
    }
    input:hover { background: var(--ds-surface-sunken); }
    input:focus { border-color: var(--ds-focus); box-shadow: inset 0 0 0 1px var(--ds-focus); background: #FFFFFF; }
    input.invalid { border-color: var(--ds-danger-border); box-shadow: inset 0 0 0 1px var(--ds-danger-border); }
    input::placeholder { color: var(--ds-text-subtlest); }
    .msg { display: flex; align-items: center; gap: 4px; min-height: 20px; margin-top: 6px; font-size: 12px; line-height: 16px; color: var(--ds-danger); visibility: hidden; }
    .msg.show { visibility: visible; }
    footer { display: flex; justify-content: flex-end; align-items: center; gap: 8px; padding: 22px 24px 24px; }
    footer .meta { flex: 1; font-size: 12px; color: var(--ds-text-subtlest); font-variant-numeric: tabular-nums; }
    .btn {
      all: unset; cursor: pointer; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center;
      height: 32px; padding: 0 12px; border-radius: 3px; font: inherit; font-weight: 500; font-size: 14px;
      transition: background 0.1s ease-out;
    }
    .btn:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
    .btn.subtle { color: var(--ds-text-subtle); }
    .btn.subtle:hover { background: var(--ds-neutral-subtle-hover); }
    .btn.subtle:active { background: var(--ds-neutral-subtle-pressed); }
    .btn.primary { background: var(--ds-brand); color: #FFFFFF; }
    .btn.primary:hover { background: var(--ds-brand-hover); }
    .btn.primary:active { background: var(--ds-brand-pressed); }
    .btn[disabled] { pointer-events: none; opacity: 0.6; }
    .board header { padding: 20px 16px 12px 24px; }
    h2 { margin: 0; font-size: 16px; line-height: 20px; font-weight: 653; flex: 1; }
    .chalk {
      position: relative; flex: 1; min-height: 300px; margin: 0 24px 24px; border-radius: 3px; overflow: hidden;
      background:
        radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.06), transparent 60%),
        radial-gradient(ellipse at 75% 80%, rgba(255,255,255,0.04), transparent 55%),
        #2B4136;
      box-shadow: inset 0 0 0 1px rgba(0,0,0,0.25), inset 0 0 40px rgba(0,0,0,0.35);
      transition: box-shadow 0.2s ease-in-out;
    }
    .chalk.invalid { box-shadow: inset 0 0 0 2px var(--ds-danger-border), inset 0 0 40px rgba(0,0,0,0.35); }
    .chalk canvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: crosshair; touch-action: none; }
    .stage.solved .board { opacity: 0; transition: opacity 200ms ease-out; }
    .done { display: none; flex-direction: column; align-items: center; gap: 8px; padding: 8px 24px 32px; color: var(--ds-success); }
    .done span { color: var(--ds-text); font-weight: 600; }
    .modal.solved .body, .modal.solved footer { display: none; }
    .modal.solved .done { display: flex; }
  `;

  const HTML = `
    <div class="root">
      <div class="blanket" part="blanket">
       <div class="stage">
        <section class="modal" role="dialog" aria-modal="true" aria-labelledby="jg-title" tabindex="-1">
          <header>
            <span class="ico">${ICONS.shield}</span>
            <h1 id="jg-title">Verify to continue</h1>
          </header>
          <div class="body">
            <div class="eqrow">
              <div class="eq" data-eq></div>
              <button class="iconbtn" type="button" data-help aria-expanded="false" aria-label="Help" title="Help">${ICONS.help}</button>
            </div>
            <div class="helper" data-helper>
              <div class="formula">
                <i>x</i> =
                <span class="frac">
                  <span>${MINUS}<i>b</i> &plusmn; <span class="sqrt">&radic;<span><i>b</i><sup>2</sup> ${MINUS} 4<i>a</i>(<i>c</i> ${MINUS} <i>y</i>)</span></span></span>
                  <span>2<i>a</i></span>
                </span>
              </div>
            </div>
            <div class="fields">
              <div class="field">
                <label for="jg-x1"><i>x</i><sub>1</sub></label>
                <input id="jg-x1" data-x1 inputmode="numeric" autocomplete="off" spellcheck="false">
              </div>
              <div class="field">
                <label for="jg-x2"><i>x</i><sub>2</sub></label>
                <input id="jg-x2" data-x2 inputmode="numeric" autocomplete="off" spellcheck="false">
              </div>
            </div>
            <div class="msg" data-msg>${ICONS.error}<span data-msgtext></span></div>
          </div>
          <footer>
            <span class="meta" data-meta></span>
            <button class="btn subtle" type="button" data-cancel>Cancel</button>
            <button class="btn primary" type="button" data-verify>Verify</button>
          </footer>
          <div class="done">${ICONS.success}<span>Verified</span></div>
        </section>
        <section class="board" aria-labelledby="jg-proof">
          <header>
            <h2 id="jg-proof">Show proof of work</h2>
            <button class="btn subtle" type="button" data-clear>Clear</button>
          </header>
          <div class="chalk" data-chalk><canvas data-canvas></canvas></div>
        </section>
       </div>
      </div>
    </div>
  `;

  /* ---------- controller ---------- */

  let host = null;
  let keepAlive = null;
  let problem = null;
  let solves = 0;
  let attempts = 0;
  let board = null;

  const $ = (sel) => host.shadowRoot.querySelector(sel);

  function unlockedRecently() {
    try {
      const t = parseInt(sessionStorage.getItem(STORE_KEY) || '0', 10);
      return Date.now() - t < CONFIG.unlockMinutes * 60000;
    } catch (_) {
      return false;
    }
  }

  function markUnlocked() {
    try { sessionStorage.setItem(STORE_KEY, String(Date.now())); } catch (_) {}
  }

  function clearUnlocked() {
    try { sessionStorage.removeItem(STORE_KEY); } catch (_) {}
  }

  function setProblem() {
    problem = generate();
    $('[data-eq]').innerHTML = equationHTML(problem);
    $('[data-x1]').value = '';
    $('[data-x2]').value = '';
    $('[data-meta]').textContent = CONFIG.solvesRequired > 1 ? `${solves + 1} / ${CONFIG.solvesRequired}` : '';
  }

  function shake(el) {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  }

  function showError(text, proof) {
    $('[data-msgtext]').textContent = text;
    $('[data-msg]').classList.add('show');
    if (proof) {
      $('[data-chalk]').classList.add('invalid');
      shake($('.board'));
      return;
    }
    $('[data-x1]').classList.add('invalid');
    $('[data-x2]').classList.add('invalid');
    shake($('.modal'));
  }

  function clearError() {
    $('[data-msg]').classList.remove('show');
    $('[data-x1]').classList.remove('invalid');
    $('[data-x2]').classList.remove('invalid');
    $('[data-chalk]').classList.remove('invalid');
  }

  /* ---------- chalkboard ---------- */

  function createBoard(canvas) {
    const ctx = canvas.getContext('2d');
    let strokes = [];
    let current = null;
    let w = 0;
    let h = 0;

    function segment(a, b) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(245, 245, 240, 0.85)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(245, 245, 240, 0.25)';
      ctx.lineWidth = 1.2;
      const j = () => (Math.random() - 0.5) * 2.4;
      ctx.beginPath();
      ctx.moveTo(a[0] + j(), a[1] + j());
      ctx.lineTo(b[0] + j(), b[1] + j());
      ctx.stroke();
    }

    function dot(p) {
      ctx.fillStyle = 'rgba(245, 245, 240, 0.85)';
      ctx.beginPath();
      ctx.arc(p[0], p[1], 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    function redraw() {
      ctx.clearRect(0, 0, w, h);
      strokes.forEach((pts) => {
        if (pts.length === 1) dot(pts[0]);
        for (let i = 1; i < pts.length; i++) segment(pts[i - 1], pts[i]);
      });
    }

    function resize() {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = window.devicePixelRatio || 1;
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      redraw();
    }

    const point = (e) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      current = { pts: [point(e)], moved: false };
      strokes.push(current.pts);
      dot(current.pts[0]);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!current) return;
      const p = point(e);
      const last = current.pts[current.pts.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 1.5) return;
      current.pts.push(p);
      current.moved = true;
      segment(last, p);
    });
    const end = () => {
      if (!current) return;
      if (current.moved) {
        api.drags++;
        if (api.drags >= CONFIG.proofStrokes) $('[data-chalk]').classList.remove('invalid');
      }
      current = null;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const api = {
      drags: 0,
      clear() {
        strokes = [];
        current = null;
        api.drags = 0;
        redraw();
      },
      destroy() { ro.disconnect(); },
    };
    return api;
  }

  function verify() {
    const v1 = parseNum($('[data-x1]').value);
    const v2 = parseNum($('[data-x2]').value);
    if (v1 === null || v2 === null) {
      showError('Enter both roots');
      $(v1 === null ? '[data-x1]' : '[data-x2]').focus();
      return;
    }
    attempts++;
    const got = [v1, v2].sort((p, q) => p - q);
    if (got[0] === problem.roots[0] && got[1] === problem.roots[1]) {
      if (board.drags < CONFIG.proofStrokes) {
        showError('Show proof of work', true);
        return;
      }
      solves++;
      clearError();
      if (solves >= CONFIG.solvesRequired) return succeed();
      setProblem();
      $('[data-x1]').focus();
      return;
    }
    showError('Incorrect. New equation generated.');
    setProblem();
    $('[data-x1]').focus();
  }

  function succeed() {
    $('.modal').classList.add('solved');
    $('.stage').classList.add('solved');
    markUnlocked();
    setTimeout(unlock, 900);
  }

  function blockOutside(e) {
    if (!host) return;
    if (e.composedPath().includes(host)) return;
    e.stopImmediatePropagation();
    if (e.cancelable) e.preventDefault();
  }

  const BLOCKED = ['keydown', 'keypress', 'keyup', 'mousedown', 'pointerdown', 'click', 'wheel', 'focusin'];

  function stopAtHost(e) { e.stopPropagation(); }

  function lock() {
    if (host) return;
    solves = 0;
    attempts = 0;
    host = document.createElement('jira-gate');
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:block;';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>${CSS}</style>${HTML}`;
    document.documentElement.appendChild(host);

    if (document.body) document.body.inert = true;
    BLOCKED.forEach((t) => window.addEventListener(t, blockOutside, true));
    ['keydown', 'keypress', 'keyup', 'paste', 'copy', 'cut'].forEach((t) => host.addEventListener(t, stopAtHost));

    setProblem();
    board = createBoard($('[data-canvas]'));
    $('[data-clear]').addEventListener('click', () => board.clear());

    $('[data-help]').addEventListener('click', (e) => {
      const btn = e.currentTarget;
      const open = $('[data-helper]').classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
    });
    $('[data-verify]').addEventListener('click', verify);
    $('[data-cancel]').addEventListener('click', () => shake($('.modal')));
    ['[data-x1]', '[data-x2]'].forEach((sel) => {
      const el = $(sel);
      el.addEventListener('input', clearError);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (sel === '[data-x1]' && !$('[data-x2]').value) $('[data-x2]').focus();
          else verify();
        }
      });
    });

    keepAlive = new MutationObserver(() => {
      if (host && !host.isConnected) document.documentElement.appendChild(host);
    });
    keepAlive.observe(document.documentElement, { childList: true });

    requestAnimationFrame(() => {
      $('.blanket').classList.add('in');
      setTimeout(() => host && $('[data-x1]').focus(), 60);
    });
  }

  function unlock() {
    if (!host) return;
    keepAlive && keepAlive.disconnect();
    keepAlive = null;
    BLOCKED.forEach((t) => window.removeEventListener(t, blockOutside, true));
    if (document.body) document.body.inert = false;
    board && board.destroy();
    board = null;
    const h = host;
    host = null;
    const blanket = h.shadowRoot.querySelector('.blanket');
    blanket.classList.remove('in');
    setTimeout(() => h.remove(), 240);
  }

  window.addEventListener(
    'keydown',
    (e) => {
      if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return;
      if (e.code === CONFIG.lockKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        clearUnlocked();
        lock();
      } else if (e.code === CONFIG.escapeKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        markUnlocked();
        unlock();
      }
    },
    true
  );

  window.__jiraGate = { lock, unlock, generate };

  /* ---------- boot ---------- */

  function boot() {
    if (unlockedRecently()) return;
    setTimeout(lock, CONFIG.delayMs);
  }

  if (isExtension) {
    chrome.storage.local.get({ enabled: true }, ({ enabled }) => {
      if (enabled) boot();
    });
    chrome.storage.onChanged.addListener((changes) => {
      if (changes.enabled && changes.enabled.newValue === false) unlock();
    });
  } else {
    clearUnlocked();
    lock();
  }
})();
