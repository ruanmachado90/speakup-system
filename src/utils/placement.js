// Resultado de um placement test → documento do Firestore (só campos esperados).
// createdAt (serverTimestamp) é acrescentado por quem grava.
import { PLACEMENT_TEST_IDS } from '../constants/placement';

const str = (v, max) => String(v ?? '').trim().slice(0, max);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function comum(p) {
  const skills = {};
  ['L', 'G', 'V', 'R'].forEach((s) => {
    skills[s] = { n: Math.trunc(num(p.skills?.[s]?.n)), ok: Math.trunc(num(p.skills?.[s]?.ok)) };
  });
  return {
    version: Math.trunc(num(p.version)) || 1,
    phone: str(p.phone, 20),
    consentimentoLGPD: p.consentimentoLGPD === true,
    theta: num(p.theta),
    se: num(p.se),
    bandIndex: Math.trunc(num(p.bandIndex)),
    band: str(p.band, 60),
    cefr: str(p.cefr, 40),
    position: str(p.position, 40),
    probs: (Array.isArray(p.probs) ? p.probs : []).slice(0, 8).map(num),
    skills,
    nItems: Math.trunc(num(p.nItems)),
    nCorrect: Math.trunc(num(p.nCorrect)),
    durationMs: Math.trunc(num(p.durationMs)),
    responses: (Array.isArray(p.responses) ? p.responses : []).slice(0, 60).map((r) => ({
      id: str(r.id, 10), s: str(r.s, 2), b: num(r.b), ok: r.ok === true,
      ans: Math.trunc(num(r.ans)), plays: Math.trunc(num(r.plays)), ms: Math.trunc(num(r.ms)), q: str(r.q, 90),
      ...(r.lv ? { lv: str(r.lv, 4), st: Math.trunc(num(r.st)) } : {}),
    })),
    status: 'novo',
  };
}

const NIVEIS = ['A1', 'A2', 'A2+', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2'];
const pct = (v) => Math.max(0, Math.min(100, Math.round(num(v))));

/** Teste por etapas (Adults v2+): etapa alcançada, confiança calculada, teto e acertos por nível. */
function etapas(p) {
  const levelStats = {};
  Object.entries(p.levelStats && typeof p.levelStats === 'object' ? p.levelStats : {}).forEach(([lv, x]) => {
    if (NIVEIS.includes(lv)) levelStats[lv] = { n: Math.trunc(num(x?.n)), ok: Math.trunc(num(x?.ok)) };
  });
  return {
    startLevel: NIVEIS.includes(p.startLevel) ? p.startLevel : '',
    stage: Math.min(5, Math.max(1, Math.trunc(num(p.stage)) || 1)),
    stageAcc: (Array.isArray(p.stageAcc) ? p.stageAcc : []).slice(0, 5).map(num),
    ceiling: p.ceiling === true,
    confidence: pct(p.confidence),
    confNear: pct(p.confNear),
    confFactors: (Array.isArray(p.confFactors) ? p.confFactors : []).slice(0, 10).map((f) => str(f, 140)),
    levelStats,
    rule60: NIVEIS.includes(p.rule60) ? p.rule60 : '',
    elapsedMs: Math.trunc(num(p.elapsedMs)),
  };
}

/**
 * Monta o documento a partir do que o teste mandou — só os campos esperados.
 * `teste` vem da URL da página pública (/placement/<teste>), não do iframe.
 */
export function montarResultado(p, teste = 'kids') {
  const test = PLACEMENT_TEST_IDS.includes(teste) ? teste : 'kids';
  if (test === 'kids') {
    return {
      test, ...comum(p),
      childName: str(p.childName, 120),
      parentName: str(p.parentName, 120),
      source: 'placement-kids',
    };
  }
  return {
    test, ...comum(p),
    studentName: str(p.studentName, 120),
    parentName: str(p.parentName, 120),
    selfLevel: str(p.selfLevel, 40),
    ...(num(p.version) >= 2 ? etapas(p) : {}),
    source: `placement-${test}`,
  };
}
