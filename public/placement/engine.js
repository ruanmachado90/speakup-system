/* =====================================================================
   SpeakUp · Placement Adults — motor por etapas (sem DOM).
   Usado pela página (app.js) e pela simulação (scripts/placement-simular.cjs).

   Regras (especificação "Placement Adults — Especificação adaptativa"):
   • A autoavaliação só escolhe o nível onde a Etapa 1 começa.
   • Etapas com portão: Etapa 1 (A1–B1) precisa de 60% para abrir a Etapa 2
     (B1–B2), que precisa do portão dela (~80%) para abrir a Etapa 3 (B2–C1).
   • Dentro da etapa: 3 acertos seguidos sobem um nível, 2 erros descem.
   • Cada etapa tem um roteiro de habilidades (G, V, L2 = 2 perguntas de um
     áudio, R2 = 2 perguntas de um texto), para o resultado por habilidade
     continuar comparável. Nunca repete questão.
   • Para quando: não passou no portão, acabou a Etapa 3, 30 questões, ou
     6 questões seguidas no mesmo nível com no máximo 1 acerto.
   • Nível final = o que melhor explica todas as respostas, dentro dos níveis
     possíveis da etapa alcançada (ver classify). Teto: >90% na última etapa.
   ===================================================================== */
(function (root) {
  'use strict';

  function create(T, rnd) {
    const R = rnd || Math.random;
    const LV = T.levels;
    const li = (l) => LV.indexOf(l);
    const keyed = (it) => Number.isInteger(it.a) && it.active !== false;
    const ITEMS = T.items.filter(keyed);
    const SETS = T.sets
      .map((s) => ({ ...s, items: s.items.filter(keyed).map((it) => ({ ...it, skill: s.s, set: s.id })) }))
      .filter((s) => s.items.length >= 2 && s.active !== false);
    const byId = {};
    ITEMS.forEach((it) => { byId[it.id] = it; });
    SETS.forEach((s) => s.items.forEach((it) => { byId[it.id] = it; }));

    function fresh(startLevel) {
      const st = T.stages[0];
      const lvl = Math.min(li(st.max), Math.max(li(st.min), li(startLevel)));
      return { stage: 0, slot: 0, lvl, up: 0, down: 0, resp: [], used: [], startLevel, done: false, passed: [], stageAcc: [] };
    }

    /* ---------- escolha da próxima unidade ---------- */
    function near(pool, lvl, lo, hi, strict) {
      // mesmo nível; senão o mais perto dentro da etapa (abaixo primeiro), depois fora dela
      for (let d = 0; d <= LV.length; d++) {
        for (const k of [lvl - d, lvl + d]) {
          if (k < 0 || k >= LV.length) continue;
          const inRange = k >= lo && k <= hi;
          if (d > 0 && !inRange && (strict || d <= hi - lo)) continue;
          const c = pool.filter((x) => li(x.level) === k);
          if (c.length) return c;
        }
      }
      return [];
    }

    function next(S) {
      if (S.done) return null;
      const st = T.stages[S.stage];
      const lo = li(st.min), hi = li(st.max);
      let kind = st.plan[S.slot];
      if (kind === 'L2' || kind === 'R2') {
        const sk = kind[0];
        const pool = SETS.filter((s) => s.s === sk && !S.used.includes(s.id));
        const cands = near(pool, S.lvl, lo, hi, true);    // áudio/texto só do nível da etapa
        if (cands.length) {
          const set = cands[Math.floor(R() * cands.length)];
          // as 2 perguntas do conjunto mais perto do nível atual (mantém a ordem do áudio/texto)
          const pick = set.items.map((it, i) => ({ it, i, d: Math.abs(li(it.level) - S.lvl) + R() * 0.01 }))
            .sort((a, b) => a.d - b.d).slice(0, 2).sort((a, b) => a.i - b.i).map((x) => x.it);
          return { type: 'set', set, items: pick };
        }
        kind = S.slot % 2 ? 'V' : 'G';                     // sem áudio/texto disponível: troca por G/V
      }
      const pool = ITEMS.filter((it) => it.skill === kind && !S.used.includes(it.id));
      const cands = near(pool, S.lvl, lo, hi);
      const alt = cands.length ? cands : near(ITEMS.filter((it) => !S.used.includes(it.id)), S.lvl, lo, hi);
      if (!alt.length) { S.done = true; return null; }
      return { type: 'item', item: alt[Math.floor(R() * alt.length)] };
    }

    /* ---------- registro da resposta e ajuste de nível ---------- */
    function answer(S, it, ans, extra) {
      const ok = ans === it.a;
      S.used.push(it.id);
      S.resp.push({ id: it.id, s: it.skill, lv: it.level, stage: S.stage, ok, ans, ...(extra || {}) });
      const st = T.stages[S.stage];
      if (ok) { S.up += 1; S.down = 0; } else { S.down += 1; S.up = 0; }
      if (S.up >= 3) { S.lvl = Math.min(li(st.max), S.lvl + 1); S.up = 0; }
      if (S.down >= 2) { S.lvl = Math.max(li(st.min), S.lvl - 1); S.down = 0; }
    }
    function markSet(S, set) { S.used.push(set.id); }

    /** Fecha a unidade: avança no roteiro e decide portão/parada. Devolve 'next' | 'stage' | 'end'. */
    function advance(S) {
      const st = T.stages[S.stage];
      S.slot += 1;
      const rs = S.resp.filter((r) => r.stage === S.stage);
      const last6 = rs.slice(-6);
      const stuck = last6.length === 6 && last6.every((r) => r.lv === last6[0].lv) && last6.filter((r) => r.ok).length <= 1;
      if (S.resp.length >= T.maxItems) { closeStage(S, rs); S.done = true; return 'end'; }
      if (S.slot < st.plan.length && !stuck) return 'next';
      const acc = closeStage(S, rs);
      const nx = T.stages[S.stage + 1];
      if (!nx || acc < st.gate || stuck) { S.done = true; return 'end'; }
      S.passed.push(S.stage);
      S.stage += 1; S.slot = 0; S.up = 0; S.down = 0;
      S.lvl = li(nx.start || nx.min);
      return 'stage';
    }
    function closeStage(S, rs) {
      const acc = rs.length ? rs.filter((r) => r.ok).length / rs.length : 0;
      S.stageAcc[S.stage] = +acc.toFixed(3);
      return acc;
    }

    /* ---------- classificação ---------- */
    function levelStats(resp) {
      const m = {};
      LV.forEach((l) => { m[l] = { n: 0, ok: 0 }; });
      resp.forEach((r) => { m[r.lv].n += 1; if (r.ok) m[r.lv].ok += 1; });
      return m;
    }

    /* Estimativa: cada nível tem uma dificuldade (T.scale.b) e o nível final é o
       que melhor explica TODAS as respostas (acertos e erros), limitado aos níveis
       possíveis da etapa onde o aluno terminou. Na simulação, isso acerta o nível
       exato mais vezes que só "o mais alto com 60%" (que fica na tabela do painel). */
    const SC = T.scale;
    const GRID = []; for (let t = -3.5; t <= 3.501; t += 0.05) GRID.push(t);
    const P = (t, b) => SC.c + (1 - SC.c) / (1 + Math.exp(-SC.a * (t - b)));
    function posterior(resp) {
      let w = GRID.map((t) => Math.exp(-0.5 * ((t - SC.mu) / SC.sd) ** 2));
      resp.forEach((r) => { const b = SC.b[r.lv]; w = w.map((x, i) => { const p = P(GRID[i], b); return x * (r.ok ? p : 1 - p); }); });
      const tot = w.reduce((x, y) => x + y, 0) || 1;
      return w.map((x) => x / tot);
    }
    const cut = (k) => (k === 0 ? -99 : SC.b[LV[k]] - 0.08);           // a partir daqui o aluno acerta 60% do nível k
    const levelOf = (t) => { let k = 0; LV.forEach((l, i) => { if (t >= cut(i)) k = i; }); return k; };

    function classify(S) {
      const stg = S.stage;
      const st = T.stages[stg];
      const ls = levelStats(S.resp);
      const w = posterior(S.resp);
      const theta = w.reduce((a, x, i) => a + x * GRID[i], 0);
      const probs = LV.map((l, k) => w.reduce((a, x, i) => a + (levelOf(GRID[i]) === k ? x : 0), 0));
      const [lo, hi] = st.result.map(li);
      let fin = Math.min(hi, Math.max(lo, levelOf(theta)));
      const lastAcc = S.stageAcc[stg] ?? 0;
      const ceiling = !!st.ceiling && lastAcc > st.ceiling;
      if (ceiling) fin = hi;
      let rule60 = lo;                                   // referência: o mais alto com 2+ questões e 60%
      for (let k = hi; k >= lo; k--) { const x = ls[LV[k]]; if (x.n >= 2 && x.ok / x.n >= 0.6) { rule60 = k; break; } }
      return {
        level: LV[fin], index: fin, stage: stg, ceiling, levelStats: ls, stageAcc: S.stageAcc.slice(), passed: S.passed.slice(),
        theta: +theta.toFixed(3), probs: probs.map((x) => +x.toFixed(3)), rule60: LV[rule60],
        confidence: confidence(S, fin, ls, probs, ceiling),
      };
    }

    /* Confiança = probabilidade calculada de o nível estar certo (nunca fixa),
       com os motivos que a explicam. */
    function confidence(S, fin, ls, probs, ceiling) {
      const f = [];
      const exact = ceiling ? probs.slice(fin).reduce((a, x) => a + x, 0) : probs[fin];
      const near = (probs[fin - 1] || 0) + probs[fin] + (ceiling ? probs.slice(fin + 1).reduce((a, x) => a + x, 0) : (probs[fin + 1] || 0));
      const here = ls[LV[fin]];
      f.push(`${S.resp.length} questões respondidas, ${here.n} do nível ${LV[fin]}${here.n ? ` (${here.ok} certas)` : ''}`);
      const above = LV[fin + 1] && ls[LV[fin + 1]];
      if (above && !ceiling) f.push(above.n ? `no nível de cima (${LV[fin + 1]}) acertou ${above.ok} de ${above.n}` : `não chegou a ver questões de ${LV[fin + 1]}`);
      const sg = T.stages[S.stage];
      const acc = S.stageAcc[S.stage];
      if (sg.gate && acc != null && Math.abs(acc - sg.gate) <= 0.07) f.push(`ficou perto do portão da ${sg.name} (${Math.round(acc * 100)}%)`);
      const pv = S.stage > 0 ? S.stageAcc[S.stage - 1] : null;
      if (pv != null && Math.abs(pv - T.stages[S.stage - 1].gate) <= 0.07) f.push(`passou raspando na ${T.stages[S.stage - 1].name} (${Math.round(pv * 100)}%)`);
      const sk = {};
      S.resp.forEach((r) => { sk[r.s] = sk[r.s] || { n: 0, ok: 0 }; sk[r.s].n += 1; if (r.ok) sk[r.s].ok += 1; });
      const pcts = Object.values(sk).filter((x) => x.n >= 2).map((x) => x.ok / x.n);
      if (pcts.length >= 2 && Math.max(...pcts) - Math.min(...pcts) > 0.5) f.push('desempenho muito diferente entre as habilidades');
      if (ceiling) f.push('acertou mais de 90% da última etapa: pode estar acima do C1, confirmar em conversa');
      return { value: Math.round(Math.min(0.97, exact) * 100), near: Math.round(Math.min(0.99, near) * 100), factors: f };
    }

    return { fresh, next, answer, markSet, advance, classify, levelStats, byId, ITEMS, SETS };
  }

  root.PTEngine = { create };
})(typeof window !== 'undefined' ? window : globalThis);
