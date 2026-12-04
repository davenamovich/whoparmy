/*!
 * PR Chatbot LIVE — v2 client: live LLM endpoint first, FAQ engine fallback
 * One file. No libraries, no external requests, no cookies, no tracking.
 * Answers ONLY from the owner's approved FAQs baked into the config.
 * Unknown question -> fallback message + call / booking buttons. Never invents.
 *
 * Owner install: paste the generated snippet (config + this engine, inlined
 * by the Pack) before </body>, or into a site builder's custom-code box.
 */
(function () {
  'use strict';

  var CFG = window.PR_CHATBOT_CONFIG || {};
  var FAQS = CFG.faqs || [];
  var GREETING = CFG.greeting || 'Hi! Ask me anything about our services.';
  var FALLBACK = CFG.fallback ||
    "I don't have that answer yet — but the team does. Reach us here:";
  var STARTERS = CFG.starters || [];
  var PHONE = CFG.phone || '';
  var BOOKING = CFG.bookingUrl || '';
  var ACCENT = CFG.accent || '#147D7A';
  var NAME = CFG.businessName || 'Chat';
  var ENDPOINT = (CFG.endpoint || 'https://bot.plunderandriffle.com').replace(/\/$/, '');
  var SITE_KEY = CFG.siteKey || '';
  var SESSION = 's-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

  /* ---------- answer matching (pure, testable) ---------- */
  var STOP = {};
  ('a an the do does did you your yours we our i me my is are was were be been ' +
   'can could will would should what when where who how why which and or of to ' +
   'in on at for with about please tell much many long take get got have has').split(' ')
    .forEach(function (w) { STOP[w] = 1; });

  function stem(w) {
    if (w.length > 5 && w.slice(-3) === 'ing') return w.slice(0, -3);
    if (w.length > 4 && w.slice(-2) === 'ed') return w.slice(0, -2);
    if (w.length > 4 && w.slice(-2) === 'es') return w.slice(0, -2);
    if (w.length > 3 && w.slice(-1) === 's' && w.slice(-2) !== 'ss') return w.slice(0, -1);
    return w;
  }

  function tokens(text) {
    return String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/).filter(function (w) { return w && !STOP[w]; }).map(stem);
  }

  // Score one FAQ against the question: keyword overlap + phrase bonus.
  function scoreFaq(questionTokens, faq) {
    var qTokens = tokens(faq.q);
    var kTokens = tokens((faq.keywords || []).join(' '));
    var score = 0, matched = 0;
    questionTokens.forEach(function (t) {
      if (qTokens.indexOf(t) !== -1) { score += 2; matched++; }
      else if (kTokens.indexOf(t) !== -1) { score += 2; matched++; }
    });
    var phrase = String(faq.q || '').toLowerCase();
    var raw = questionTokens.join(' ');
    if (raw.length > 3 && phrase.indexOf(raw) !== -1) score += 3;
    return { score: score, matched: matched };
  }

  // Returns the best FAQ answer or null. Threshold keeps it honest:
  // a weak guess is worse than the fallback.
  function findAnswer(question) {
    var qt = tokens(question);
    if (!qt.length) return null;
    var best = null, bestScore = 0;
    FAQS.forEach(function (faq) {
      var r = scoreFaq(qt, faq);
      if (r.score > bestScore && r.matched >= 1) { bestScore = r.score; best = faq; }
    });
    return bestScore >= 2 ? best : null;
  }

  // Exposed for tests / host-page debugging. Harmless in production.
  window.PRChatbot = { findAnswer: findAnswer, config: CFG };

  /* ---------- UI (browser only) ---------- */
  if (typeof document === 'undefined') return;
  if (document.getElementById('prcb-root')) return; // never double-install

  var css = [
    '#prcb-root{position:fixed;right:20px;bottom:20px;z-index:2147483000;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#101418}',
    '#prcb-btn{display:flex;align-items:center;gap:8px;background:' + ACCENT + ';color:#fff;border:0;border-radius:999px;padding:13px 18px;font-size:15px;font-weight:600;cursor:pointer;box-shadow:0 6px 20px rgba(16,20,24,.25)}',
    '#prcb-panel{display:none;width:340px;max-width:calc(100vw - 32px);height:480px;max-height:calc(100vh - 110px);background:#fff;border:1px solid #D9DEE3;border-radius:14px;overflow:hidden;flex-direction:column;box-shadow:0 16px 44px rgba(16,20,24,.28)}',
    '#prcb-panel.prcb-open{display:flex}',
    '#prcb-head{background:#101418;color:#F6F7F9;padding:14px 16px;display:flex;justify-content:space-between;align-items:center}',
    '#prcb-head b{font-size:15px}',
    '#prcb-close{background:none;border:0;color:#F6F7F9;font-size:20px;cursor:pointer;line-height:1}',
    '#prcb-log{flex:1;overflow-y:auto;padding:14px;background:#F6F7F9;display:flex;flex-direction:column;gap:10px}',
    '.prcb-msg{max-width:85%;padding:10px 12px;border-radius:12px;font-size:14px;line-height:1.45;white-space:pre-wrap;word-wrap:break-word}',
    '.prcb-bot{background:#fff;color:#101418;border:1px solid #D9DEE3;align-self:flex-start;border-bottom-left-radius:4px}',
    '.prcb-user{background:' + ACCENT + ';color:#fff;align-self:flex-end;border-bottom-right-radius:4px}',
    '#prcb-starters{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 10px;background:#F6F7F9}',
    '.prcb-chip{background:#fff;border:1px solid ' + ACCENT + ';color:' + ACCENT + ';border-radius:999px;padding:6px 11px;font-size:13px;cursor:pointer}',
    '.prcb-cta{display:inline-block;margin:4px 6px 0 0;background:#E8A33D;color:#101418;border-radius:8px;padding:8px 12px;font-size:13px;font-weight:600;text-decoration:none}',
    '#prcb-form{display:flex;border-top:1px solid #D9DEE3;background:#fff}',
    '#prcb-input{flex:1;border:0;padding:13px 14px;font-size:14px;outline:none;color:#101418;background:#fff}',
    '#prcb-send{background:' + ACCENT + ';color:#fff;border:0;padding:0 18px;font-size:14px;font-weight:600;cursor:pointer}',
    // The launcher sat on the same line as the signup button and stole the click
    // (Dave, 2026-12-03). Below desktop width it becomes a quiet circle in the
    // corner: icon only, no pill, no competing label. aria-label is unchanged.
    '@media (max-width:900px){#prcb-btn{padding:0;width:50px;height:50px;border-radius:50%;justify-content:center}#prcb-btn span{display:none}#prcb-btn svg{width:22px;height:22px}}',
    '@media (max-width:480px){#prcb-root{right:12px;bottom:12px}#prcb-panel{width:calc(100vw - 24px)}}'
  ].join('');

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  var root = document.createElement('div');
  root.id = 'prcb-root';
  root.innerHTML =
    '<div id="prcb-panel" role="dialog" aria-label="Chat with ' + NAME + '">' +
      '<div id="prcb-head"><b>' + NAME + '</b><button id="prcb-close" aria-label="Close chat">&times;</button></div>' +
      '<div id="prcb-log" aria-live="polite"></div>' +
      '<div id="prcb-starters"></div>' +
      '<form id="prcb-form"><input id="prcb-input" type="text" autocomplete="off" placeholder="Type your question\u2026" aria-label="Type your question"><button id="prcb-send" type="submit">Send</button></form>' +
    '</div>' +
    '<button id="prcb-btn" aria-label="Chat with us" aria-expanded="false" aria-controls="prcb-panel">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>' +
      '<span>Chat with us</span></button>';
  document.body.appendChild(root);

  var panel = root.querySelector('#prcb-panel');
  var log = root.querySelector('#prcb-log');
  var startersEl = root.querySelector('#prcb-starters');
  var greeted = false;

  function addMsg(text, who) {
    var d = document.createElement('div');
    d.className = 'prcb-msg ' + (who === 'user' ? 'prcb-user' : 'prcb-bot');
    d.textContent = text;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  }

  function addFallback() {
    var d = addMsg(FALLBACK, 'bot');
    if (PHONE) {
      var a = document.createElement('a');
      a.className = 'prcb-cta'; a.href = 'tel:' + PHONE.replace(/[^0-9+]/g, '');
      a.textContent = 'Call ' + PHONE; d.appendChild(document.createElement('br')); d.appendChild(a);
    }
    if (BOOKING) {
      var b = document.createElement('a');
      b.className = 'prcb-cta'; b.href = BOOKING; b.target = '_blank'; b.rel = 'noopener';
      b.textContent = 'Book online'; d.appendChild(b);
    }
  }

  function post(path, body) {
    return fetch(ENDPOINT + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
  }

  // Lead form: shown after a fallback, or when the visitor asks to book / be called.
  var leadShown = false;
  function showLeadForm(reason) {
    if (leadShown) return; leadShown = true;
    var wrap = addMsg('', 'bot');
    wrap.textContent = reason || 'Want us to reach out? Leave your name and number:';
    var f = document.createElement('form');
    f.innerHTML =
      '<input required name="name" placeholder="Your name" style="display:block;width:100%;box-sizing:border-box;margin:8px 0 6px;padding:9px;border:1px solid #D9DEE3;border-radius:8px;font-size:14px;color:#101418;background:#fff">' +
      '<input required name="phone" placeholder="Phone number" style="display:block;width:100%;box-sizing:border-box;margin:0 0 6px;padding:9px;border:1px solid #D9DEE3;border-radius:8px;font-size:14px;color:#101418;background:#fff">' +
      '<input name="need" placeholder="What do you need? (optional)" style="display:block;width:100%;box-sizing:border-box;margin:0 0 8px;padding:9px;border:1px solid #D9DEE3;border-radius:8px;font-size:14px;color:#101418;background:#fff">' +
      '<button type="submit" style="background:' + ACCENT + ';color:#fff;border:0;border-radius:8px;padding:9px 14px;font-size:14px;font-weight:600;cursor:pointer">Send to the team</button>';
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(f);
      post('/api/chatbot/' + SITE_KEY + '/lead', {
        sessionId: SESSION, name: fd.get('name'), phone: fd.get('phone'), need: fd.get('need') || ''
      }).then(function () {
        wrap.textContent = 'Got it — the team has your details and will reach out.';
      }).catch(function () {
        wrap.textContent = 'That didn\'t send — please call us' + (PHONE ? ' at ' + PHONE : '') + '.';
      });
    });
    wrap.appendChild(f);
  }

  function ask(question) {
    addMsg(question, 'user');
    var wantsHuman = /book|appointment|call me|quote|estimate|schedule/i.test(question);
    if (!SITE_KEY) { // FAQ-only mode (owner hasn't connected Muse yet)
      var hit = findAnswer(question);
      if (hit) addMsg(hit.a, 'bot'); else addFallback();
      return;
    }
    var typing = addMsg('…', 'bot');
    post('/api/chatbot/' + SITE_KEY + '/message', { sessionId: SESSION, message: question })
      .then(function (res) {
        typing.remove();
        if (res && res.answer) {
          addMsg(res.answer, 'bot');
          if (res.leadForm || wantsHuman) showLeadForm('Want to lock that in? Leave your details:');
        } else { // engine says: not in knowledge — stay honest, log as unanswered server-side
          addFallback();
          showLeadForm();
        }
      })
      .catch(function () { // endpoint down -> v1 FAQ engine takes over, visitor never sees a dead bot
        typing.remove();
        var hit = findAnswer(question);
        if (hit) addMsg(hit.a, 'bot'); else { addFallback(); showLeadForm(); }
      });
  }

  STARTERS.slice(0, 5).forEach(function (s) {
    var c = document.createElement('button');
    c.type = 'button'; c.className = 'prcb-chip'; c.textContent = s;
    c.addEventListener('click', function () { ask(s); });
    startersEl.appendChild(c);
  });

  var btn = root.querySelector('#prcb-btn');
  function toggle(open) {
    panel.classList.toggle('prcb-open', open);
    // Accessible name always contains the visible label ("Chat with us");
    // state is carried by aria-expanded, not by swapping the name.
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open && !greeted) { greeted = true; addMsg(GREETING, 'bot'); }
    if (open) root.querySelector('#prcb-input').focus();
  }
  root.querySelector('#prcb-btn').addEventListener('click', function () {
    toggle(!panel.classList.contains('prcb-open'));
  });
  root.querySelector('#prcb-close').addEventListener('click', function () { toggle(false); });
  root.querySelector('#prcb-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var input = root.querySelector('#prcb-input');
    var q = input.value.trim();
    if (!q) return;
    input.value = '';
    ask(q);
  });
})();
