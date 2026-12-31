import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  writeBatch,
  getDocs,
  getDoc,
  where,
  arrayUnion
} from "firebase/firestore";
import { db } from "../firebase";
import { APP_ID } from "./constants";
import { addMonthsClamped } from "./dateMath";
import {
  parcelasDaMatricula,
  valoresDoCadastro,
  turmasDoAluno,
  alunosIdsSem,
  alunosIdsCom,
  separarParcelasNoCancelamento,
} from "./matricula";
import { montarBaixa } from "./pagamento";
import { registroDeTurma } from "./movimentacaoTurma";
import { convitesACancelar } from "./renovacaoEfetivacao";

// Despesas e cadastro de aluno vivem em módulos próprios; reexportados aqui
// para manter os imports atuais.
export {
  saveExpense,
  handleDeleteExpense,
  marcarDespesaPaga,
  reabrirDespesa,
  gerarDespesasRecorrentes,
} from "./handlersDespesas";
export { saveStudent } from "./handlersAlunos";

const appId = APP_ID;
const col = (name) => collection(db, "artifacts", appId, "public", "data", name);

// Helper para converter Date para ISO string sem alterar timezone
const toLocalISOString = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}T00:00:00`;
};

const parcelasPendentes = (studentId) => getDocs(query(
  col("payments"),
  where("studentId", "==", studentId),
  where("status", "==", "Pendente")
));

/**
 * Confirma um pré-cadastro online como matrícula. Tudo num batch: aluno,
 * parcelas e o pré-cadastro marcado como convertido — sem estado parcial.
 * Antes, CPF/e-mail do responsável se perdiam aqui e o contrato saía com o
 * CPF do aluno como contratante.
 */
export const confirmarPreCadastro = async (preCad, campos, toastMsg) => {
  try {
    const batch = writeBatch(db);
    const studentRef = doc(col("students"));
    batch.set(studentRef, {
      name: preCad.nome,
      cpf: preCad.cpf || '',
      contact: preCad.celular || '',
      email: preCad.email || '',
      dataNascimento: preCad.dataNascimento || '',
      cep: preCad.cep || '',
      address: preCad.endereco || '',
      responsibleName: preCad.responsavelNome || '',
      responsibleCpf: preCad.responsavelCpf || '',
      responsibleContact: preCad.responsavelCelular || '',
      responsibleEmail: preCad.responsavelEmail || '',
      formaPagamento: preCad.formaPagamento || '',
      course: campos.course,
      book: campos.book,
      teacher: campos.teacher,
      professorId: campos.professorId,
      fee: Number(campos.fee),
      ...valoresDoCadastro(campos),
      dueDate: campos.dueDate,
      installments: Number(campos.installments),
      status: 'ativo',
      source: 'pre-cadastro',
      preCadastroId: preCad.id,
      createdAt: Date.now(),
    });
    parcelasDaMatricula({
      studentId: studentRef.id,
      studentName: preCad.nome,
      fee: campos.fee,
      installmentDates: campos.installmentDates,
      course: campos.course,
      professorId: campos.professorId,
    }).forEach((p) => batch.set(doc(col("payments")), p));
    batch.update(doc(col('pre-cadastros'), preCad.id), {
      status: 'convertido', convertidoEm: Date.now(), studentId: studentRef.id,
    });

    await batch.commit();
    toastMsg(`${preCad.nome} matriculado com sucesso!`);
    return true;
  } catch (err) {
    console.error(err);
    toastMsg('Erro ao confirmar matrícula. Nada foi gravado, tente novamente.');
    return false;
  }
};

/** Pré-cadastro de quem já é aluno ativo: sai da fila sem criar duplicata. */
export const descartarPreCadastro = async (preCadId, alunoExistenteId, toastMsg) => {
  try {
    await updateDoc(doc(col('pre-cadastros'), preCadId), {
      status: 'duplicado', descartadoEm: Date.now(), studentId: alunoExistenteId,
    });
    toastMsg('Pré-cadastro descartado (aluno já matriculado)');
    return true;
  } catch (err) {
    console.error(err);
    toastMsg('Erro ao descartar pré-cadastro');
    return false;
  }
};

/**
 * Exclui um aluno (só admin — regra do Firestore). A confirmação é de quem
 * chama. Parcelas nunca são deletadas: pagas ficam intactas, pendentes viram
 * 'cancelada'. Tudo num batch.
 */
export const handleDeleteStudent = async (id, toastMsg, { silencioso = false } = {}) => {
  try {
    const snap = await parcelasPendentes(id);
    const batch = writeBatch(db);
    batch.delete(doc(col("students"), id));
    snap.forEach((p) => batch.update(p.ref, {
      status: 'cancelada',
      canceledAt: Date.now(),
      cancelReason: 'Aluno removido',
    }));
    await batch.commit();
    if (!silencioso) toastMsg('Aluno removido; parcelas preservadas');
    return true;
  } catch (err) {
    console.error(err);
    if (!silencioso) toastMsg('Erro ao remover aluno');
    return false;
  }
};

/**
 * Reativa uma matrícula cancelada com novo contrato. O cancelamento anterior
 * vai pra `historicoCancelamentos` antes de limpar `canceledAt` — antes ele era
 * simplesmente apagado e o histórico do aluno se perdia.
 */
export const handleReactivateEnrollment = async (id, campos, toastMsg, { preCadastroId } = {}) => {
  try {
    const atual = (await getDoc(doc(col("students"), id))).data() || {};
    const agora = Date.now();
    const batch = writeBatch(db);

    const update = {
      status: 'ativo',
      reactivatedAt: agora,
      canceledAt: null,
      cancelReason: null,
      cancelNote: null,
      fee: Number(campos.fee),
      ...valoresDoCadastro(campos),
      dueDate: campos.dueDate,
      installments: Number(campos.installments),
      turmasNoCancelamento: null,
      parcelasEmAbertoNoCancelamento: null,
    };
    for (const k of ['course', 'book', 'teacher', 'professorId']) {
      if (campos[k] !== undefined) update[k] = campos[k];
    }
    if (atual.canceledAt) {
      update.historicoCancelamentos = arrayUnion({
        canceladoEm: atual.canceledAt,
        motivo: atual.cancelReason || null,
        observacao: atual.cancelNote || null,
        turmas: atual.turmasNoCancelamento || [],
        reativadoEm: agora,
      });
    }
    parcelasDaMatricula({
      studentId: id,
      studentName: campos.studentName || atual.name,
      fee: campos.fee,
      installmentDates: campos.installmentDates,
      course: update.course ?? atual.course,
      professorId: update.professorId ?? atual.professorId,
    }).forEach((p) => batch.set(doc(col('payments')), p));

    // Volta pra(s) turma(s) de onde saiu no cancelamento, se a secretaria marcou.
    const turmasDeVolta = await Promise.all(
      (campos.voltarTurmaIds || []).map((tid) => getDoc(doc(db, 'turmas', tid)))
    );
    const voltou = turmasDeVolta.filter((s) => s.exists());
    voltou.forEach((s) => {
      const ids = alunosIdsCom(s.data(), id);
      batch.update(s.ref, { alunosIds: ids, alunosCount: ids.length, updatedAt: new Date(agora).toISOString() });
    });
    if (voltou.length) {
      update.historicoTurmas = arrayUnion(
        ...voltou.map((s) => registroDeTurma({ id: s.id, ...s.data() }, 'entrada', 'reativacao', new Date(agora)))
      );
    }
    batch.update(doc(col("students"), id), update);

    if (preCadastroId) {
      batch.update(doc(col('pre-cadastros'), preCadastroId), {
        status: 'convertido', convertidoEm: agora, studentId: id, reativacao: true,
      });
    }

    await batch.commit();
    toastMsg('Matrícula reativada com sucesso');
    return true;
  } catch (err) {
    console.error(err);
    toastMsg('Erro ao reativar matrícula. Nada foi gravado.');
    return false;
  }
};

/**
 * Cancela a matrícula — uma operação só, num batch:
 *  - aluno: status, data, motivo, e as turmas de onde saiu (`turmasNoCancelamento`,
 *    usado pra oferecer a volta na reativação e pra ocupação histórica da turma);
 *  - turmas: aluno sai de `alunosIds` (antes ficava na chamada e na contagem);
 *  - parcelas: as que vencem de hoje em diante viram 'cancelada'; as vencidas
 *    ficam em aberto se `manterVencidas` (é dívida, não pode sumir).
 * A confirmação (modal com motivo) é de quem chama.
 */
export const handleCancelEnrollment = async (
  id,
  toastMsg,
  { motivo = '', observacao = '', manterVencidas = true, silencioso = false } = {}
) => {
  try {
    const agora = Date.now();
    const [parcelasSnap, turmasSnap, convites] = await Promise.all([
      parcelasPendentes(id),
      getDocs(collection(db, 'turmas')),
      // Renovação do ano seguinte: o convite em andamento (ou já efetivado) é
      // encerrado junto. As parcelas novas já caem no cancelamento abaixo
      // (vencem no futuro). Falha aqui não impede o cancelamento.
      getDocs(query(col('renovacoes'), where('studentId', '==', id)))
        .then((s) => convitesACancelar(s.docs.map((d) => ({ ref: d.ref, ...d.data() }))))
        .catch((e) => { console.error('[cancelamento] renovações:', e); return []; }),
    ]);
    const turmas = turmasSnap.docs.map((d) => ({ id: d.id, ref: d.ref, ...d.data() }));
    const saiuDe = turmasDoAluno(turmas, id);

    const { cancelar, manter } = separarParcelasNoCancelamento(
      parcelasSnap.docs.map((d) => ({ ref: d.ref, ...d.data() })),
      new Date(agora),
      manterVencidas
    );

    const batch = writeBatch(db);
    batch.update(doc(col("students"), id), {
      status: 'cancelado',
      canceledAt: agora,
      cancelReason: motivo || null,
      cancelNote: observacao || null,
      turmasNoCancelamento: saiuDe.map((t) => ({ id: t.id, nome: t.nome || '' })),
      parcelasEmAbertoNoCancelamento: manter.length,
      ...Object.fromEntries(convites.map((c) => [`renovacoes.${c.anoLetivo}.status`, 'cancelada'])),
      ...(saiuDe.length
        ? { historicoTurmas: arrayUnion(...saiuDe.map((t) => registroDeTurma(t, 'saida', 'cancelamento', new Date(agora)))) }
        : {}),
    });
    saiuDe.forEach((t) => {
      const ids = alunosIdsSem(t, id);
      batch.update(t.ref, { alunosIds: ids, alunosCount: ids.length, updatedAt: new Date(agora).toISOString() });
    });
    convites.forEach((c) => batch.update(c.ref, {
      status: 'cancelada',
      historico: arrayUnion({ evento: 'cancelada', motivo: 'Matrícula cancelada', em: agora }),
    }));
    cancelar.forEach((p) => batch.update(p.ref, {
      status: 'cancelada',
      canceledAt: agora,
      cancelReason: motivo || 'Matrícula cancelada',
    }));
    await batch.commit();

    if (!silencioso) {
      const partes = ['Matrícula cancelada'];
      if (saiuDe.length) partes.push(`removido de ${saiuDe.map((t) => t.nome).join(', ')}`);
      if (manter.length) partes.push(`${manter.length} parcela(s) vencida(s) continuam em aberto`);
      toastMsg(partes.join(' · '));
    }
    return true;
  } catch (err) {
    console.error(err);
    if (!silencioso) toastMsg('Erro ao cancelar matrícula. Nada foi gravado.');
    return false;
  }
};

export { removerCanceladosDasTurmas } from "./handlersTurmas"; // mudou para lá (regras de turma)

/**
 * Save a payment
 */
export const savePayment = async (e, modal, toastMsg, setModal, setPaymentSaving) => {
  e.preventDefault();
  if (!modal.data) return;

  const form = new FormData(e.target);
  const { erro, dados } = montarBaixa(modal.data, {
    valuePaid: form.get('valuePaid'),
    paymentDate: form.get('paymentDate'),
    paymentMethod: form.get('paymentMethod'),
    bank: form.get('bank'),
  });
  if (erro) {
    toastMsg(erro);
    return;
  }

  try {
    setPaymentSaving(true);
    await updateDoc(doc(col('payments'), modal.data.id), dados);

    toastMsg(modal.data.status === 'Pago' ? 'Pagamento atualizado' : 'Pagamento registrado');
    setModal({ open: false, type: null, data: null });
  } catch (err) {
    console.error('Erro ao registrar pagamento:', err);
    toastMsg('Erro ao registrar pagamento');
  } finally {
    setPaymentSaving(false);
  }
};

/**
 * Cria uma cobrança avulsa pra um aluno já ativo, fora do lote de parcelas
 * gerado na matrícula/reativação (ex: uma 2ª parcela de semestralidade
 * vencendo em julho, adicionada depois).
 */
export const handleAddPayment = async (
  { studentId, studentName, valuePlanned, dueDate, description },
  toastMsg,
  setModal
) => {
  try {
    const d = new Date(dueDate + 'T00:00:00');
    await addDoc(col('payments'), {
      studentId, studentName,
      valuePlanned: Number(valuePlanned),
      valuePaid: 0,
      status: 'Pendente',
      month: d.getMonth() + 1,
      year: d.getFullYear(),
      dueDate: toLocalISOString(d),
      description: description || '',
      createdAt: Date.now(),
    });
    toastMsg('Cobrança criada com sucesso');
    setModal({ open: false, type: null, data: null });
  } catch (err) {
    console.error('Erro ao criar cobrança:', err);
    toastMsg('Erro ao criar cobrança');
  }
};

/**
 * Edita o vencimento de uma parcela (pendente ou já paga), sem mexer em
 * status/valor pago. Recalcula month/year junto, já que os filtros do
 * Financeiro usam esses campos, não o dueDate diretamente.
 */
export const handleEditDueDate = async (paymentId, newDueDate, toastMsg) => {
  if (!newDueDate) {
    toastMsg('Informe uma data de vencimento válida');
    return;
  }
  try {
    const d = new Date(newDueDate + 'T00:00:00');
    await updateDoc(doc(col('payments'), paymentId), {
      dueDate: toLocalISOString(d),
      month: d.getMonth() + 1,
      year: d.getFullYear(),
    });
    toastMsg('Vencimento atualizado');
  } catch (err) {
    console.error('Erro ao editar vencimento:', err);
    toastMsg('Erro ao editar vencimento');
  }
};

/**
 * Undo a payment
 */
export const handleUndoPayment = async (paymentId, toastMsg) => {
  try {
    await updateDoc(doc(col('payments'), paymentId), {
      status: 'Pendente',
      valuePaid: null,
      paymentDate: null,
      paidAt: null,
      paymentMethod: null,
      bank: null
    });

    toastMsg('Pagamento desfeito');
  } catch (err) {
    console.error('Erro ao desfazer pagamento:', err);
    toastMsg('Erro ao desfazer pagamento');
  }
};

/**
 * Delete a payment (cobrança)
 */
export const handleDeletePayment = async (id, toastMsg) => {
  if (!confirm('Remover esta cobrança?')) return;
  try {
    await deleteDoc(doc(col('payments'), id));
    toastMsg('Cobrança removida');
  } catch (err) {
    if (import.meta.env.DEV) {
      console.error('Erro ao remover cobrança:', err);
    }
    toastMsg('Erro ao remover cobrança');
  }
};

/**
 * Handle Excel file upload and import students
 */
export const handleExcelUpload = async (e, toastMsg, setSaving) => {
  const file = e.target.files?.[0];
  if (!file) return;

  try {
    toastMsg('Processando arquivo...');

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = new Uint8Array(event.target.result);
        const XLSX = await import('xlsx');

        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        if (!jsonData || jsonData.length === 0) {
          toastMsg('Nenhum dado encontrado no arquivo');
          return;
        }

        setSaving(true);
        let imported = 0;
        let updated = 0;
        let errors = 0;

        const studentsSnapshot = await getDocs(col('students'));
        const existingStudents = {};
        studentsSnapshot.forEach(doc => {
          const data = doc.data();
          if (data.cpf) existingStudents[data.cpf] = { id: doc.id, ...data };
        });

        for (const row of jsonData) {
          try {
            const rawName = String(row['Nome'] || row['nome'] || row['Nome do aluno'] || row['nome do aluno'] || '').trim();
            const rawCpf = String(row['CPF'] || row['cpf'] || row['CPF do aluno'] || row['cpf do aluno'] || '').trim();
            const rawContact = String(row['Contato'] || row['contato'] || row['contato do aluno'] || row['Contato do aluno'] || '').trim();
            const rawCourse = String(row['Curso'] || row['curso'] || '').trim();

            if (!rawName ||
                rawName.match(/^(Coluna|Column)\s*\d+$/i) ||
                rawCourse.match(/^(Coluna|Column)\s*\d+$/i) ||
                rawContact.match(/^(Coluna|Column)\s*\d+$/i)) {
              errors++;
              continue;
            }

            let dueDate = row['Data Vencimento'] || row['data_vencimento'] || row['Vencimento'] || row['vencimento'] || row['Data'] || row['data'];

            if (typeof dueDate === 'number') {
              if (dueDate >= 1 && dueDate <= 31) {
                const today = new Date();
                const year = today.getFullYear();
                const month = String(today.getMonth() + 1).padStart(2, '0');
                const day = String(Math.floor(dueDate)).padStart(2, '0');
                dueDate = `${year}-${month}-${day}`;
              } else {
                const excelEpoch = new Date(1900, 0, 1);
                const date = new Date(excelEpoch.getTime() + (dueDate - 2) * 86400000);
                const year = date.getFullYear();
                const month = String(date.getMonth() + 1).padStart(2, '0');
                const day = String(date.getDate()).padStart(2, '0');
                dueDate = `${year}-${month}-${day}`;
              }
            } else if (dueDate) {
              const match = String(dueDate).match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
              if (match) {
                const [_, day, month, year] = match;
                dueDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
              } else {
                const dayNum = parseInt(String(dueDate).trim());
                if (!isNaN(dayNum) && dayNum >= 1 && dayNum <= 31) {
                  const today = new Date();
                  const year = today.getFullYear();
                  const month = String(today.getMonth() + 1).padStart(2, '0');
                  const day = String(dayNum).padStart(2, '0');
                  dueDate = `${year}-${month}-${day}`;
                }
              }
            }

            if (!dueDate || dueDate === 'Invalid Date') {
              const today = new Date();
              const year = today.getFullYear();
              const month = String(today.getMonth() + 1).padStart(2, '0');
              dueDate = `${year}-${month}-10`;
            }

            const rawFee = row['Mensalidade'] || row['mensalidade'] || row['Valor'] || row['valor'] || 0;
            let fee = 0;
            if (typeof rawFee === 'string') {
              fee = parseFloat(rawFee.replace(/[R$\s.]/g, '').replace(',', '.')) || 0;
            } else {
              fee = Number(rawFee) || 0;
            }

            const studentData = {
              name: rawName,
              cpf: rawCpf,
              contact: rawContact,
              responsibleName: String(row['Responsável'] || row['responsavel'] || row['Nome responsável'] || row['nome responsável'] || '').trim(),
              responsibleCpf: String(row['CPF Responsável'] || row['cpf responsável'] || row['CPF responsável'] || row['cpf_responsavel'] || '').trim(),
              responsibleContact: String(row['Contato Responsável'] || row['contato_responsavel'] || row['Contato responsável'] || row['contato responsável'] || '').trim(),
              course: rawCourse,
              teacher: String(row['Professor'] || row['professor'] || '').trim(),
              fee: fee,
              installments: Number(row['Parcelas'] || row['parcelas'] || 12),
              dueDate: dueDate,
              status: 'ativo'
            };

            if (!studentData.name || !studentData.cpf || studentData.cpf === '') {
              errors++;
              continue;
            }

            const existingStudent = existingStudents[studentData.cpf];

            if (existingStudent) {
              await updateDoc(doc(db, "artifacts", APP_ID, "public", "data", "students", existingStudent.id), studentData);
              updated++;
            } else {
              studentData.createdAt = Date.now();
              const ref = await addDoc(col('students'), studentData);

              if (studentData.fee > 0 && studentData.installments > 0) {
                const batch = writeBatch(db);
                const start = new Date(studentData.dueDate + 'T00:00:00');

                for (let i = 0; i < studentData.installments; i++) {
                  const d = addMonthsClamped(start, i);

                  const payment = {
                    studentId: ref.id,
                    studentName: studentData.name,
                    installmentNum: i + 1,
                    valuePlanned: studentData.fee,
                    valuePaid: 0,
                    status: 'Pendente',
                    month: d.getMonth() + 1,
                    year: d.getFullYear(),
                    dueDate: toLocalISOString(d)
                  };

                  const paymentRef = doc(col('payments'));
                  batch.set(paymentRef, payment);
                }

                await batch.commit();
              }
              imported++;
            }

          } catch (err) {
            console.error('Erro ao importar linha:', err);
            errors++;
          }
        }

        toastMsg(`Importação concluída: ${imported} novos, ${updated} atualizados${errors > 0 ? `, ${errors} erros` : ''}`);

      } catch (err) {
        console.error('Erro ao processar Excel:', err);
        toastMsg('Erro ao processar arquivo. Verifique o formato.');
      } finally {
        setSaving(false);
        e.target.value = '';
      }
    };

    reader.readAsArrayBuffer(file);

  } catch (err) {
    console.error('Erro ao ler arquivo:', err);
    toastMsg('Erro ao ler arquivo');
  }
};

/**
 * Save a lead
 */
export const saveLead = async (e, user, modal, toastMsg, setModal, setSaving) => {
  e.preventDefault();

  if (!user) {
    toastMsg('Você não está autenticado. Recarregue a página.');
    return;
  }

  const form = new FormData(e.target);
  const data = Object.fromEntries(form.entries());

  try {
    setSaving(true);

    if (modal.data?.id) {
      await updateDoc(
        doc(db, "artifacts", appId, "public", "data", "leads", modal.data.id),
        { ...data, updatedAt: Date.now() }
      );
      toastMsg("Lead atualizado com sucesso");
    } else {
      await addDoc(
        col("leads"),
        { ...data, status: data.status || 'novo', createdAt: Date.now() }
      );
      toastMsg("Lead cadastrado com sucesso");
    }

    setModal({ open: false, type: null, data: null });
  } catch (err) {
    console.error("Erro ao salvar lead:", err);
    toastMsg("Erro ao salvar lead");
  } finally {
    setSaving(false);
  }
};
