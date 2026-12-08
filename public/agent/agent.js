/* Greedy Adventures sky-guide — skydiver launcher + chat widget (no dependencies) */
(() => {
  'use strict';

  const API = '/api/chat';
  const ASSET = new URL('skydiver.png', document.currentScript?.src || location.href).href;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CHIPS = ['What are the tandem prices?', 'Is skydiving safe?', 'What if the weather is bad?', 'Which dropzone should I pick?'];
  const WELCOME = "Hey, I'm your sky-guide! Ask me about tandem jumps, courses, prices, eligibility or how booking works.";

  /* ───────────── DOM ───────────── */
  const root = document.createElement('div');
  root.id = 'ga-root';
  root.innerHTML = `
    <canvas class="ga-canvas" aria-hidden="true"></canvas>
    <div class="ga-hint">Ask the sky-guide</div>
    <button class="ga-diver" type="button" aria-label="Open the Greedy Adventures chat assistant">
      <div class="ga-diver-float"><img src="${ASSET}" alt="" draggable="false"></div>
    </button>
    <section class="ga-panel" role="dialog" aria-label="Greedy Adventures chat assistant" aria-modal="false">
      <header class="ga-head">
        <div class="ga-avatar"><img src="${ASSET}" alt=""></div>
        <div class="ga-title"><b>Sky-guide</b><span>Greedy Adventures · replies instantly</span></div>
        <button class="ga-icon-btn ga-close" type="button" aria-label="Close chat">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 2l10 10M12 2L2 12"/></svg>
        </button>
      </header>
      <div class="ga-msgs" role="log" aria-live="polite"></div>
      <div class="ga-chips"></div>
      <form class="ga-form" autocomplete="off">
        <textarea class="ga-input" rows="1" maxlength="1500" placeholder="Ask about jumps, prices, safety…" aria-label="Your message"></textarea>
        <button class="ga-send" type="submit" aria-label="Send">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>
        </button>
      </form>
      <div class="ga-foot">AI answers from Greedy Adventures info. Confirm details before booking.</div>
    </section>`;
  document.body.appendChild(root);

  const $ = (s) => root.querySelector(s);
  const canvas = $('.ga-canvas'), ctx = canvas.getContext('2d');
  const diver = $('.ga-diver'), hint = $('.ga-hint'), panel = $('.ga-panel');
  const msgsEl = $('.ga-msgs'), chipsEl = $('.ga-chips'), form = $('.ga-form');
  const input = $('.ga-input'), sendBtn = $('.ga-send');

  /* ───────────── helpers ───────────── */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

  /* ───────────── trail canvas ───────────── */
  let dpr = 1, W = 0, H = 0;
  function sizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeCanvas();
  addEventListener('resize', sizeCanvas);

  const LIFE = 950;                 // ms a trail point lives
  let trail = [], parts = [], glow = null, raf = 0;

  function spawn(x, y, n, speed, life) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = Math.random() * speed;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: performance.now(), life: life * (0.6 + Math.random() * 0.8), r: 1.2 + Math.random() * 2.6, hi: Math.random() < 0.4 });
    }
  }

  function drawFrame(now) {
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // 1. reveal curtain: soft blue light sweeping across the panel as it forms
    if (glow && glow.a > 0.01) {
      ctx.save();
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(glow.l, glow.t, glow.w, glow.h, 24); else ctx.rect(glow.l, glow.t, glow.w, glow.h);
      ctx.clip();
      const g = ctx.createLinearGradient(0, glow.y, 0, glow.y + 120);
      g.addColorStop(0, `rgba(150,215,255,${0.55 * glow.a})`);
      g.addColorStop(0.18, `rgba(45,156,255,${0.28 * glow.a})`);
      g.addColorStop(1, 'rgba(45,156,255,0)');
      ctx.fillStyle = g; ctx.fillRect(glow.l, glow.y, glow.w, 120);
      ctx.fillStyle = `rgba(190,232,255,${0.9 * glow.a})`; ctx.fillRect(glow.l, glow.y - 1, glow.w, 2.5);
      ctx.restore();
    }

    // 2. ribbon trail
    trail = trail.filter((p) => now - p.t < LIFE);
    for (const [w, a, c] of [[30, 0.10, '45,156,255'], [15, 0.28, '60,170,255'], [5, 0.85, '200,236,255']]) {
      for (let i = 1; i < trail.length; i++) {
        const p0 = trail[i - 1], p1 = trail[i];
        const age = (now - p1.t) / LIFE, k = Math.pow(1 - age, 1.4);
        ctx.strokeStyle = `rgba(${c},${a * k})`;
        ctx.lineWidth = Math.max(0.5, w * (0.25 + 0.75 * k) * p1.s);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
    }

    // 3. sparkle particles
    parts = parts.filter((p) => now - p.t < p.life);
    for (const p of parts) {
      const age = (now - p.t) / p.life;
      p.x += p.vx; p.y += p.vy; p.vx *= 0.985; p.vy *= 0.985;
      ctx.fillStyle = `rgba(${p.hi ? '210,240,255' : '70,170,255'},${(1 - age) * 0.9})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - age * 0.6), 0, 6.283); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ───────────── flight animation ───────────── */
  let state = 'idle';               // idle | opening | open | closing
  const UP_MS = 1750, DOWN_MS = 1350;

  function geometry() {
    diver.style.transform = '';
    panel.style.transform = 'none';
    const d = diver.getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    return {
      sx: d.left + d.width / 2, sy: d.top + d.height / 2, dw: d.width,
      pl: p.left, pt: p.top, pw: p.width, ph: p.height,
      cx: p.left + p.width / 2, topY: Math.max(46, d.height * 0.55),
    };
  }

  function fly(dir) {
    const up = dir === 'up';
    state = up ? 'opening' : 'closing';
    hint.classList.remove('ga-show');
    const g = geometry();
    const dur = up ? UP_MS : DOWN_MS;
    const lead = up ? 140 : 0;      // tiny crouch before launching
    const t0 = performance.now();
    panel.classList.add('ga-open');
    panel.classList.remove('ga-static');
    diver.classList.remove('ga-gone');
    diver.classList.add('ga-flying');
    let burstDone = false;

    const reach = g.sy - (g.pt - 24); // distance the diver must climb to "finish" the panel
    const frame = (now) => {
      const el = now - t0;
      const raw = clamp((el - lead) / dur);
      const e = easeInOutCubic(raw);
      const prog = up ? e : 1 - e;                       // 0 = corner, 1 = top of screen
      const y = lerp(g.sy, g.topY, prog);
      const sway = Math.sin(prog * Math.PI * 2) * 16 * (1 - Math.abs(prog - 0.5) * 0.4);
      const x = lerp(g.sx, g.cx, easeInOutSine(prog)) + sway;

      // pose: freefall at the corner → head-first while climbing
      let rot = up ? lerp(0, 48, easeOutCubic(clamp(prog / 0.22))) : lerp(0, -14, easeOutCubic(prog));
      let sc = lerp(1, 0.82, prog);
      let op = 1;
      if (up && raw < 1 && el < lead) sc = lerp(1, 0.9, el / lead);      // crouch
      const endFade = clamp((prog - 0.86) / 0.14);                       // vanish near the top
      op = 1 - easeInOutSine(endFade);
      sc *= lerp(1, 0.55, endFade);

      diver.style.transform = `translate3d(${x - g.sx}px,${y - g.sy}px,0) rotate(${rot}deg) scale(${sc})`;
      diver.style.opacity = op;

      // trail point behind the diver's feet
      if (op > 0.05 && el > lead - 10) {
        const back = (up ? 1 : -1) * g.dw * 0.28 * sc;   // behind his feet (below when rising, above when falling)
        const tx = x, ty = y + back;
        trail.push({ x: tx, y: ty, t: now, s: clamp(sc + 0.2, 0.5, 1) });
        spawn(tx + (Math.random() - 0.5) * 16, ty, 2, 1.1, 650);
      }

      // panel forms in the wake
      const f = easeOutCubic(clamp((g.sy - y) / reach));
      const edgeRel = g.ph * (1 - f);
      panel.style.clipPath = f >= 1 ? 'none' : `inset(${edgeRel}px 0 0 0 round 24px)`;
      panel.style.transform = `translateY(${(1 - f) * 18}px) scale(${0.985 + 0.015 * f})`;
      glow = f > 0 && f < 1
        ? { l: g.pl, t: g.pt, w: g.pw, h: g.ph, y: g.pt + edgeRel + (1 - f) * 18, a: Math.sin(Math.PI * clamp(f)) * 0.95 + 0.05 }
        : null;

      // burst when he reaches the top (opening) / pops in at the top (closing)
      if (!burstDone && ((up && prog > 0.93) || (!up && prog > 0.9 && el > 30))) {
        burstDone = true;
        spawn(x, y, 36, 6.5, 800);
      }

      drawFrame(now);
      if (raw < 1) return requestAnimationFrame(frame);

      // finished
      if (up) {
        state = 'open';
        diver.classList.add('ga-gone'); diver.classList.remove('ga-flying');
        diver.style.transform = ''; diver.style.opacity = '';
        panel.style.clipPath = ''; panel.style.transform = ''; panel.classList.add('ga-static');
        glow = null;
        input.focus({ preventScroll: true });
      } else {
        state = 'idle';
        panel.classList.remove('ga-open', 'ga-static');
        panel.style.clipPath = ''; panel.style.transform = '';
        diver.classList.remove('ga-flying');
        diver.style.transform = ''; diver.style.opacity = '';
        glow = null;
        diver.focus({ preventScroll: true });
      }
      settle();
    };
    // keep painting until the trail and sparkles have faded
    const settle = () => {
      const now = performance.now();
      drawFrame(now);
      if (trail.length || parts.length) raf = requestAnimationFrame(settle); else ctx.clearRect(0, 0, W, H);
    };
    cancelAnimationFrame(raf);
    requestAnimationFrame(frame);
  }

  function showInstant(open) {
    // reduced motion / fallback: no flight
    panel.classList.toggle('ga-open', open);
    panel.classList.add('ga-static');
    panel.style.clipPath = 'none';
    diver.classList.toggle('ga-gone', open);
    state = open ? 'open' : 'idle';
    if (open) input.focus({ preventScroll: true });
  }

  function openChat() {
    if (state !== 'idle') return;
    REDUCED ? showInstant(true) : fly('up');
    started || start();
  }
  function closeChat() {
    if (state !== 'open') return;
    REDUCED ? showInstant(false) : fly('down');
  }

  diver.addEventListener('click', openChat);
  $('.ga-close').addEventListener('click', closeChat);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeChat(); });
  diver.addEventListener('mouseenter', () => state === 'idle' && hint.classList.add('ga-show'));
  diver.addEventListener('mouseleave', () => hint.classList.remove('ga-show'));
  diver.addEventListener('focus', () => state === 'idle' && hint.classList.add('ga-show'));
  diver.addEventListener('blur', () => hint.classList.remove('ga-show'));
  setTimeout(() => { if (state === 'idle') { hint.classList.add('ga-show'); setTimeout(() => hint.classList.remove('ga-show'), 4200); } }, 2200);

  /* ───────────── chat ───────────── */
  const history = [];
  let started = false, busy = false;

  function md(src) {
    const esc = src.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const inline = (s) => s
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(https?:\/\/[^\s<)]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
    let out = '', list = false, para = [];
    const flushPara = () => { if (para.length) { out += `<p>${para.join('<br>')}</p>`; para = []; } };
    for (const line of esc.split('\n')) {
      const li = line.match(/^\s*[-*•]\s+(.*)$/);
      if (li) { flushPara(); if (!list) { out += '<ul>'; list = true; } out += `<li>${inline(li[1])}</li>`; continue; }
      if (list) { out += '</ul>'; list = false; }
      if (!line.trim()) flushPara(); else para.push(inline(line));
    }
    flushPara(); if (list) out += '</ul>';
    return out;
  }

  function addMsg(role, html) {
    const el = document.createElement('div');
    el.className = `ga-msg ${role === 'user' ? 'ga-user' : 'ga-bot'}`;
    el.innerHTML = html;
    msgsEl.appendChild(el);
    scrollDown(true);
    return el;
  }
  function scrollDown(force) {
    const near = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 140;
    if (force || near) msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  function start() {
    started = true;
    addMsg('bot', md(WELCOME));
    CHIPS.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ga-chip'; b.textContent = c;
      b.onclick = () => send(c);
      chipsEl.appendChild(b);
    });
  }

  async function send(text) {
    text = (text || '').trim();
    if (!text || busy) return;
    busy = true; sendBtn.disabled = true;
    chipsEl.style.display = 'none';
    input.value = ''; autosize();
    history.push({ role: 'user', content: text });
    addMsg('user', md(text));

    const bot = addMsg('bot', '<span class="ga-typing"><i></i><i></i><i></i></span>');
    let full = '', pending = false;
    const paint = () => { pending = false; bot.innerHTML = md(full); scrollDown(false); };

    try {
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history }) });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || 'Something went wrong.');
      }
      const reader = res.body.getReader(), dec = new TextDecoder();
      let buf = '', errMsg = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n\n')) !== -1) {
          const block = buf.slice(0, i); buf = buf.slice(i + 2);
          const ev = (block.match(/^event: (.+)$/m) || [])[1];
          const data = (block.match(/^data: (.+)$/m) || [])[1];
          if (!ev || !data) continue;
          const j = JSON.parse(data);
          if (ev === 'token') { full += j.t; if (!pending) { pending = true; requestAnimationFrame(paint); } }
          else if (ev === 'error') errMsg = j.message;
        }
      }
      paint();
      if (errMsg && !full) throw new Error(errMsg);
      if (!full) throw new Error('No answer came back.');
      history.push({ role: 'assistant', content: full });
    } catch (err) {
      history.pop(); // drop the unanswered user turn so a retry is clean
      bot.classList.add('ga-err');
      bot.innerHTML = `${md(err.message || 'Something went wrong.')}<br><button class="ga-retry" type="button">Try again</button>`;
      bot.querySelector('.ga-retry').onclick = () => { bot.previousElementSibling?.remove(); bot.remove(); busy = false; send(text); };
    } finally {
      busy = false; sendBtn.disabled = false;
      if (state === 'open') input.focus({ preventScroll: true });
    }
  }

  const autosize = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 110) + 'px'; };
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });
})();
