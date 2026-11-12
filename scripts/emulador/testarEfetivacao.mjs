// Testa a EFETIVAÇÃO da renovação (etapa 5 do docs/rematricula/PLANO.md) contra
// o EMULADOR, logado como secretaria (as regras do Firestore valem), com o MESMO
// código do app (src/utils/renovacaoGravacao.js). Usa documentos próprios (ano
// 2099, ids "teste-efet-…") e apaga tudo no fim — não mexe nos dados fictícios.
//
// Uso: com `npm run emuladores` ligado, `npm run emuladores:efetivacao`
// (o jiti carrega os módulos de src/, que usam imports sem extensão).

import { fileURLToPath } from 'node:url';
import createJiti from 'jiti';
import { PROJETO_EMULADOR, PORTAS_EMULADOR } from '../../src/config/ambiente.js';

// jiti carrega os módulos do app (imports sem extensão, como o Vite aceita)
const carregar = createJiti(fileURLToPath(import.meta.url));
const { efetivarConvite, reabrirConvite } = carregar('../../src/utils/renovacaoGravacao.js');
const { CAMPANHA_PADRAO_2027 } = carregar('../../src/config/renovacao.js');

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

const APP_ID = 'speakup-manager';
const ANO = 2099;
const base = `artifacts/${APP_ID}/public/data`;
const P = 'teste-efet-';
const campanha = { ...CAMPANHA_PADRAO_2027, anoLetivo: ANO, status: 'aberta', abertura: '2026-01-01', encerramento: '2098-12-31' };
const SECRETARIA = { email: `${P}secretaria@teste.local`, senha: 'teste123' };
const agoraTs = admin.firestore.Timestamp.now();

const aluno = (n) => ({ name: `Aluno Efet ${n}`, status: 'ativo', course: 'Teens 3', professorId: 'prof-x', fee: 200 });
const convite = (n, extra = {}) => ({
  codigo: `${P}${n}`, anoLetivo: ANO, studentId: `${P}aluno${n}`, alunoNome: `Aluno Efet ${n}`,
  mensalidadeBaseCentavos: 20000, mensalidadeNovaCentavos: 21400, descontoIrmao: false, status: 'respondida',
  resposta: { planoId: '12x', formaPagamento: 'PIX', diaVencimento: 10, respondidaEm: agoraTs, canal: 'link' },
  historico: [], ...extra,
});
const parcela = (n, id, data, extra = {}) => ({
  studentId: `${P}aluno${n}`, dueDate: `${data}T00:00:00`, valuePlanned: 200, valuePaid: 0, status: 'Pendente', ...extra,
});

async function preparar() {
  const lote = adm.batch();
  for (const n of [1, 2, 3, 4, 5]) {
    lote.set(adm.doc(`${base}/students/${P}aluno${n}`), aluno(n));
    lote.set(adm.doc(`${base}/renovacoes/${P}${n}`), convite(n));
  }
  // 2: contrato antigo invadindo o ano; 3: parcela do ano já paga; 4: vencida
  lote.set(adm.doc(`${base}/payments/${P}2-dez`), parcela(2, '', `${ANO - 1}-12-10`));
  lote.set(adm.doc(`${base}/payments/${P}2-jan`), parcela(2, '', `${ANO}-01-10`));
  lote.set(adm.doc(`${base}/payments/${P}2-fev`), parcela(2, '', `${ANO}-02-10`));
  lote.set(adm.doc(`${base}/payments/${P}3-jan`), parcela(3, '', `${ANO}-01-10`, { status: 'Pago', valuePaid: 200 }));
  lote.set(adm.doc(`${base}/payments/${P}4-venc`), parcela(4, '', '2026-01-10'));
  lote.set(adm.doc(`${base}/contratos/${P}aluno5_${ANO}`), { nome: 'Resp 5', alunoId: `${P}aluno5`, anoLetivo: ANO });
  await lote.commit();

  let usuario;
  try { usuario = await admin.auth().getUserByEmail(SECRETARIA.email); } catch {
    usuario = await admin.auth().createUser({ email: SECRETARIA.email, password: SECRETARIA.senha });
  }
  await adm.doc(`users/${usuario.uid}`).set({ role: 'secretaria', nome: 'Teste efetivação' });
  return usuario.uid;
}

async function limpar(uid) {
  for (const nome of ['payments', 'renovacoes', 'students', 'contratos']) {
    const snap = await adm.collection(`${base}/${nome}`).get();
    const docs = snap.docs.filter((d) => d.id.startsWith(P));
    for (let i = 0; i < docs.length; i += 400) {
      const lote = adm.batch();
      docs.slice(i, i + 400).forEach((d) => lote.delete(d.ref));
      await lote.commit();
    }
  }
  if (uid) {
    await adm.doc(`users/${uid}`).delete();
    await admin.auth().deleteUser(uid).catch(() => {});
  }
}

const parcelasDo = async (n) => (await adm.collection(`${base}/payments`).where('studentId', '==', `${P}aluno${n}`).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
const conviteDo = async (n) => (await adm.doc(`${base}/renovacoes/${P}${n}`).get()).data();
const alunoDo = async (n) => (await adm.doc(`${base}/students/${P}aluno${n}`).get()).data();

let falhas = 0;
const casos = [];
function confere(nome, ok, detalhe = '') {
  casos.push(nome);
  if (!ok) falhas += 1;
  console.log(`  ${ok ? 'ok  ' : 'FALHOU'} ${nome}${!ok && detalhe ? ` — ${detalhe}` : ''}`);
}
async function recusa(fn) { try { await fn(); return null; } catch (e) { return e.message; } }

let uid;
try {
  await limpar();
  uid = await preparar();
  const app = initializeApp({ projectId: PROJETO_EMULADOR, apiKey: 'fake' }, 'efetivacao');
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
  const db = fs.getFirestore(app);
  fs.connectFirestoreEmulator(db, '127.0.0.1', PORTAS_EMULADOR.firestore);
  await signInWithEmailAndPassword(auth, SECRETARIA.email, SECRETARIA.senha);
  const banco = { fs, db, appId: APP_ID };
  const efetivar = (n, opcoes = {}) => efetivarConvite(banco, `${P}${n}`, { studentId: `${P}aluno${n}`, campanha, opcoes, por: uid });

  // 1. caso simples
  const p1 = await efetivar(1);
  const par1 = await parcelasDo(1);
  confere('1. efetiva: 12 parcelas de jan a dez, com 3,5%', par1.length === 12 && par1.every((p) => p.valuePlanned === 206.51 && p.origem === 'renovacao' && p.anoLetivo === ANO)
    && par1.map((p) => p.dueDate).sort()[0] === `${ANO}-01-10T00:00:00`, JSON.stringify(par1.map((p) => [p.dueDate, p.valuePlanned])));
  const c1 = await conviteDo(1);
  confere('1. convite efetivado com os valores e o histórico', c1.status === 'efetivada' && c1.efetivacao?.valores?.valorPagamento === 20651 && c1.historico.at(-1)?.evento === 'efetivada');
  const a1 = await alunoDo(1);
  confere('1. aluno: resumo em renovacoes.2099, fee intacto', a1.renovacoes?.[ANO]?.status === 'efetivada' && a1.fee === 200);
  confere('1. prévia devolvida bate com o gravado', p1.novas.length === 12);
  const rep = await recusa(() => efetivar(1));
  confere('1. repetir é recusado e não duplica', Boolean(rep) && (await parcelasDo(1)).length === 12, rep || 'gravou de novo');

  // 2. contrato antigo invadindo o ano
  await efetivar(2);
  const par2 = await parcelasDo(2);
  const st = (id) => par2.find((p) => p.id === id)?.status;
  confere('2. antigas do ano canceladas, a de dezembro fica', st(`${P}2-jan`) === 'cancelada' && st(`${P}2-fev`) === 'cancelada' && st(`${P}2-dez`) === 'Pendente'
    && par2.filter((p) => p.origem === 'renovacao').length === 12);

  // 3. parcela do ano já paga
  const msg3 = await recusa(() => efetivar(3));
  confere('3. parcela do ano já paga trava, nada gravado', Boolean(msg3) && (await parcelasDo(3)).length === 1 && (await conviteDo(3)).status === 'respondida', msg3 || 'gravou');
  await efetivar(3, { pagasResolvidas: true });
  const par3 = await parcelasDo(3);
  confere('3. com "já resolvi": efetiva e a paga fica como estava', par3.find((p) => p.id === `${P}3-jan`)?.status === 'Pago' && par3.length === 13);

  // 4. pendência
  const p4 = await efetivar(4);
  confere('4. com parcela vencida: vai para aguardando, sem parcelas', p4.acao === 'aguardar' && (await conviteDo(4)).status === 'aguardando_regularizacao'
    && (await parcelasDo(4)).length === 1 && (await alunoDo(4)).renovacoes?.[ANO]?.status === 'aguardando_regularizacao');
  const msg4 = await recusa(() => efetivar(4));
  confere('4. ainda devendo: efetivar de novo é recusado', Boolean(msg4));
  await adm.doc(`${base}/payments/${P}4-venc`).update({ status: 'Pago', valuePaid: 200 });
  const p4b = await efetivar(4);
  confere('4. quitou: efetiva com o desconto no prazo', p4b.acao === 'efetivar' && p4b.calculo.desconto?.id === 'renovacao_no_prazo' && (await conviteDo(4)).status === 'efetivada');

  // 5. reabrir
  await reabrirConvite(banco, `${P}5`, { por: uid });
  const c5 = await conviteDo(5);
  const contrato5 = await adm.doc(`${base}/contratos/${P}aluno5_${ANO}`).get();
  confere('5. reabrir: volta a "aberta", sem resposta e sem contrato', c5.status === 'aberta' && !('resposta' in c5) && !contrato5.exists
    && c5.historico.at(-1)?.respostaAnterior?.planoId === '12x');
  const msg5 = await recusa(() => efetivar(5));
  confere('5. reaberto não pode ser efetivado', Boolean(msg5));

  console.log(`${casos.length - falhas} de ${casos.length} casos como esperado.`);
} catch (e) {
  console.error('Erro inesperado:', e);
  falhas += 1;
} finally {
  await limpar(uid);
}
process.exit(falhas ? 1 : 0);
