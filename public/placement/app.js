/* =====================================================================
   SpeakUp · Placement Test (motor comum Adults / Teens)
   O banco e as faixas vêm de tests/<id>.js (window.PT_TEST).
   Modelo: TRI 3PL (a=1,5, chute c=0,25), estimativa EAP. Seleção por máxima
   informação (Grammar/Vocabulary) e por conjunto mais próximo do nível
   (Listening/Reading: uma gravação ou um texto com 3–4 perguntas).
   Sem correção na tela (é nivelamento): o aluno ganha XP por responder,
   medalha por seção e vê o nível CEFR no fim. O resultado vai para o gestão
   por postMessage (página /placement/<id>, que grava no Firestore).
   ===================================================================== */
(function () {
  'use strict';
  const T = window.PT_TEST;
  const CFG = { a: 1.5, c: 0.25, priorMu: -0.2, priorSD: 1.3, xp: 10, xpSection: 50 };
  const KEY = 'su_pt_' + T.id + '_v' + T.version;
  const EMBED = window.parent !== window;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- Banco ---------- */
  const ITEMS = T.items.slice();
  const SETS = T.sets.filter((st) => st.items.every((it) => Number.isInteger(it.a)));   // sem gabarito → fica fora
  SETS.forEach((st) => { st.b = st.items.reduce((a, it) => a + it.b, 0) / st.items.length; st.items.forEach((it) => { it.s = st.s; it.set = st.id; }); });
  const ALL = ITEMS.concat(...SETS.map((st) => st.items));
  const byId = Object.fromEntries(ALL.map((it) => [it.id, it]));
  const SECTIONS = T.sections.filter((sc) => sc.n ? ITEMS.some((i) => i.s === sc.key) : SETS.some((st) => st.s === sc.key));
  const unitsOf = (sc) => sc.n || sc.sets;
  const TOTAL_Q = SECTIONS.reduce((a, sc) => a + (sc.n || sc.sets * avgSet(sc.key)), 0);
  function avgSet(k) { const ss = SETS.filter((s) => s.s === k); return Math.round(ss.reduce((a, s) => a + s.items.length, 0) / ss.length); }

  /* ---------- TRI ---------- */
  const GRID = []; for (let t = -4; t <= 4.0001; t += 0.05) GRID.push(+t.toFixed(2));
  const P = (t, b) => CFG.c + (1 - CFG.c) / (1 + Math.exp(-CFG.a * (t - b)));
  const info = (t, b) => { const p = P(t, b), q = 1 - p; return (CFG.a ** 2 * (p - CFG.c) ** 2 * q) / ((1 - CFG.c) ** 2 * p); };
  function eap(resp) {
    let w = GRID.map((t) => Math.exp(-0.5 * ((t - CFG.priorMu) / CFG.priorSD) ** 2));
    resp.forEach((r) => { w = w.map((x, i) => { const p = P(GRID[i], r.b); return x * (r.ok ? p : 1 - p); }); });
    const s = w.reduce((a, b) => a + b, 0) || 1; w = w.map((x) => x / s);
    const m = w.reduce((a, x, i) => a + x * GRID[i], 0);
    const v = w.reduce((a, x, i) => a + x * (GRID[i] - m) ** 2, 0);
    return { theta: m, se: Math.sqrt(v), w };
  }
  const bandOf = (t) => Math.max(0, T.bands.findIndex((b) => t >= b.lo && t < b.hi));

  /* ---------- Estado (salvo no aparelho para continuar depois) ---------- */
  let S = fresh();
  function fresh() { return { v: 1, student: null, resp: [], used: [], sec: 0, done: 0, xp: 0, start: -0.2, t0: 0, finished: false, sent: false, started: Date.now() }; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* modo privado */ } };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const theta = () => (S.resp.length >= 3 ? eap(S.resp).theta : S.start);

  /* ---------- Ícones ---------- */
  const IC = {
    G: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h7M4 12h10M4 17h6"/><path d="M15 15l2 2 4-4"/></svg>',
    V: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h11a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3z"/><path d="M8 10h6M8 14h4"/></svg>',
    L: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="5" height="7" rx="2"/><rect x="16" y="14" width="5" height="7" rx="2"/></svg>',
    R: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 3h10v2h3a1 1 0 0 1 1 1v2a5 5 0 0 1-4.6 5A5 5 0 0 1 13 16.9V19h3v2H8v-2h3v-2.1A5 5 0 0 1 7.6 13 5 5 0 0 1 3 8V6a1 1 0 0 1 1-1h3zm0 4H5v1a3 3 0 0 0 2 2.8zm10 0v3.8A3 3 0 0 0 19 8V7z"/></svg>',
  };

  /* ===================== Página inicial ===================== */
  function initLanding() {
    document.title = `SpeakUp ${T.audience} · ${T.title}`;
    $('lpSite').textContent = `${T.audience} · ${T.title}`;
    $('lpEyebrow').textContent = T.landing.eyebrow;
    $('lpH1').innerHTML = T.landing.h1;
    $('lpLead').textContent = T.landing.lead;
    $('lpLevels').textContent = T.bands.map((b) => b.cefr).join(' · ');
    const mins = SECTIONS.reduce((a, s) => a + s.min, 0);
    $('lpFacts').innerHTML = `<li><b>~${TOTAL_Q}</b> questões</li><li><b>${mins - 3}–${mins + 3}</b> min</li><li>${SECTIONS.map((s) => s.name).join(', ')}</li>`;
    if (T.askParent) {
      $('fParentBox').classList.remove('hidden');
      $('fNameLbl').textContent = 'Nome do aluno';
      $('fPhoneLbl').textContent = 'WhatsApp do responsável';
    }
    $('fSelf').innerHTML = T.selfLevels.map((l, i) => `<button type="button" class="chip" role="radio" aria-checked="false" data-i="${i}">${esc(l.label)}</button>`).join('');
    $('fSelf').querySelectorAll('.chip').forEach((c) => c.onclick = () => {
      $('fSelf').querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-checked', x === c ? 'true' : 'false'));
    });
    $('fPhone').addEventListener('input', (e) => {
      const d = e.target.value.replace(/\D/g, '').slice(0, 11);
      e.target.value = d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d;
    });
    $('btnStart').onclick = start;

    const old = load();
    if (old && old.student && !old.finished && Date.now() - old.started < 3 * 864e5 && old.resp.length) {
      $('resumeBox').classList.remove('hidden');
      $('resumeTxt').textContent = `${old.student.name.split(' ')[0]}, você já respondeu ${old.resp.length} questões.`;
      $('btnResume').onclick = () => { S = old; enterApp(); sectionIntro(false); };
      $('btnDiscard').onclick = () => { localStorage.removeItem(KEY); $('resumeBox').classList.add('hidden'); };
    } else if (old && old.finished && old.student && !old.sent && EMBED) {
      // terminou mas o envio falhou: tenta de novo
      S = old; enterApp(); showResult();
    }
  }

  function start() {
    const name = $('fName').value.trim().replace(/\s+/g, ' ');
    const parent = T.askParent ? $('fParent').value.trim() : '';
    const phone = $('fPhone').value.trim();
    const digits = phone.replace(/\D/g, '');
    const selfEl = $('fSelf').querySelector('[aria-checked="true"]');
    const err = name.length < 3 ? 'Digite o seu nome completo.'
      : T.askParent && parent.length < 3 ? 'Digite o nome do responsável.'
      : digits.length < 10 || digits.length > 13 ? 'Digite um WhatsApp válido, com DDD.'
      : !selfEl ? 'Escolha como está o seu inglês hoje.'
      : !$('fConsent').checked ? 'Marque a autorização de contato para continuar.' : '';
    $('fErr').textContent = err;
    if (err) return;
    const self = T.selfLevels[+selfEl.dataset.i];
    S = fresh();
    S.student = { name, parent, phone, self: self.label };
    S.start = self.theta;
    save();
    enterApp();
    sectionIntro(false);
  }

  function enterApp() {
    document.body.classList.remove('on-lp');
    window.scrollTo(0, 0);
    $('xpN').textContent = S.xp;
    drawProgress();
  }

  /* ===================== Progresso / XP ===================== */
  function drawProgress() {
    $('prog').innerHTML = SECTIONS.map((sc, i) => {
      const pct = i < S.sec ? 100 : i > S.sec ? 0 : Math.round(S.done / unitsOf(sc) * 100);
      return `<div class="ps ${i < S.sec ? 'done' : i === S.sec ? 'cur' : ''}"><div class="pt"><i style="width:${pct}%"></i></div><span class="pn">${sc.name}</span></div>`;
    }).join('');
  }
  function addXP(n, fromEl) {
    S.xp += n;
    $('xpN').textContent = S.xp;
    const pill = $('xp'); pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump');
    const r = (fromEl || $('btnNext')).getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'xpfloat'; f.textContent = `+${n} XP`;
    f.style.left = `${r.left + r.width / 2 - 30}px`; f.style.top = `${r.top - 10}px`;
    document.body.appendChild(f); setTimeout(() => f.remove(), 950);
  }
  let toastT;
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1600); }
  const CHEERS = ['Nice! Keep going 💪', 'You’re doing great!', 'Great rhythm! 🔥', 'Almost there!', 'Halfway there! 🎉'];
  function cheer() {
    const n = S.resp.length;
    if (n === Math.round(TOTAL_Q / 2)) return toast(CHEERS[4]);
    if (n && n % 6 === 0) toast(CHEERS[(n / 6) % 4]);
  }

  /* ===================== Intro de seção (trilha) ===================== */
  function sectionIntro(justFinished) {
    const sc = SECTIONS[S.sec];
    drawProgress();
    dock(false);
    if (S.done > 0 && S.done < unitsOf(sc)) return nextUnit();   // retomando no meio da seção
    const prev = SECTIONS[S.sec - 1];
    const count = sc.n ? `${sc.n} questões` : `${sc.sets} ${sc.key === 'L' ? 'áudios' : 'textos'} · ${sc.sets * avgSet(sc.key)} questões`;
    $('stage').innerHTML = `<section class="screen intro narrow">
      ${justFinished && prev ? `<div class="badge-pop">${IC.check} ${esc(prev.name)} complete! +${CFG.xpSection} XP</div>` : ''}
      <div class="path">${SECTIONS.map((x, i) => `${i ? `<span class="link ${i <= S.sec ? 'done' : ''}"></span>` : ''}<div class="node ${i < S.sec ? 'done' : i === S.sec ? 'cur' : ''}"><span class="dot">${i < S.sec ? IC.check : IC[x.key]}</span><span class="nm">${esc(x.name)}</span></div>`).join('')}</div>
      <span class="kicker">Part ${S.sec + 1} of ${SECTIONS.length}</span>
      <h1>${esc(sc.name)}</h1>
      <p class="sub">${esc(sc.pt)}</p>
      <div class="meta"><span>${count}</span><span>~${sc.min} min</span>${sc.key === 'L' ? '<span>🎧 Use fone de ouvido</span>' : ''}</div>
      <p class="tip">${esc(sc.tip)}</p>
      <button class="btn3d big" id="btnGo">${S.sec === 0 ? 'Start' : 'Let’s go'}</button>
    </section>`;
    $('btnGo').onclick = nextUnit;
    $('btnGo').focus();
    window.scrollTo(0, 0);
  }

  /* ===================== Seleção adaptativa ===================== */
  function nextUnit() {
    const sc = SECTIONS[S.sec];
    const t = theta();
    if (sc.n) {
      const aim = S.resp.length < 2 ? t - 0.4 : t;           // começa um pouco abaixo para dar confiança
      const pool = ITEMS.filter((it) => it.s === sc.key && !S.used.includes(it.id))
        .map((it) => ({ it, inf: info(aim, it.b) })).sort((x, y) => y.inf - x.inf);
      const k = Math.min(pool.length, 3);                       // controle de exposição
      return renderItem(pool[Math.floor(Math.random() * k)].it);
    }
    const pool = SETS.filter((st) => st.s === sc.key && !S.used.includes(st.id)).sort((x, y) => Math.abs(x.b - t) - Math.abs(y.b - t));
    return renderSet(pool[0]);
  }

  function afterUnit() {
    const sc = SECTIONS[S.sec];
    S.done += 1;
    if (S.done >= unitsOf(sc)) {
      S.sec += 1; S.done = 0;
      if (S.sec >= SECTIONS.length) { S.finished = true; save(); return showResult(); }
      addXP(CFG.xpSection, $('prog'));
      save();
      return sectionIntro(true);
    }
    save();
    drawProgress();
    cheer();
    nextUnit();
  }

  /* ===================== Questão única (Grammar / Vocabulary) ===================== */
  function shuffle(n) { const o = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
  const gapHtml = (q, fill) => esc(q).replace('___', `<span class="gap ${fill ? 'filled' : ''}">${fill ? esc(fill) : '&nbsp;'}</span>`);

  function renderItem(it) {
    const sc = SECTIONS[S.sec];
    const order = shuffle(it.opts.length);
    let sel = null;
    const t0 = Date.now();
    $('stage').innerHTML = `<section class="screen narrow">
      <span class="kicker">${IC[sc.key].replace('<svg', '<svg class="ic"')} ${esc(sc.name)}</span><span class="qnum">${S.done + 1} / ${sc.n}</span>
      <p class="q-prompt">Complete the sentence.</p>
      <p class="q-text" id="qText">${gapHtml(it.q)}</p>
      <div class="opts" role="radiogroup">${order.map((i, k) => `<button class="opt" role="radio" aria-checked="false" data-i="${i}"><span class="k">${'ABCD'[k]}</span><span>${esc(it.opts[i])}</span></button>`).join('')}</div>
    </section>`;
    const opts = [...document.querySelectorAll('.opt')];
    const pick = (el) => {
      opts.forEach((x) => { x.classList.toggle('sel', x === el); x.setAttribute('aria-checked', x === el ? 'true' : 'false'); });
      sel = +el.dataset.i;
      $('qText').innerHTML = gapHtml(it.q, it.opts[sel]);
      $('btnNext').disabled = false;
    };
    opts.forEach((el) => el.onclick = () => pick(el));
    keys = (e) => {
      const k = e.key.toUpperCase(); const n = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'ABCD'.indexOf(k);
      if (n >= 0 && opts[n]) pick(opts[n]);
      if (e.key === 'Enter' && sel !== null) submit();
    };
    const submit = () => { answer(it, sel, t0); addXP(CFG.xp); afterUnit(); };
    dock(true, '', submit, () => { answer(it, -1, t0); afterUnit(); });
    window.scrollTo(0, 0);
  }

  function answer(it, ans, t0, plays) {
    S.used.push(it.id);
    S.resp.push({ id: it.id, s: it.s, b: it.b, ok: ans === it.a, ans, ms: Date.now() - t0, plays: plays || 0 });
  }

  /* ===================== Conjunto (Listening / Reading) ===================== */
  let audio = null;
  function renderSet(st) {
    const sc = SECTIONS[S.sec];
    const t0 = Date.now();
    const ans = {};
    let plays = 0;
    const isL = st.s === 'L';
    const src = isL ? `<div class="player" id="player">
        <div class="player-row"><button class="play" id="btnPlay" aria-label="Play">${IC.play}</button>
        <div class="wave" id="wave">${Array.from({ length: 34 }, (_, i) => `<i style="height:${28 + Math.round(60 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)))}%"></i>`).join('')}</div></div>
        <div class="player-meta"><span class="left" id="plays"></span><span id="ptime">0:00</span></div>
      </div>`
      : `<div class="text-card ${st.kind || ''}">${st.head ? `<div class="hd">${st.head.map(([k, v]) => `<div>${k ? `<b>${esc(k)}:</b>` : ''}${esc(v)}</div>`).join('')}</div>` : ''}
        <div class="bd">${st.kind === 'article' ? `<h3>${esc(st.title)}</h3>` : ''}${st.txt.split('\n\n').map((p) => `<p>${esc(p).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>`).join('')}</div></div>`;
    $('stage').innerHTML = `<section class="screen">
      <span class="kicker">${IC[sc.key].replace('<svg', '<svg class="ic"')} ${esc(sc.name)}</span><span class="qnum">${isL ? 'Audio' : 'Text'} ${S.done + 1} / ${sc.sets}</span>
      <div class="set ${isL ? 'listening' : 'reading'}">
        <div class="src"><h2>${esc(isL ? st.title : 'Read: ' + st.title.charAt(0).toLowerCase() + st.title.slice(1))}</h2>
          <p class="intro-t">${esc(isL ? `${st.intro} Then answer the questions. You can listen ${T.maxPlays} times.` : 'Then answer the questions.')}</p>${src}</div>
        <div class="qs">${st.items.map((it, n) => {
          const order = shuffle(it.opts.length);
          return `<div class="qc" data-id="${it.id}"><div class="qh"><span class="n">${n + 1}</span><span>${esc(it.q)}</span></div>
            <div class="opts" role="radiogroup">${order.map((i, k) => `<button class="opt" role="radio" aria-checked="false" data-i="${i}"><span class="k">${'ABCD'[k]}</span><span>${esc(it.opts[i])}</span></button>`).join('')}</div>
            <div class="idk-row"><button class="idk-btn">Não sei</button></div></div>`;
        }).join('')}</div>
      </div></section>`;
    const upd = () => {
      const n = Object.keys(ans).length;
      $('btnNext').disabled = n < st.items.length;
      $('dockHint').textContent = n < st.items.length ? `${n} de ${st.items.length} respondidas` : 'Tudo respondido!';
    };
    document.querySelectorAll('.qc').forEach((qc) => {
      const id = qc.dataset.id;
      const os = [...qc.querySelectorAll('.opt')];
      const idk = qc.querySelector('.idk-btn');
      os.forEach((el) => el.onclick = () => {
        os.forEach((x) => { x.classList.toggle('sel', x === el); x.classList.remove('idk'); x.setAttribute('aria-checked', x === el ? 'true' : 'false'); });
        idk.classList.remove('on'); ans[id] = +el.dataset.i; qc.classList.add('ans'); upd();
      });
      idk.onclick = () => {
        os.forEach((x) => { x.classList.remove('sel'); x.classList.add('idk'); x.setAttribute('aria-checked', 'false'); });
        idk.classList.add('on'); ans[id] = -1; qc.classList.add('ans'); upd();
      };
    });
    if (isL) setupPlayer(st, () => plays, (v) => { plays = v; });
    keys = (e) => { if (e.key === 'Enter' && !$('btnNext').disabled) submit(); };
    const submit = () => {
      stopAudio();
      S.used.push(st.id);
      st.items.forEach((it) => answer(it, ans[it.id], t0, plays));
      addXP(CFG.xp * st.items.length);
      afterUnit();
    };
    dock(true, `0 de ${st.items.length} respondidas`, submit, null);
    upd();
    window.scrollTo(0, 0);
  }

  function setupPlayer(st, getPlays, setPlays) {
    stopAudio();
    audio = new Audio(st.audio);
    audio.preload = 'auto';
    const btn = $('btnPlay'), bars = [...document.querySelectorAll('#wave i')];
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const meta = () => {
      const left = T.maxPlays - getPlays();
      $('plays').innerHTML = audio.paused && audio.currentTime === 0
        ? (left > 0 ? `<b>${left}</b> ${left === 1 ? 'play left' : 'plays left'}` : 'No plays left')
        : `Playing… (${getPlays()} of ${T.maxPlays})`;
      btn.disabled = audio.paused && audio.currentTime === 0 && left <= 0;
    };
    btn.onclick = () => {
      if (!audio.paused) { audio.pause(); return; }
      if (audio.currentTime === 0) { if (getPlays() >= T.maxPlays) return; setPlays(getPlays() + 1); }
      audio.play().catch(() => toast('Toque de novo para ouvir.'));
    };
    audio.onplay = () => { $('player').classList.add('playing'); btn.innerHTML = IC.pause; meta(); };
    audio.onpause = () => { $('player').classList.remove('playing'); btn.innerHTML = IC.play; meta(); };
    audio.ontimeupdate = () => {
      const f = audio.duration ? audio.currentTime / audio.duration : 0;
      bars.forEach((b, i) => b.classList.toggle('on', i / bars.length < f));
      $('ptime').textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration || 0)}`;
    };
    audio.onended = () => { audio.currentTime = 0; bars.forEach((b) => b.classList.remove('on')); meta(); };
    audio.onloadedmetadata = () => { $('ptime').textContent = `0:00 / ${fmt(audio.duration)}`; };
    meta();
  }
  function stopAudio() { if (audio) { audio.pause(); audio.src = ''; audio = null; } }

  /* ===================== Rodapé fixo ===================== */
  let keys = null;
  document.addEventListener('keydown', (e) => { if (keys && !e.target.matches('input,textarea')) keys(e); });
  function dock(on, hint, onNext, onSkip) {
    $('dock').classList.toggle('hidden', !on);
    if (!on) { keys = null; return; }
    $('btnNext').disabled = true;
    $('btnNext').textContent = 'Continue';
    $('dockHint').textContent = hint || '';
    $('btnNext').onclick = onNext;
    $('btnSkip').onclick = onSkip;
    $('btnSkip').style.visibility = onSkip ? '' : 'hidden';
  }

  /* ===================== Resultado ===================== */
  function summary() {
    const e = eap(S.resp), t = e.theta, bi = bandOf(t), B = T.bands[bi];
    const probs = T.bands.map((b) => +e.w.reduce((a, x, i) => a + (GRID[i] >= b.lo && GRID[i] < b.hi ? x : 0), 0).toFixed(3));
    let pos = '';
    if (B.lo > -99 && B.hi < 99) { const f = (t - B.lo) / (B.hi - B.lo); pos = f < 0.34 ? 'início do livro' : f < 0.67 ? 'meio do livro' : 'final do livro'; }
    else if (B.lo <= -99) pos = 'início do livro';
    const skills = {};
    ['L', 'G', 'V', 'R'].forEach((k) => { const rs = S.resp.filter((r) => r.s === k); skills[k] = { n: rs.length, ok: rs.filter((r) => r.ok).length }; });
    return {
      test: T.id, version: T.version,
      studentName: S.student.name, parentName: S.student.parent || '', phone: S.student.phone, consentimentoLGPD: true,
      selfLevel: S.student.self,
      theta: +t.toFixed(3), se: +e.se.toFixed(3), bandIndex: bi, band: B.book, cefr: B.cefr, position: pos, probs, skills,
      nItems: S.resp.length, nCorrect: S.resp.filter((r) => r.ok).length, durationMs: Math.round(S.resp.reduce((a, r) => a + Math.min(r.ms, 15 * 60000), 0)),
      responses: S.resp.map((r) => ({ id: r.id, s: r.s, b: r.b, ok: r.ok, ans: r.ans, plays: r.plays, ms: r.ms, q: String(byId[r.id]?.q || '').replace(/\n/g, ' ').slice(0, 90) })),
    };
  }

  function showResult() {
    dock(false); stopAudio();
    const R = summary(), B = T.bands[R.bandIndex];
    const pct = (k) => R.skills[k].n ? Math.round(R.skills[k].ok / R.skills[k].n * 100) : null;
    const mins = Math.max(1, Math.round(R.durationMs / 60000));
    const first = S.student.name.split(' ')[0];
    $('prog').innerHTML = SECTIONS.map((sc) => `<div class="ps done"><div class="pt"><i style="width:100%"></i></div><span class="pn">${sc.name}</span></div>`).join('');
    $('stage').innerHTML = `<section class="screen res">
      <div class="trophy">${IC.trophy}</div>
      <h1>Well done, ${esc(first)}!</h1>
      <p class="sub">Você terminou o teste de nivelamento.</p>
      <div class="level-card">
        <div class="lbl">Your English level · CEFR</div>
        <div class="level-name" style="color:${B.ink}">${esc(B.cefr)} · ${esc(B.name)}</div>
        <p class="level-desc">${R.bandIndex === T.bands.length - 1 ? 'Você foi além do que este teste mede. Vamos marcar uma conversa para confirmar o seu nível.' : 'Nível estimado pelo teste. A SpeakUp confirma a turma ideal com você.'}</p>
        <div class="trail"><span class="fillbar" id="fillbar"></span>
          ${T.bands.map((b, i) => `<div class="medal ${i <= R.bandIndex ? 'got' : ''} ${i === R.bandIndex ? 'me' : ''}" style="color:${b.ink}">
            ${i === R.bandIndex ? '<span class="you">You</span>' : ''}<span class="m" style="${i <= R.bandIndex ? `background:${b.fill};color:${b.on}` : ''}">${esc(b.cefr)}</span><span class="t">${esc(b.name)}</span></div>`).join('')}
        </div>
      </div>
      <div class="stats">
        <div class="stat"><div class="v">⚡ ${S.xp}</div><div class="l">XP</div></div>
        <div class="stat"><div class="v">${R.nItems}</div><div class="l">questões</div></div>
        <div class="stat"><div class="v">${mins} min</div><div class="l">tempo</div></div>
      </div>
      <div class="skills"><div class="lbl" style="margin-bottom:4px">Seu desempenho por habilidade</div>
        ${SECTIONS.map((sc) => `<div class="skill"><span class="nm">${esc(sc.name)}</span><span class="tr"><i data-w="${pct(sc.key) ?? 0}"></i></span><span class="pc">${pct(sc.key) ?? '—'}%</span></div>`).join('')}
      </div>
      <div class="sent" id="sent"></div>
    </section>`;
    window.scrollTo(0, 0);
    requestAnimationFrame(() => setTimeout(() => {
      const n = T.bands.length - 1;
      $('fillbar').style.width = `calc(${(R.bandIndex / n) * 100}% - ${(R.bandIndex / n) * 44}px)`;
      document.querySelectorAll('.skill .tr i').forEach((i) => { i.style.width = `${i.dataset.w}%`; });
    }, 60));
    confetti();
    send(R);
  }

  function confetti() {
    const c = document.createElement('div'); c.className = 'confetti';
    const cols = ['#0e48fe', '#ffae1e', '#f30961', '#16a34a', '#fc6e1f', '#0a2fab'];
    c.innerHTML = Array.from({ length: 90 }, () => `<i style="left:${Math.random() * 100}%;background:${cols[Math.floor(Math.random() * cols.length)]};animation-duration:${2 + Math.random() * 2.5}s;animation-delay:${Math.random() * 0.8}s;transform:rotate(${Math.random() * 360}deg)"></i>`).join('');
    document.body.appendChild(c); setTimeout(() => c.remove(), 5500);
  }

  /* ---------- Envio para o gestão ---------- */
  let sendTimer;
  function send(R) {
    const box = $('sent');
    if (!EMBED) { box.innerHTML = 'Prévia: abra o teste pelo link da SpeakUp para o resultado ser enviado.'; return; }
    if (S.sent) { box.className = 'sent ok'; box.innerHTML = '<b>Resultado enviado!</b> A SpeakUp vai falar com você pelo WhatsApp para indicar a turma ideal.'; return; }
    box.className = 'sent'; box.textContent = 'Enviando o seu resultado para a SpeakUp…';
    window.parent.postMessage({ type: 'su-placement-result', payload: R || summary() }, window.location.origin);
    clearTimeout(sendTimer);
    sendTimer = setTimeout(() => { if (!S.sent) fail(); }, 15000);
  }
  function fail() {
    const box = $('sent');
    box.className = 'sent err';
    box.innerHTML = 'Não conseguimos enviar o resultado. Verifique a internet e tente de novo.<br><button class="btn3d" id="btnRetry">Tentar de novo</button>';
    $('btnRetry').onclick = () => send();
  }
  window.addEventListener('message', (ev) => {
    if (ev.origin !== window.location.origin || !ev.data || ev.data.type !== 'su-placement-saved') return;
    clearTimeout(sendTimer);
    if (ev.data.ok) { S.sent = true; save(); send(); } else fail();
  });

  initLanding();
})();
