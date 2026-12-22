// Testa a regra das notas (avaliacoes e grades) contra o EMULADOR: o professor
// só grava nota/prova da turma DELE (turmas/{id}.professorId == users/{uid}.professorId);
// admin e secretaria gravam em qualquer turma; a equipe toda lê. Usa documentos
// próprios ("teste-regras-notas-…") e apaga tudo no fim.
//
// Uso: com `npm run emuladores` ligado, `npm run emuladores:regras-notas`.

import { PROJETO_EMULADOR, PORTAS_EMULADOR } from '../../src/config/ambiente.js';

process.env.FIRESTORE_EMULATOR_HOST ||= `127.0.0.1:${PORTAS_EMULADOR.firestore}`;
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= `127.0.0.1:${PORTAS_EMULADOR.auth}`;
const local = (h) => /^(127\.0\.0\.1|localhost):\d+$/.test(h);
if (!local(process.env.FIRESTORE_EMULATOR_HOST) || !PROJETO_EMULADOR.startsWith('demo-')) {
  console.error('Recusado: só roda contra o emulador local do projeto demo-.');
  process.exit(1);
}
try { await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}`); } catch {
  console.error('O emulador não está rodando. Em outro terminal: npm run emuladores');
  process.exit(1);
}

const { default: admin } = await import('firebase-admin');
admin.initializeApp({ projectId: PROJETO_EMULADOR });
const adm = admin.firestore();

const { initializeApp } = await import('firebase/app');
const fs = await import('firebase/firestore');
const { getAuth, connectAuthEmulator, signInWithEmailAndPassword } = await import('firebase/auth');
fs.setLogLevel('silent');

const P = 'teste-regras-notas-';
const SENHA = 'teste123';
const CONTAS = {
  profA: { role: 'professor', nome: 'Prof A', professorId: `${P}profA` },
  profSemVinculo: { role: 'professor', nome: 'Prof sem vínculo' },
  secretaria: { role: 'secretaria', nome: 'Secretaria' },
};
const TURMA_A = `${P}turmaA`; // do Prof A
const TURMA_B = `${P}turmaB`; // de outro professor

async function preparar() {
  const uids = {};
  for (const [chave, dados] of Object.entries(CONTAS)) {
    const email = `${P}${chave.toLowerCase()}@teste.local`;
    let u;
    try { u = await admin.auth().getUserByEmail(email); } catch {
      u = await admin.auth().createUser({ email, password: SENHA });
    }
    uids[chave] = { uid: u.uid, email };
    await adm.doc(`users/${u.uid}`).set(dados);
  }
  await adm.doc(`turmas/${TURMA_A}`).set({ nome: 'Turma A', professorId: `${P}profA` });
  await adm.doc(`turmas/${TURMA_B}`).set({ nome: 'Turma B', professorId: `${P}outro` });
  await adm.doc(`grades/${P}gA`).set({ turmaId: TURMA_A, alunoId: 'x', scores: {} });
  await adm.doc(`grades/${P}gB`).set({ turmaId: TURMA_B, alunoId: 'y', scores: {} });
  await adm.doc(`avaliacoes/${P}aA`).set({ turmaId: TURMA_A, tipo: 'written', nome: 'W1' });
  await adm.doc(`avaliacoes/${P}aB`).set({ turmaId: TURMA_B, tipo: 'written', nome: 'W1' });
  return uids;
}

async function limpar(uids) {
  const lote = adm.batch();
  [TURMA_A, TURMA_B].forEach((t) => lote.delete(adm.doc(`turmas/${t}`)));
  ['gA', 'gB', 'gNovo', 'gNovoB', 'gSec', 'gSemTurma', 'gSemVinculo'].forEach((g) => lote.delete(adm.doc(`grades/${P}${g}`)));
  ['aA', 'aB', 'aNova', 'aNovaB'].forEach((a) => lote.delete(adm.doc(`avaliacoes/${P}${a}`)));
  Object.values(uids).forEach(({ uid }) => lote.delete(adm.doc(`users/${uid}`)));
  await lote.commit();
  for (const { uid } of Object.values(uids)) await admin.auth().deleteUser(uid).catch(() => {});
}

async function entrar(nome, email) {
  const app = initializeApp({ projectId: PROJETO_EMULADOR, apiKey: 'demo' }, nome);
  const db = fs.getFirestore(app);
  fs.connectFirestoreEmulator(db, '127.0.0.1', PORTAS_EMULADOR.firestore);
  if (email) {
    const auth = getAuth(app);
    connectAuthEmulator(auth, `http://127.0.0.1:${PORTAS_EMULADOR.auth}`, { disableWarnings: true });
    await signInWithEmailAndPassword(auth, email, SENHA);
  }
  return db;
}

const resultados = [];
async function caso(descricao, deveFuncionar, acao) {
  let funcionou;
  try { await acao(); funcionou = true; } catch (e) {
    if (e.code !== 'permission-denied') { resultados.push({ descricao, ok: false, detalhe: `erro inesperado: ${e.message}` }); return; }
    funcionou = false;
  }
  resultados.push({ descricao, ok: funcionou === deveFuncionar, detalhe: funcionou ? 'gravou/leu' : 'recusado' });
}

const uids = await preparar();
try {
  const profA = await entrar('profA', uids.profA.email);
  const semVinculo = await entrar('semVinculo', uids.profSemVinculo.email);
  const sec = await entrar('secretaria', uids.secretaria.email);
  const publico = await entrar('publico');
  const d = (db, c) => fs.doc(db, c);

  await caso('professor: lança nota na turma DELE', true, () => fs.setDoc(d(profA, `grades/${P}gNovo`), { turmaId: TURMA_A, alunoId: 'z', scores: {} }));
  await caso('professor: NÃO lança nota na turma de outro', false, () => fs.setDoc(d(profA, `grades/${P}gNovoB`), { turmaId: TURMA_B, alunoId: 'z', scores: {} }));
  await caso('professor: NÃO grava nota sem turma', false, () => fs.setDoc(d(profA, `grades/${P}gSemTurma`), { alunoId: 'z', scores: {} }));
  await caso('professor: altera nota da turma dele', true, () => fs.updateDoc(d(profA, `grades/${P}gA`), { 'scores.w1': 80 }));
  await caso('professor: NÃO altera nota da turma de outro', false, () => fs.updateDoc(d(profA, `grades/${P}gB`), { 'scores.w1': 80 }));
  await caso('professor: NÃO muda a nota de turma (A → B)', false, () => fs.updateDoc(d(profA, `grades/${P}gA`), { turmaId: TURMA_B }));
  await caso('professor: cria prova na turma dele', true, () => fs.setDoc(d(profA, `avaliacoes/${P}aNova`), { turmaId: TURMA_A, tipo: 'listening', nome: 'L1' }));
  await caso('professor: NÃO cria prova na turma de outro', false, () => fs.setDoc(d(profA, `avaliacoes/${P}aNovaB`), { turmaId: TURMA_B, tipo: 'listening', nome: 'L1' }));
  await caso('professor: NÃO apaga prova da turma de outro', false, () => fs.deleteDoc(d(profA, `avaliacoes/${P}aB`)));
  await caso('professor: apaga prova da turma dele', true, () => fs.deleteDoc(d(profA, `avaliacoes/${P}aA`)));
  await caso('professor: LÊ notas de qualquer turma (equipe)', true, () => fs.getDoc(d(profA, `grades/${P}gB`)));
  await caso('professor sem vínculo: NÃO grava nem na turma A', false, () => fs.setDoc(d(semVinculo, `grades/${P}gSemVinculo`), { turmaId: TURMA_A, alunoId: 'z', scores: {} }));
  await caso('secretaria: grava nota em qualquer turma', true, () => fs.setDoc(d(sec, `grades/${P}gSec`), { turmaId: TURMA_B, alunoId: 'z', scores: {} }));
  await caso('secretaria: altera nota de qualquer turma', true, () => fs.updateDoc(d(sec, `grades/${P}gB`), { 'scores.w1': 70 }));
  await caso('sem login: NÃO lê notas', false, () => fs.getDoc(d(publico, `grades/${P}gA`)));
  await caso('sem login: NÃO grava nota', false, () => fs.setDoc(d(publico, `grades/${P}gNovoB`), { turmaId: TURMA_A, alunoId: 'z', scores: {} }));
} finally {
  await limpar(uids);
}

const falhas = resultados.filter((r) => !r.ok);
resultados.forEach((r) => console.log(`${r.ok ? 'ok  ' : 'FALHOU'}  ${r.descricao} (${r.detalhe})`));
console.log(`\n${resultados.length - falhas.length}/${resultados.length} conferem com a regra.`);
process.exit(falhas.length ? 1 : 0);
