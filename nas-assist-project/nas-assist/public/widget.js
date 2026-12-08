/*
 * NAS Assist website chat widget.
 * Embed on any page:
 *   <script src="https://YOUR-SERVER/widget.js" defer></script>
 * Optional: data-api="https://YOUR-SERVER" if the script is not loaded from the API server.
 */
(function () {
  'use strict';
  var script = document.currentScript;
  var API = ((script && script.dataset.api) || (script && script.src ? new URL(script.src).origin : '')).replace(/\/$/, '');

  var CHIPS = {
    en: [
      ['Courses', 'What courses do you offer?'],
      ['Fees', 'What are the fees?'],
      ['Timings', 'What are the class timings?'],
      ['Admission', 'How do I apply?'],
      ['Talk to a person', 'I would like to talk to a person.'],
    ],
    ar: [
      ['الدورات', 'ما هي الدورات المتوفرة لديكم؟'],
      ['الرسوم', 'كم الرسوم؟'],
      ['المواعيد', 'ما هي مواعيد الدراسة؟'],
      ['التسجيل', 'كيف أقدّم طلب التسجيل؟'],
      ['التحدث مع موظف', 'أرغب بالتحدث مع موظف.'],
    ],
  };
  var WELCOME =
    'Hello, welcome to NAS International College of London. Ask about courses, fees, timings or admission in any language.\n' +
    'مرحباً بكم في كلية NAS الدولية في لندن. اسألوا عن الدورات والرسوم والمواعيد والتسجيل بأي لغة.';
  var ERROR_TEXT = 'Connection problem. Please try again.\nمشكلة في الاتصال. يرجى المحاولة مرة أخرى.';

  var css = [
    ':host{all:initial}',
    '*{box-sizing:border-box}',
    '.wrap{position:fixed;inset-block-end:20px;inset-inline-end:20px;z-index:2147483000;font-family:"Segoe UI",Tahoma,"Noto Sans Arabic","Noto Sans",system-ui,sans-serif;color:#1a1f36}',
    '.fab{display:flex;align-items:center;gap:10px;border:0;cursor:pointer;background:#1d2b5f;color:#fff;padding:13px 20px;border-radius:999px;font:600 15px/1 inherit;box-shadow:0 6px 20px rgba(29,43,95,.35);border-bottom:3px solid #e6b02e}',
    '.fab:hover{background:#243574}',
    '.fab svg{width:20px;height:20px;fill:#e6b02e}',
    '.panel{display:none;flex-direction:column;width:min(380px,calc(100vw - 24px));height:min(560px,calc(100vh - 110px));background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 12px 40px rgba(15,23,60,.3)}',
    '.open .panel{display:flex}.open .fab{display:none}',
    '.head{background:#1d2b5f;color:#fff;padding:14px 16px;border-bottom:3px solid #e6b02e;display:flex;align-items:center;gap:10px}',
    '.head h2{margin:0;font-size:16px;font-weight:700}',
    '.head p{margin:2px 0 0;font-size:12px;opacity:.8}',
    '.head .grow{flex:1}',
    '.hbtn{background:transparent;border:1px solid rgba(255,255,255,.4);color:#fff;border-radius:8px;padding:5px 9px;font:inherit;font-size:13px;cursor:pointer}',
    '.hbtn:hover{background:rgba(255,255,255,.12)}',
    '.log{flex:1;overflow-y:auto;padding:14px;background:#f5f6fa;display:flex;flex-direction:column;gap:9px}',
    '.msg{max-width:84%;padding:9px 12px;border-radius:12px;font-size:14.5px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}',
    '.bot{background:#fff;border:1px solid #dfe3ee;align-self:flex-start;border-end-start-radius:4px}',
    '.me{background:#1d2b5f;color:#fff;align-self:flex-end;border-end-end-radius:4px}',
    '.msg a{color:inherit;text-decoration:underline}',
    '.typing{color:#6b7390;font-size:13px;align-self:flex-start;padding:2px 6px}',
    '.chips{display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px 0;background:#f5f6fa}',
    '.chip{border:1px solid #1d2b5f;background:#fff;color:#1d2b5f;border-radius:999px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer}',
    '.chip:hover{background:#1d2b5f;color:#fff}',
    '.form{display:flex;gap:8px;padding:10px 12px;background:#f5f6fa;border-top:1px solid #e3e6f0}',
    '.form input{flex:1;min-width:0;border:1px solid #c9cedf;border-radius:10px;padding:10px 12px;font:inherit;font-size:15px;background:#fff;color:#1a1f36}',
    '.send{border:0;background:#e6b02e;color:#1d2b5f;font:700 14px inherit;border-radius:10px;padding:0 16px;cursor:pointer}',
    '.send:disabled{opacity:.5;cursor:default}',
    'button:focus-visible,input:focus-visible{outline:3px solid #e6b02e;outline-offset:2px}',
    '@media (prefers-reduced-motion:no-preference){.open .panel{animation:pop .18s ease-out}@keyframes pop{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}}',
  ].join('\n');

  var host = document.createElement('div');
  var root = host.attachShadow({ mode: 'open' });
  root.innerHTML =
    '<style>' + css + '</style>' +
    '<div class="wrap" id="wrap">' +
    '<button class="fab" id="fab" aria-label="Open chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/></svg>Chat with us</button>' +
    '<section class="panel" role="dialog" aria-label="NAS Assist chat">' +
    '<div class="head"><div class="grow"><h2>NAS Assist</h2><p>NAS International College of London</p></div>' +
    '<button class="hbtn" id="lang" aria-label="Switch quick replies language">العربية</button>' +
    '<button class="hbtn" id="close" aria-label="Close chat">✕</button></div>' +
    '<div class="log" id="log" role="log" aria-live="polite"></div>' +
    '<div class="chips" id="chips"></div>' +
    '<div class="form"><input id="input" type="text" maxlength="1000" dir="auto" autocomplete="off" placeholder="Type your question / اكتب سؤالك" aria-label="Your message">' +
    '<button class="send" id="send">Send</button></div>' +
    '</section></div>';
  document.body.appendChild(host);

  var $ = function (id) { return root.getElementById(id); };
  var wrap = $('wrap'), logEl = $('log'), input = $('input'), sendBtn = $('send'), chipsEl = $('chips');
  var lang = 'en', busy = false, started = false;

  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'web' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  }
  var sessionId;
  try { sessionId = localStorage.getItem('nas-assist-session'); } catch (e) {}
  if (!sessionId) {
    sessionId = newId();
    try { localStorage.setItem('nas-assist-session', sessionId); } catch (e) {}
  }

  function addMsg(text, who) {
    var d = document.createElement('div');
    d.className = 'msg ' + who;
    d.setAttribute('dir', 'auto');
    // Safe linkify: build nodes, never inject HTML
    var parts = String(text).split(/(https?:\/\/[^\s<>"']+)/g);
    parts.forEach(function (p, i) {
      if (i % 2 === 1) {
        var a = document.createElement('a');
        a.href = p; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = p;
        d.appendChild(a);
      } else d.appendChild(document.createTextNode(p));
    });
    logEl.appendChild(d);
    logEl.scrollTop = logEl.scrollHeight;
    return d;
  }

  function renderChips() {
    chipsEl.textContent = '';
    CHIPS[lang].forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'chip'; b.type = 'button'; b.textContent = c[0];
      b.addEventListener('click', function () { send(c[1]); });
      chipsEl.appendChild(b);
    });
    $('lang').textContent = lang === 'en' ? 'العربية' : 'English';
  }

  function send(text) {
    text = (text || '').trim();
    if (!text || busy) return;
    busy = true; sendBtn.disabled = true;
    addMsg(text, 'me');
    input.value = '';
    var t = document.createElement('div');
    t.className = 'typing'; t.textContent = '…';
    logEl.appendChild(t); logEl.scrollTop = logEl.scrollHeight;

    fetch(API + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: sessionId, message: text }),
    })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) { t.remove(); addMsg(d.reply || d.error || ERROR_TEXT, 'bot'); })
      .catch(function () { t.remove(); addMsg(ERROR_TEXT, 'bot'); })
      .then(function () { busy = false; sendBtn.disabled = false; input.focus(); });
  }

  function open() {
    wrap.classList.add('open');
    if (!started) { started = true; addMsg(WELCOME, 'bot'); renderChips(); }
    input.focus();
  }
  function close() { wrap.classList.remove('open'); $('fab').focus(); }

  $('fab').addEventListener('click', open);
  $('close').addEventListener('click', close);
  $('lang').addEventListener('click', function () { lang = lang === 'en' ? 'ar' : 'en'; renderChips(); });
  sendBtn.addEventListener('click', function () { send(input.value); });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(input.value); } });
  root.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
})();
