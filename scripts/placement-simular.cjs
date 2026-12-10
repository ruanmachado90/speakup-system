// Simula alunos de cada nível no placement Adults (engine.js + tests/adults.js).
// Uso: node scripts/placement-simular.cjs [pasta do repo] [alunos por nível]
const load = require('./placement-carregar.cjs');
const { T, PTEngine } = load(process.argv[2] || '.');
const LV = T.levels;
const B = { 'A1': -2.0, 'A2': -1.2, 'A2+': -0.6, 'B1': 0, 'B1+': 0.6, 'B2': 1.2, 'C1': 2.0 };
const A = 1.7, C = 0.25;
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const P = (t, b) => C + (1 - C) / (1 + Math.exp(-A * (t - b)));
const lo = (k) => (k === 0 ? -3 : B[LV[k]] - 0.08), hi = (k) => (k === LV.length - 1 ? 3 : B[LV[k + 1]] - 0.08);
function run(theta, startLevel) {
  const E = PTEngine.create(T, rnd);
  const S = E.fresh(startLevel);
  for (let g = 0; g < 100; g++) {
    const u = E.next(S); if (!u) break;
    const its = u.type === 'item' ? [u.item] : u.items;
    if (u.type === 'set') E.markSet(S, u.set);
    its.forEach((it) => E.answer(S, it, rnd() < P(theta, B[it.level]) ? it.a : -1));
    if (E.advance(S) === 'end') break;
  }
  return { r: E.classify(S), S };
}
const N = +process.argv[3] || 400;
const rows = [];
let exact = 0, within1 = 0, tot = 0;
for (let k = 0; k < LV.length; k++) {
  const dist = {}; let n = 0, items = 0, st = [0, 0, 0], ceil = 0, conf = 0, hiItems = 0, ex = 0, w1 = 0;
  for (let i = 0; i < N; i++) {
    const theta = lo(k) + rnd() * (hi(k) - lo(k));
    const self = T.selfLevels[Math.floor(rnd() * 4)].start;
    const { r, S } = run(theta, self);
    dist[r.level] = (dist[r.level] || 0) + 1; n++; items += S.resp.length; st[r.stage]++; if (r.ceiling) ceil++; conf += r.confidence.value;
    if (S.resp.some((x) => LV.indexOf(x.lv) >= 5)) hiItems++;
    if (r.index === k) ex++; if (Math.abs(r.index - k) <= 1) w1++;
  }
  exact += ex; within1 += w1; tot += n;
  rows.push({ nivel: LV[k], exato: Math.round(ex / n * 100) + '%', '±1': Math.round(w1 / n * 100) + '%', questoes: (items / n).toFixed(1),
    etapa: st.map((x) => Math.round(x / n * 100)).join('/'), viuB2C1: Math.round(hiItems / n * 100) + '%', teto: Math.round(ceil / n * 100) + '%', conf: Math.round(conf / n),
    resultado: LV.filter((l) => dist[l]).map((l) => `${l} ${Math.round(dist[l] / n * 100)}%`).join(' · ') });
}
console.table(rows);
console.log('geral: exato', Math.round(exact / tot * 100) + '%', '±1', Math.round(within1 / tot * 100) + '%');
// mesma autoavaliação, desempenho diferente
const same = [-1.6, 0.2, 1.5].map((t) => run(t, 'A2+').r.level);
console.log('autoavaliação "Me viro bem" com θ -1,6 / 0,2 / 1,5 →', same.join(', '));
