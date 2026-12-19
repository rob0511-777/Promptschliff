(() => {
  if (window.__promptschliffLoaded) return;
  window.__promptschliffLoaded = true;

  const CE_SEL = '[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"]';
  const SIZE = 30;

  // ---------- UI im Shadow DOM, damit die Seite nichts verstellt ----------
  const host = document.createElement('div');
  host.id = 'promptschliff-host';
  host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      :host { all: initial; }
      .btn {
        position: fixed; width: ${SIZE}px; height: ${SIZE}px; border-radius: 50%;
        border: 1px solid rgba(255,255,255,.25); cursor: pointer; padding: 0;
        background: linear-gradient(135deg, #7c5cff, #c64bd8); color: #fff;
        box-shadow: 0 2px 10px rgba(0,0,0,.3); display: none;
        align-items: center; justify-content: center; font: 600 15px/1 system-ui, sans-serif;
        transition: transform .12s ease, opacity .12s ease; opacity: .9;
      }
      .btn:hover { transform: scale(1.1); opacity: 1; }
      .btn.busy { cursor: progress; }
      .btn.busy span { display: none; }
      .btn.busy::after {
        content: ""; width: 14px; height: 14px; border-radius: 50%;
        border: 2px solid rgba(255,255,255,.35); border-top-color: #fff;
        animation: spin .8s linear infinite;
      }
      @keyframes spin { to { transform: rotate(360deg); } }
      .toast {
        position: fixed; max-width: 340px; display: none; gap: 10px; align-items: center;
        padding: 8px 12px; border-radius: 10px; background: #1f1d2b; color: #f2f0ff;
        font: 13px/1.4 system-ui, sans-serif; box-shadow: 0 4px 18px rgba(0,0,0,.35);
      }
      .toast.error { background: #4a1620; }
      .toast button {
        all: unset; cursor: pointer; font-weight: 600; color: #c9b8ff; white-space: nowrap;
      }
      .toast button:hover { text-decoration: underline; }
    </style>
    <button class="btn" type="button" title="Prompt optimieren (Alt+Shift+O)"><span>✦</span></button>
    <div class="toast" role="status"><span class="msg"></span><button class="act" type="button"></button></div>
  `;
  const btn = root.querySelector('.btn');
  const toast = root.querySelector('.toast');
  const toastMsg = root.querySelector('.msg');
  const toastAct = root.querySelector('.act');

  function mount() {
    if (!host.isConnected) document.documentElement.appendChild(host);
  }

  let current = null;
  let showButton = true;
  let busy = false;
  let toastTimer = null;

  chrome.storage.local.get({ showButton: true }).then((v) => { showButton = v.showButton; place(); });
  chrome.storage.onChanged.addListener((ch) => {
    if (ch.showButton) { showButton = ch.showButton.newValue; place(); }
  });

  // ---------- Eingabefelder finden ----------
  function editableFrom(node) {
    if (node && node.nodeType !== 1) node = node.parentElement;
    if (!node || node === host || host.contains(node)) return null;
    if (node.tagName === 'TEXTAREA') return node.disabled || node.readOnly ? null : node;
    if (node.tagName === 'INPUT') return ['text', 'search'].includes(node.type) && !node.readOnly ? node : null;
    let ce = node.closest(CE_SEL);
    if (!ce) return null;
    while (ce.parentElement) {
      const outer = ce.parentElement.closest(CE_SEL);
      if (!outer) break;
      ce = outer;
    }
    return ce;
  }

  const isField = (el) => el.tagName === 'TEXTAREA' || el.tagName === 'INPUT';
  const getText = (el) => (isField(el) ? el.value : el.innerText).replace(/ /g, ' ');
  const norm = (s) => String(s).replace(/\s+/g, ' ').trim();

  function setText(el, text) {
    el.focus();
    if (isField(el)) {
      el.select();
      document.execCommand('insertText', false, text);
      if (el.value !== text) {
        const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, text);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return;
    }
    const selectAll = () => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    };
    // 1. Versuch: wie Tippen (funktioniert mit den meisten Editoren und behält Strg+Z)
    selectAll();
    document.execCommand('insertText', false, text);
    if (norm(getText(el)) === norm(text)) return;
    // 2. Versuch: als Einfügen (ProseMirror, Lexical, Quill)
    selectAll();
    const dt = new DataTransfer();
    dt.setData('text/plain', text);
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    el.dispatchEvent(ev);
    if (!ev.defaultPrevented) {
      selectAll();
      document.execCommand('insertText', false, text);
    }
  }

  // ---------- Positionierung ----------
  function place() {
    if (!showButton || !current || !current.isConnected) {
      btn.style.display = 'none';
      return;
    }
    const r = current.getBoundingClientRect();
    const visible = r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
    if (!visible) {
      btn.style.display = 'none';
      return;
    }
    mount();
    let left = Math.min(r.right - SIZE - 4, innerWidth - SIZE - 6);
    left = Math.max(left, 4);
    let top = r.top - SIZE - 6;
    if (top < 4) top = Math.min(r.top + 4, innerHeight - SIZE - 4);
    btn.style.left = left + 'px';
    btn.style.top = top + 'px';
    btn.style.display = 'flex';
    if (toast.style.display !== 'none') placeToast();
  }

  function placeToast() {
    const b = btn.getBoundingClientRect();
    const t = toast.getBoundingClientRect();
    const anchor = btn.style.display === 'none' && current ? current.getBoundingClientRect() : b;
    let left = Math.max(6, Math.min(anchor.right - t.width, innerWidth - t.width - 6));
    let top = anchor.top - t.height - 8;
    if (top < 6) top = anchor.bottom + 8;
    toast.style.left = left + 'px';
    toast.style.top = top + 'px';
  }

  function showToast(text, { error = false, action = null, ms = 5000 } = {}) {
    mount();
    clearTimeout(toastTimer);
    toastMsg.textContent = text;
    toast.classList.toggle('error', error);
    if (action) {
      toastAct.textContent = action.label;
      toastAct.onclick = () => { hideToast(); action.run(); };
      toastAct.style.display = '';
    } else {
      toastAct.style.display = 'none';
    }
    toast.style.display = 'flex';
    placeToast();
    toastTimer = setTimeout(hideToast, ms);
  }

  function hideToast() {
    toast.style.display = 'none';
  }

  document.addEventListener('focusin', (e) => {
    const el = editableFrom(e.composedPath ? e.composedPath()[0] : e.target);
    if (el) { current = el; place(); }
  }, true);
  window.addEventListener('scroll', place, { capture: true, passive: true });
  window.addEventListener('resize', place, { passive: true });
  setInterval(place, 500);

  const initial = editableFrom(document.activeElement);
  if (initial) { current = initial; place(); }

  // ---------- Optimieren ----------
  async function run(el, profile = null) {
    if (busy) return;
    if (!el) {
      showToast('Kein Eingabefeld gefunden. Klicke zuerst in das Textfeld.', { error: true });
      return;
    }
    const original = getText(el);
    if (!original.trim()) {
      current = el; place();
      showToast('Schreib zuerst einen Prompt, dann optimiere ich ihn.');
      return;
    }
    busy = true;
    btn.classList.add('busy');
    let res;
    try {
      res = await chrome.runtime.sendMessage({ type: 'optimize', text: original, hostname: location.hostname, profile });
    } catch (e) {
      res = { ok: false, error: 'Erweiterung wurde neu geladen. Bitte die Seite aktualisieren.' };
    } finally {
      busy = false;
      btn.classList.remove('busy');
    }
    if (!res || !res.ok) {
      showToast(res?.error || 'Unbekannter Fehler.', {
        error: true,
        ms: 9000,
        action: { label: 'Einstellungen', run: () => chrome.runtime.sendMessage({ type: 'openOptions' }) }
      });
      return;
    }
    setText(el, res.text);
    showToast('Prompt optimiert.', {
      ms: 10000,
      action: { label: 'Rückgängig', run: () => setText(el, original) }
    });
  }

  btn.addEventListener('mousedown', (e) => e.preventDefault()); // Fokus im Textfeld lassen
  btn.addEventListener('click', () => run(current));

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'trigger') {
      const el = editableFrom(document.activeElement) || (current && current.isConnected ? current : null);
      if (el) current = el;
      place();
      run(el, msg.profile || null);
    }
  });
})();
