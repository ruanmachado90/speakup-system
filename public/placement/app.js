/* =====================================================================
   SpeakUp · Placement Test (tela do aluno, comum a Adults / Teens)
   Banco e faixas: tests/<id>.js (window.PT_TEST). Regras: engine.js.
   O teste é por etapas: cada etapa tem questões de alguns níveis; quem vai
   bem desbloqueia a próxima (mais difícil). Sem correção na tela (é
   nivelamento). XP = 10 por questão respondida (inclusive "Não sei") e 50
   por etapa desbloqueada; não depende de acertar e não entra no resultado.
   O resultado vai para o gestão por postMessage (página /placement/<id>).
   ===================================================================== */
(function () {
  'use strict';
  const T = window.PT_TEST;
  const E = window.PTEngine.create(T);
  const XP = { item: 10, stage: 50 };
  const KEY = 'su_pt_' + T.id + '_v' + T.version;
  const EMBED = window.parent !== window;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const SEC = Object.fromEntries(T.sections.map((s) => [s.key, s]));
  const NSTAGES = T.stages.length;
  const MAX_UNIT_MS = 10 * 60000;                   // tempo ativo: cada tela conta no máximo 10 min

  /* ---------- Estado (salvo no aparelho para continuar depois) ---------- */
  let S = fresh();
  function fresh() { return { v: 2, student: null, es: null, cur: null, xp: 0, activeMs: 0, finished: false, sent: false, started: Date.now(), ended: 0 }; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* modo privado */ } };
  const load = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && o.v === 2 ? o : null; } catch (e) { return null; } };

  /* ---------- WhatsApp brasileiro ---------- */
  const DDD = new Set('11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99'.split(' '));
  function phoneError(raw) {
    let d = String(raw).replace(/\D/g, '');
    if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
    if (d.length !== 10 && d.length !== 11) return 'Digite o WhatsApp com DDD, por exemplo (32) 99999-9999.';
    if (!DDD.has(d.slice(0, 2))) return 'Esse DDD não existe. Confira o número.';
    if (d.length === 11 && d[2] !== '9') return 'Celular com 11 dígitos começa com 9 depois do DDD.';
    if (d.length === 10 && !/[2-5]/.test(d[2])) return 'Faltou o 9 do celular? Confira o número.';
    if (/^(\d)\1+$/.test(d.slice(2))) return 'Confira o número do WhatsApp.';
    return '';
  }

  /* ---------- Ícones ---------- */
  const IC = {
    G: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h7M4 12h10M4 17h6"/><path d="M15 15l2 2 4-4"/></svg>',
    V: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h11a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3z"/><path d="M8 10h6M8 14h4"/></svg>',
    L: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="5" height="7" rx="2"/><rect x="16" y="14" width="5" height="7" rx="2"/></svg>',
    R: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    unlock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 3h10v2h3a1 1 0 0 1 1 1v2a5 5 0 0 1-4.6 5A5 5 0 0 1 13 16.9V19h3v2H8v-2h3v-2.1A5 5 0 0 1 7.6 13 5 5 0 0 1 3 8V6a1 1 0 0 1 1-1h3zm0 4H5v1a3 3 0 0 0 2 2.8zm10 0v3.8A3 3 0 0 0 19 8V7z"/></svg>',
  };
  const stageLen = (k) => T.stages[k].plan.reduce((a, p) => a + (p.length > 1 ? 2 : 1), 0);

  /* ===================== Página inicial ===================== */
  function initLanding() {
    document.title = `SpeakUp ${T.audience} · ${T.title}`;
    $('lpSite').textContent = `${T.audience} · ${T.title}`;
    $('lpEyebrow').textContent = T.landing.eyebrow;
    $('lpH1').innerHTML = T.landing.h1;
    $('lpLead').textContent = T.landing.lead;
    $('lpLevels').textContent = T.levels.join(' · ');
    const minQ = stageLen(0), maxQ = T.maxItems;
    $('lpFacts').innerHTML = `<li><b>${minQ}–${maxQ}</b> questões</li><li><b>10–30</b> min, conforme o nível</li><li>${NSTAGES} etapas</li>`;
    $('lpTime').textContent = 'Leva de 10 a 30 minutos: quem vai bem desbloqueia mais etapas. Faça num lugar tranquilo, com fone de ouvido.';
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
    if (old && old.student && !old.finished && Date.now() - old.started < 3 * 864e5 && old.es && old.es.resp.length) {
      $('resumeBox').classList.remove('hidden');
      $('resumeTxt').textContent = `${old.student.name.split(' ')[0]}, você já respondeu ${old.es.resp.length} questões.`;
      $('btnResume').onclick = () => { S = old; enterApp(); nextUnit(); };
      $('btnDiscard').onclick = () => { localStorage.removeItem(KEY); $('resumeBox').classList.add('hidden'); };
    } else if (old && old.finished && old.student && !old.sent && EMBED) {
      S = old; enterApp(); showResult();                 // terminou mas o envio falhou: tenta de novo
    }
  }

  function start() {
    const name = $('fName').value.trim().replace(/\s+/g, ' ');
    const parent = T.askParent ? $('fParent').value.trim() : '';
    const phone = $('fPhone').value.trim();
    const selfEl = $('fSelf').querySelector('[aria-checked="true"]');
    const err = name.length < 3 || !name.includes(' ') ? 'Digite o seu nome completo (nome e sobrenome).'
      : T.askParent && parent.length < 3 ? 'Digite o nome do responsável.'
      : phoneError(phone)
      || (!selfEl ? 'Escolha como está o seu inglês hoje.'
      : !$('fConsent').checked ? 'Marque a autorização de contato para continuar.' : '');
    $('fErr').textContent = err;
    if (err) return;
    const self = T.selfLevels[+selfEl.dataset.i];
    S = fresh();
    S.student = { name, parent, phone, self: self.label };
    S.es = E.fresh(self.start);
    save();
    enterApp();
    stageIntro(false);
  }

  function enterApp() {
    document.body.classList.remove('on-lp');
    window.scrollTo(0, 0);
    $('xpN').textContent = S.xp;
    drawProgress();
  }

  /* ===================== Progresso / XP ===================== */
  function drawProgress(final) {
    const es = S.es;
    $('prog').innerHTML = T.stages.map((st, k) => {
      const done = final ? k <= es.stage : k < es.stage;
      const cur = !final && k === es.stage;
      const pct = done ? 100 : cur ? Math.round(Math.min(1, es.slot / st.plan.length) * 100) : 0;
      const locked = !done && !cur;
      return `<div class="ps ${done ? 'done' : cur ? 'cur' : 'locked'}"><div class="pt"><i style="width:${pct}%"></i></div><span class="pn">${locked ? IC.lock : ''}${esc(st.name)}</span></div>`;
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
  const CHEERS = ['Nice! Keep going 💪', 'You’re doing great!', 'Great rhythm! 🔥', 'Keep it up! ⭐'];
  function cheer() { const n = S.es.resp.length; if (n && n % 6 === 0) toast(CHEERS[(n / 6) % 4]); }

  /* ===================== Intro de etapa (trilha) ===================== */
  function stageIntro(unlocked) {
    const k = S.es.stage, st = T.stages[k];
    drawProgress();
    dock(false);
    const prev = T.stages[k - 1];
    $('stage').innerHTML = `<section class="screen intro narrow">
      ${unlocked && prev ? `<div class="badge-pop">${IC.unlock} ${esc(prev.name)} concluída! ${esc(st.name)} desbloqueada · +${XP.stage} XP</div>` : ''}
      <div class="path">${T.stages.map((x, i) => `${i ? `<span class="link ${i <= k ? 'done' : ''}"></span>` : ''}<div class="node ${i < k ? 'done' : i === k ? 'cur' : 'locked'}"><span class="dot">${i < k ? IC.check : i === k ? IC.star : IC.lock}</span><span class="nm">${esc(x.name)}</span><span class="lv">${esc(x.levels)}</span></div>`).join('')}</div>
      <span class="kicker">${esc(st.name)} de ${NSTAGES}</span>
      <h1>${k === 0 ? 'Let’s start!' : k === NSTAGES - 1 ? 'Final stage!' : 'Level up!'}</h1>
      <p class="sub">Questões de nível ${esc(st.levels)}</p>
      <div class="meta"><span>~${stageLen(k)} questões</span><span>${IC.G.replace('<svg', '<svg class="mi"')} Grammar</span><span>${IC.V.replace('<svg', '<svg class="mi"')} Vocabulary</span><span>${IC.L.replace('<svg', '<svg class="mi"')} Listening</span><span>${IC.R.replace('<svg', '<svg class="mi"')} Reading</span></div>
      <p class="tip">${k === 0
        ? 'As questões ficam mais difíceis quando você acerta e mais fáceis quando erra. Se não souber, toque em <b>Não sei</b>: é melhor do que chutar.'
        : 'Você foi bem e desbloqueou questões mais difíceis. Errar aqui é normal: é assim que o teste encontra o seu nível.'}</p>
      <button class="btn3d big" id="btnGo">${k === 0 ? 'Start' : 'Let’s go'}</button>
    </section>`;
    $('btnGo').onclick = nextUnit;
    $('btnGo').focus();
    window.scrollTo(0, 0);
  }

  /* ===================== Próxima unidade ===================== */
  function nextUnit() {
    drawProgress();
    let u = null;
    if (S.cur) {                                            // retomando: mostra a mesma tela
      u = S.cur.type === 'item' ? { type: 'item', item: E.byId[S.cur.id] }
        : { type: 'set', set: E.SETS.find((x) => x.id === S.cur.set), items: S.cur.items.map((id) => E.byId[id]) };
      if (!u.item && !(u.set && u.items.every(Boolean))) u = null;
    }
    if (!u) u = E.next(S.es);
    if (!u) { S.es.done = true; return finish(); }
    S.cur = u.type === 'item' ? { type: 'item', id: u.item.id } : { type: 'set', set: u.set.id, items: u.items.map((x) => x.id) };
    save();
    return u.type === 'item' ? renderItem(u.item) : renderSet(u.set, u.items);
  }

  function afterUnit(t0) {
    S.activeMs += Math.min(Date.now() - t0, MAX_UNIT_MS);
    S.cur = null;
    const r = E.advance(S.es);
    save();
    if (r === 'end') return finish();
    if (r === 'stage') { addXP(XP.stage, $('prog')); save(); return stageIntro(true); }
    cheer();
    nextUnit();
  }

  function finish() { S.finished = true; S.ended = Date.now(); save(); showResult(); }

  /* ===================== Questão única (Grammar / Vocabulary) ===================== */
  function shuffle(n) { const o = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
  const gapHtml = (q, fill) => esc(q).replace('___', `<span class="gap ${fill ? 'filled' : ''}">${fill ? esc(fill) : '&nbsp;'}</span>`);
  const kicker = (k) => `<span class="kicker">${IC[k].replace('<svg', '<svg class="ic"')} ${esc(SEC[k].name)}</span><span class="qnum">Question ${S.es.resp.length + 1}</span>`;

  function renderItem(it) {
    const order = shuffle(it.opts.length);
    let sel = null;
    const t0 = Date.now();
    $('stage').innerHTML = `<section class="screen narrow">
      ${kicker(it.skill)}
      <p class="q-prompt">${it.q.includes('___') ? 'Complete the sentence.' : 'Choose the best answer.'}</p>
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
    const submit = () => { E.answer(S.es, it, sel, { ms: Date.now() - t0 }); addXP(XP.item); afterUnit(t0); };
    const skip = () => { E.answer(S.es, it, -1, { ms: Date.now() - t0 }); addXP(XP.item, $('btnSkip')); afterUnit(t0); };
    dock(true, '', submit, skip);
    window.scrollTo(0, 0);
  }

  /* ===================== Conjunto (Listening / Reading) ===================== */
  let audio = null;
  function renderSet(st, items) {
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
      ${kicker(st.s)}
      <div class="set ${isL ? 'listening' : 'reading'}">
        <div class="src"><h2>${esc(isL ? st.title : 'Read: ' + st.title.charAt(0).toLowerCase() + st.title.slice(1))}</h2>
          <p class="intro-t">${esc(isL ? `${st.intro || 'Listen.'} Then answer the questions. You can listen ${T.maxPlays} times.` : 'Then answer the questions.')}</p>${src}</div>
        <div class="qs">${items.map((it, n) => {
          const order = shuffle(it.opts.length);
          return `<div class="qc" data-id="${it.id}"><div class="qh"><span class="n">${n + 1}</span><span>${esc(it.q)}</span></div>
            <div class="opts" role="radiogroup">${order.map((i, k) => `<button class="opt" role="radio" aria-checked="false" data-i="${i}"><span class="k">${'ABCD'[k]}</span><span>${esc(it.opts[i])}</span></button>`).join('')}</div>
            <div class="idk-row"><button class="idk-btn">Não sei</button></div></div>`;
        }).join('')}</div>
      </div></section>`;
    const upd = () => {
      const n = Object.keys(ans).length;
      $('btnNext').disabled = n < items.length;
      $('dockHint').textContent = n < items.length ? `${n} de ${items.length} respondidas` : 'Tudo respondido!';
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
      E.markSet(S.es, st);
      items.forEach((it) => E.answer(S.es, it, ans[it.id], isL ? { plays } : null));
      addXP(XP.item * items.length);
      afterUnit(t0);
    };
    dock(true, `0 de ${items.length} respondidas`, submit, null);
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
    const c = E.classify(S.es);
    const B = T.bands[c.index];
    const resp = S.es.resp;
    const skills = {};
    ['L', 'G', 'V', 'R'].forEach((k) => { const rs = resp.filter((r) => r.s === k); skills[k] = { n: rs.length, ok: rs.filter((r) => r.ok).length }; });
    const levelStats = {};
    T.levels.forEach((l) => { if (c.levelStats[l].n) levelStats[l] = c.levelStats[l]; });
    return {
      test: T.id, version: T.version,
      studentName: S.student.name, parentName: S.student.parent || '', phone: S.student.phone, consentimentoLGPD: true,
      selfLevel: S.student.self, startLevel: S.es.startLevel,
      bandIndex: c.index, band: B.book, cefr: B.cefr,
      stage: c.stage + 1, stageAcc: c.stageAcc.map((x) => (x == null ? 0 : x)), ceiling: c.ceiling,
      confidence: c.confidence.value, confNear: c.confidence.near, confFactors: c.confidence.factors,
      levelStats, theta: c.theta, probs: c.probs, rule60: c.rule60, skills,
      nItems: resp.length, nCorrect: resp.filter((r) => r.ok).length,
      durationMs: Math.round(S.activeMs), elapsedMs: Math.max(0, (S.ended || Date.now()) - S.started),
      responses: resp.map((r) => ({ id: r.id, s: r.s, lv: r.lv, st: r.stage + 1, ok: r.ok, ans: r.ans ?? -1, plays: r.plays || 0, q: String(E.byId[r.id]?.q || '').replace(/\n/g, ' ').slice(0, 90) })),
    };
  }

  function showResult() {
    dock(false); stopAudio();
    const R = summary(), B = T.bands[R.bandIndex];
    const mins = Math.max(1, Math.round(R.durationMs / 60000));
    const first = S.student.name.split(' ')[0];
    drawProgress(true);
    const n = T.bands.length - 1;
    $('stage').innerHTML = `<section class="screen res">
      <div class="trophy">${IC.trophy}</div>
      <h1>Well done, ${esc(first)}!</h1>
      <p class="sub">Você terminou o teste de nivelamento.</p>
      <div class="level-card">
        <div class="lbl">Your English level · CEFR</div>
        <div class="level-name" style="color:${B.ink}">${esc(B.cefr)}${R.ceiling ? ' ou acima' : ''} · ${esc(B.name)}</div>
        <p class="level-course">Curso indicado: <b>${esc(B.book)}</b></p>
        <p class="level-desc">${R.ceiling
          ? 'Você acertou quase tudo, até as questões mais difíceis do teste. O seu nível pode ser ainda mais alto: vamos marcar uma conversa em inglês para confirmar.'
          : 'Nível estimado pelas suas respostas. A SpeakUp confirma a turma ideal com você.'}</p>
        <div class="trail"><span class="fillbar" id="fillbar"></span>
          ${T.bands.map((b, i) => `<div class="medal ${i <= R.bandIndex ? 'got' : ''} ${i === R.bandIndex ? 'me' : ''}" style="color:${b.ink}">
            ${i === R.bandIndex ? '<span class="you">You</span>' : ''}<span class="m" style="${i <= R.bandIndex ? `background:${b.fill};color:${b.on}` : ''}">${esc(b.cefr)}</span><span class="t">${esc(b.name)}</span></div>`).join('')}
        </div>
      </div>
      <div class="stats">
        <div class="stat"><div class="v">${R.stage} de ${NSTAGES}</div><div class="l">etapas</div></div>
        <div class="stat"><div class="v">${R.nCorrect}/${R.nItems}</div><div class="l">acertos</div></div>
        <div class="stat"><div class="v">${mins} min</div><div class="l">tempo</div></div>
      </div>
      <div class="skills"><div class="lbl" style="margin-bottom:4px">Seu desempenho por habilidade</div>
        ${T.sections.filter((sc) => R.skills[sc.key].n).map((sc) => {
          const x = R.skills[sc.key], p = Math.round(x.ok / x.n * 100);
          return `<div class="skill"><span class="nm">${esc(sc.name)}</span><span class="tr"><i data-w="${p}"></i></span><span class="pc">${x.ok} de ${x.n}</span></div>`;
        }).join('')}
        <p class="skills-note">As etapas mais altas têm questões mais difíceis, então errar algumas é normal.</p>
      </div>
      <div class="sent" id="sent"></div>
    </section>`;
    window.scrollTo(0, 0);
    requestAnimationFrame(() => setTimeout(() => {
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

  window.PT_APP = { phoneError };                       // usado nos testes
  initLanding();
})();
