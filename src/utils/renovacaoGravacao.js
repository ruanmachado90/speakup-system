/**
 * Gravação da efetivação e da reabertura (etapa 5). Recebe o Firestore por
 * parâmetro (`fs` = funções de firebase/firestore, `db`, `appId`) para que o
 * app e o teste no emulador (scripts/emulador/testarEfetivacao.mjs) rodem o
 * MESMO código. As decisões ficam em renovacaoEfetivacao.js (puro, com testes).
 */
import { prepararEfetivacao, gravacoesDaEfetivacao, idParcelaRenovacao, patchReabrir } from './renovacaoEfetivacao';

const caminhos = (fs, db, appId) => {
  const col = (nome) => fs.collection(db, 'artifacts', appId, 'public', 'data', nome);
  return {
    col,
    convite: (codigo) => fs.doc(col('renovacoes'), codigo),
    aluno: (id) => fs.doc(col('students'), id),
    contrato: (studentId, ano) => fs.doc(col('contratos'), `${studentId}_${ano}`),
    parcela: (id) => fs.doc(col('payments'), id),
  };
};

/**
 * Efetiva UM convite. Lê tudo de novo dentro da transação (convite, aluno,
 * contrato e cada parcela do aluno) e grava num lote só: parcelas novas (id
 * fixo), antigas canceladas, convite e `students.renovacoes.{ano}`.
 * Se algo mudou desde a prévia (família pagou, outra aba efetivou), vale a
 * situação real. Devolve a prévia usada.
 *
 * @param {{ fs, db, appId }} banco
 * @param {string} codigo
 * @param {{ studentId, campanha, opcoes?, por?, agora? }} p
 */
export async function efetivarConvite({ fs, db, appId }, codigo, { studentId, campanha, opcoes = {}, por = null, agora }) {
  const ref = caminhos(fs, db, appId);
  // Consulta não entra em transação: lista as parcelas antes e relê cada uma dentro.
  const lista = await fs.getDocs(fs.query(ref.col('payments'), fs.where('studentId', '==', studentId)));

  return fs.runTransaction(db, async (tx) => {
    const snap = await tx.get(ref.convite(codigo));
    if (!snap.exists()) throw new Error('Convite não encontrado.');
    const convite = { ...snap.data(), codigo };
    if (convite.studentId !== studentId) throw new Error('Convite de outro aluno.');
    const [alunoSnap, contratoSnap, primeiraNova, ...parcelasSnaps] = await Promise.all([
      tx.get(ref.aluno(studentId)),
      tx.get(ref.contrato(studentId, convite.anoLetivo)),
      tx.get(ref.parcela(idParcelaRenovacao(codigo, 1))),
      ...lista.docs.map((d) => tx.get(d.ref)),
    ]);
    if (primeiraNova.exists()) throw new Error('Esta renovação já tem parcelas geradas.');

    const previa = prepararEfetivacao({
      convite,
      campanha,
      student: alunoSnap.exists() ? { id: alunoSnap.id, ...alunoSnap.data() } : null,
      parcelas: parcelasSnaps.filter((s) => s.exists()).map((s) => ({ id: s.id, ...s.data() })),
      contrato: contratoSnap.exists() ? contratoSnap.data() : null,
      opcoes,
    });
    const quando = agora ?? Date.now();
    const g = gravacoesDaEfetivacao({ convite, previa, opcoes, agora: quando, por });

    g.novas.forEach(({ id, dados }) => tx.set(ref.parcela(id), { ...dados, createdAt: quando }));
    g.cancelar.forEach(({ id, patch }) => tx.update(ref.parcela(id), patch));
    const { entradaHistorico, ...campos } = g.convite;
    tx.update(snap.ref, { ...campos, historico: fs.arrayUnion(entradaHistorico) });
    tx.update(ref.aluno(studentId), { [`renovacoes.${convite.anoLetivo}`]: g.aluno });
    return previa;
  });
}

/** Reabre a resposta: convite volta a "aberta"; resposta, contrato do ano e resumo no aluno saem. */
export function reabrirConvite({ fs, db, appId }, codigo, { por = null } = {}) {
  const ref = caminhos(fs, db, appId);
  return fs.runTransaction(db, async (tx) => {
    const snap = await tx.get(ref.convite(codigo));
    if (!snap.exists()) throw new Error('Convite não encontrado.');
    const convite = { ...snap.data(), codigo };
    const { entradaHistorico, ...campos } = patchReabrir(convite, { por });
    tx.update(snap.ref, { ...campos, resposta: fs.deleteField(), historico: fs.arrayUnion(entradaHistorico) });
    tx.delete(ref.contrato(convite.studentId, convite.anoLetivo));
    tx.update(ref.aluno(convite.studentId), { [`renovacoes.${convite.anoLetivo}`]: fs.deleteField() });
  });
}
