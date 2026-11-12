import { useState, useMemo, useEffect } from 'react';
import { useProfessores } from '../hooks/useProfessores';
import { Search, Edit, X, FileText, CheckSquare, Square, Trash2, ArrowUpDown, School, Printer, UserCheck, UserX, Users, FileCheck, FileClock, FileMinus, GraduationCap, Loader2, RotateCcw, CheckCircle, Clock, Award } from 'lucide-react';
import { db } from '../firebase';
import { doc, collection, getDoc, setDoc, getDocs, onSnapshot, query, where } from 'firebase/firestore';
import { Card, Table, KPI } from '../components';
import { APP_ID } from '../utils/constants';
import { formatDate } from '../utils/formatters';
import { CATEGORIAS, calcularMediaCategoria } from '../hooks/useNotas';
import { useUI } from '../context/UIContext';
import { useConfirm } from '../hooks/useConfirm';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import FrequenciaAlunoModal from '../components/FrequenciaAlunoModal';
import { buildBoletimHTML, abrirBoletimEmNovaAba } from '../utils/boletimPagina';
import { escaparHtml } from '../utils/escaparHtml';
import { ConfirmarMatriculaModal, ReativarMatriculaModal, CancelarMatriculaModal } from '../components/students/MatriculaModals';
import { confirmarPreCadastro, descartarPreCadastro } from '../utils/handlers';
import { colocarAlunoNaTurma } from '../utils/handlersTurmas';
import LimparCanceladosBotao from '../components/students/LimparCanceladosBotao';
import { alunosComMesmoCpf, turmasDoAluno, paraISODia } from '../utils/matricula';
import InserirEmTurmaModal from '../components/students/InserirEmTurmaModal';
import BoletimModal from '../components/students/BoletimModal';
import EmitirCertificadoModal from '../components/students/EmitirCertificadoModal';
import ContratoDoAno, { ANO_RENOVACAO } from '../components/students/ContratoDoAno';

export const Students = ({
  students,
  payments,
  searchTerm,
  setSearchTerm,
  setModal,
  handleCancelEnrollment,
  handleReactivateEnrollment,
  handleDeleteStudent,
  handleExcelUpload,
  dashboardRange,
  role
}) => {
  const { toastMsg } = useUI();
  const { confirmState, requestConfirm, handleConfirm, handleCancel } = useConfirm();

  const [selectedStudents, setSelectedStudents] = useState([]);
  const [boletimAluno, setBoletimAluno] = useState(null);
  const [boletimData, setBoletimData] = useState({ turma: '', nivel: '', dia: '', horario: '' });
  const [loadingBoletim, setLoadingBoletim] = useState(false);
  const [generatingBoletimId, setGeneratingBoletimId] = useState(null);
  const [aulasData, setAulasData] = useState([]);
  const [contratosAssinados, setContratosAssinados] = useState({}); // { [studentId]: { nome, timestamp } }
  const [freqAluno, setFreqAluno] = useState(null); // { aluno, turma }
  const [reativarAluno, setReativarAluno] = useState(null); // student object
  const [savingReativar, setSavingReativar] = useState(false);
  const [preCadastros, setPreCadastros] = useState([]);
  const [confirmarMatricula, setConfirmarMatricula] = useState(null); // pre-cadastro object
  const [savingConfirmar, setSavingConfirmar] = useState(false);

  // Carregar aulas para cálculo de frequência
  useEffect(() => {
    getDocs(collection(db, 'aulas'))
      .then(snap => setAulasData(snap.docs.map(d => ({ id: d.id, ...d.data() }))))
      .catch((err) => {
        console.error('[Students] Erro ao carregar aulas:', err);
        toastMsg('Erro ao carregar dados de frequência.');
      });
  }, []);

  // Pré-cadastros pendentes em tempo real
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'artifacts', APP_ID, 'public', 'data', 'pre-cadastros'), where('status', '==', 'pendente')),
      snap => setPreCadastros(snap.docs.map(d => ({ id: d.id, ...d.data() })))
    );
    return unsub;
  }, []);

  const handleConfirmarMatricula = async (preCad, campos) => {
    setSavingConfirmar(true);
    const ok = await confirmarPreCadastro(preCad, campos, toastMsg);
    setSavingConfirmar(false);
    if (ok) setConfirmarMatricula(null);
  };

  // CPF do pré-cadastro já existe na base? Ativo = duplicata; inativo = reativar.
  const duplicadosPreCad = useMemo(
    () => (confirmarMatricula ? alunosComMesmoCpf(students, confirmarMatricula.cpf) : []),
    [confirmarMatricula, students]
  );

  // Cancelamento: um aluno ou a seleção inteira, sempre com motivo.
  const [cancelarAlvo, setCancelarAlvo] = useState(null); // { ids, nomes }
  const [savingCancelar, setSavingCancelar] = useState(false);
  const executarCancelamento = async ({ motivo, observacao, manterVencidas }) => {
    setSavingCancelar(true);
    let falhas = 0;
    // Em sequência (não em paralelo) pra um erro não deixar metade em estado incerto.
    for (const id of cancelarAlvo.ids) {
      const ok = await handleCancelEnrollment(id, { motivo, observacao, manterVencidas, silencioso: cancelarAlvo.ids.length > 1 });
      if (!ok) falhas += 1;
    }
    if (cancelarAlvo.ids.length > 1) {
      toastMsg(falhas
        ? `${cancelarAlvo.ids.length - falhas} cancelada(s), ${falhas} com erro`
        : `${cancelarAlvo.ids.length} matrículas canceladas`);
    }
    setSavingCancelar(false);
    setCancelarAlvo(null);
    setSelectedStudents([]);
  };

  // Carregar contratos assinados
  useEffect(() => {
    getDocs(collection(db, 'artifacts', APP_ID, 'public', 'data', 'contratos'))
      .then(snap => {
        const map = {};
        snap.docs.forEach(d => { map[d.id] = d.data(); });
        setContratosAssinados(map);
      })
      .catch((err) => {
        console.error('[Students] Erro ao carregar contratos:', err);
        toastMsg('Erro ao carregar status dos contratos.');
      });
  }, []);
    // Carregar dados do boletim ao abrir modal
    useEffect(() => {
      if (boletimAluno) {
        setLoadingBoletim(true);
        const boletimRef = doc(collection(doc(db, 'students', boletimAluno.id), 'boletins'), 'ficha');
        getDoc(boletimRef).then((snap) => {
          if (snap.exists()) {
            setBoletimData(snap.data());
          } else {
            setBoletimData({ turma: '', nivel: '', dia: '', horario: '' });
          }
          setLoadingBoletim(false);
        });
      }
    }, [boletimAluno]);
    // Salvar dados do boletim
    const handleSaveBoletim = async () => {
      if (!boletimAluno) return;
      const boletimRef = doc(collection(doc(db, 'students', boletimAluno.id), 'boletins'), 'ficha');
      await setDoc(boletimRef, boletimData);
      toastMsg('Boletim salvo com sucesso!');
    };

  const gerarBoletim = (student) => {
    const turmaInfo = alunoTurmaMap.get(student.id);
    const turmaId = turmaInfo?.id;
    const anoAtual = new Date().getFullYear();
    setGeneratingBoletimId(student.id);
    // Nada de await antes daqui: a aba abre no próprio clique (senão o navegador bloqueia).
    return abrirBoletimEmNovaAba(toastMsg, async () => {
      const semestres = [`${anoAtual}-1`, `${anoAtual}-2`];
      const dadosSems = await Promise.all(semestres.map(async (sem) => {
        if (!turmaId) return { avaliacoes: [], scores: {} };
        const [avSnap, gSnap] = await Promise.all([
          getDocs(query(collection(db, 'avaliacoes'), where('turmaId', '==', turmaId), where('semestre', '==', sem))),
          getDocs(query(collection(db, 'grades'), where('turmaId', '==', turmaId), where('semestre', '==', sem))),
        ]);
        const avaliacoes = avSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
        const gradeDoc = gSnap.docs.find(d => d.data().studentId === student.id);
        const scores = gradeDoc ? (gradeDoc.data().scores || {}) : {};
        return { avaliacoes, scores };
      }));
      const notasPorSem = dadosSems.map(({ avaliacoes, scores }) =>
        CATEGORIAS.map(cat => {
          const avsCat = avaliacoes.filter(a => a.tipo === cat.tipo);
          const nota = calcularMediaCategoria(avsCat, scores, cat.max);
          return { nota };
        })
      );
      const sum = (semIdx) => notasPorSem[semIdx].reduce((s, n) => s + (n.nota ?? 0), 0);
      const has = (semIdx) => notasPorSem[semIdx].some(n => n.nota != null);
      const total1 = has(0) ? sum(0) : null;
      const total2 = has(1) ? sum(1) : null;
      const totalFinal = total1 != null && total2 != null
        ? Math.round((total1 + total2) / 2)
        : total1 ?? total2 ?? null;
      const studentComNomeCanonico = { ...student, teacher: nomeProfessorExibido(student) };
      return buildBoletimHTML({ student: studentComNomeCanonico, turmaInfo, notas: notasPorSem, total1, total2, totalFinal, anoAtual });
    }).finally(() => setGeneratingBoletimId(null));
  };
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'ativo', 'cancelado', 'sem-turma'
  const [contratoFilter, setContratoFilter] = useState('all'); // 'all', 'assinado', 'pendente'
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' ou 'desc'
  const [teacherFilter, setTeacherFilter] = useState('all'); // 'all' ou professorId

  // ── Turmas ──────────────────────────────────────────────────────────────
  const [turmas, setTurmas] = useState([]);
  const [inserirModal, setInserirModal] = useState(null); // aluno selecionado
  const [certificadoAluno, setCertificadoAluno] = useState(null); // { aluno, turma } | null
  const [turmaSelecionada, setTurmaSelecionada] = useState('');
  const [inserindo, setInserindo] = useState(false);
  const [filtroTurmaProf, setFiltroTurmaProf] = useState('');
  const [filtroTurmaDia, setFiltroTurmaDia] = useState('');

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'turmas'), snap => {
      setTurmas(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return unsub;
  }, []);

  // Set com todos os studentIds que já estão em alguma turma
  const alunosEmTurma = useMemo(() => {
    const ids = new Set();
    turmas.forEach(t => (t.alunosIds || []).forEach(id => ids.add(id)));
    return ids;
  }, [turmas]);

  // Map studentId -> turma para exibição
  const alunoTurmaMap = useMemo(() => {
    const map = new Map();
    turmas.forEach(t => {
      (t.alunosIds || []).forEach(id => {
        if (!map.has(id)) map.set(id, t);
      });
    });
    return map;
  }, [turmas]);

  // O que o cancelamento vai fazer, pra secretaria ver antes de confirmar.
  const resumoCancelamento = useMemo(() => {
    if (!cancelarAlvo) return null;
    const ids = new Set(cancelarAlvo.ids);
    const hojeISO = paraISODia(new Date()); // data local (toISOString é UTC e vira o dia às 21h)
    const vencidas = payments.filter(p =>
      ids.has(p.studentId) && p.status === 'Pendente' && String(p.dueDate || '').slice(0, 10) < hojeISO
    );
    return {
      turmas: [...new Set(cancelarAlvo.ids.flatMap(id => turmasDoAluno(turmas, id).map(t => t.nome)))],
      vencidas: vencidas.length,
      valorVencido: vencidas.reduce((s, p) => s + Number(p.valuePlanned || 0) - Number(p.valuePaid || 0), 0),
    };
  }, [cancelarAlvo, payments, turmas]);

  // Ativos em mais de uma turma: trocas antigas que não tiravam da turma
  // anterior (antes da regra de troca). A secretaria revisa caso a caso —
  // alguns estão em duas de propósito (reforço, VIP + grupo).
  const emVariasTurmas = useMemo(
    () => new Set(students.filter(s => s.status !== 'cancelado' && turmasDoAluno(turmas, s.id).length > 1).map(s => s.id)),
    [students, turmas]
  );

  // Troca de turma por padrão: sai da antiga no mesmo lote (utils/handlersTurmas).
  const handleInserirEmTurma = async ({ manterNasOutras = false } = {}) => {
    if (!inserirModal || !turmaSelecionada) return;
    setInserindo(true);
    try {
      const saiuDe = await colocarAlunoNaTurma(inserirModal.id, turmaSelecionada, { manterNasOutras });
      toastMsg(saiuDe.length ? `Turma trocada · saiu de ${saiuDe.map(t => t.nome).join(', ')}` : 'Aluno inserido na turma');
      setInserirModal(null);
      setTurmaSelecionada('');
    } catch (err) {
      console.error(err);
      toastMsg('Erro ao colocar na turma. Nada foi alterado.');
    } finally {
      setInserindo(false);
    }
  };

  // Função para imprimir lista de alunos ativos
  const printActiveStudents = () => {
    const activeStudentsList = filteredStudents.filter(s => s.status !== 'cancelado');
    
    const html = `
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Lista de Alunos Ativos - SpeakUp</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: Arial, sans-serif; padding: 15px; font-size: 11px; }
          .header { text-align: center; margin-bottom: 20px; border-bottom: 1px solid #0e48fe; padding-bottom: 15px; }
          .logo { font-size: 18px; font-weight: bold; color: #0e48fe; margin-bottom: 5px; }
          .subtitle { color: #64748b; font-size: 10px; }
          .stats { display: flex; justify-content: center; gap: 30px; margin-bottom: 20px; background: #f8fafc; padding: 10px; border-radius: 6px; }
          .stat { text-align: center; }
          .stat-value { font-size: 16px; font-weight: bold; color: #0e48fe; }
          .stat-label { font-size: 9px; color: #64748b; text-transform: uppercase; }
          table { width: 100%; border-collapse: collapse; margin-top: 15px; }
          th, td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; font-size: 10px; }
          th { background: #0e48fe; color: white; font-weight: bold; }
          tr:nth-child(even) { background: #f8fafc; }
          .student-name { font-weight: bold; color: #1e293b; }
          .responsible { color: #64748b; }
          .mensalidade { font-weight: 600; color: #059669; }
          .footer { margin-top: 20px; text-align: center; font-size: 9px; color: #64748b; }
          @media print { 
            body { padding: 10px; font-size: 10px; } 
            th, td { padding: 4px 6px; font-size: 9px; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo">SpeakUp English Language Academy</div>
          <div class="subtitle">Lista de Alunos Ativos</div>
          <div class="subtitle">Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}</div>
        </div>

        <div class="stats">
          <div class="stat">
            <div class="stat-value">${activeStudentsList.length}</div>
            <div class="stat-label">Alunos Ativos</div>
          </div>
          <div class="stat">
            <div class="stat-value">${teacherFilter !== 'all' ? `Filtro: ${escaparHtml(nomeProfessorFiltro)}` : 'Todos'}</div>
            <div class="stat-label">Filtro Aplicado</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 40%">Nome do Aluno</th>
              <th style="width: 35%">Responsável</th>
              <th style="width: 25%">Mensalidade</th>
            </tr>
          </thead>
          <tbody>
            ${activeStudentsList.map(student => `
              <tr>
                <td class="student-name">${escaparHtml(student.name || '-')}</td>
                <td class="responsible">${escaparHtml(student.responsibleName || '-')}</td>
                <td class="mensalidade">R$ ${Number(student.monthlyFee || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="footer">
          <p>SpeakUp English Language Academy - Cataguases/MG</p>
          <p>Total de ${activeStudentsList.length} alunos ativos listados</p>
        </div>

        <script>
          window.onload = function(){ window.print(); setTimeout(()=>window.close(), 200); };
        </script>
      </body>
      </html>`;
    
    const w = window.open('', '_blank', 'width=900,height=700');
    w.document.write(html);
    w.document.close();
  };

  const activeStudents = students.filter(s => s.status !== 'cancelado').length;
  const inactiveStudents = students.filter(s => s.status === 'cancelado').length;
  const pendingCount = preCadastros.length;

  // Lista de professores — fonte única (coleção `professores`), em vez de
  // derivar nomes únicos varrendo students.teacher a cada carregamento.
  const { professores } = useProfessores();
  const teachers = useMemo(() => {
    return professores.filter(p => p.status !== 'inativo');
  }, [professores]);

  // Mapa id -> professor, pra exibir o nome canônico mesmo quando o texto
  // livre salvo em s.teacher está com grafia antiga (ex: "VERA" em vez de
  // "Vera Machado") — students migrados já têm professorId resolvido.
  const professorPorId = useMemo(() => {
    const map = new Map();
    professores.forEach(p => map.set(p.id, p));
    return map;
  }, [professores]);
  const nomeProfessorExibido = (s) => professorPorId.get(s.professorId)?.nome || s.teacher;
  const nomeProfessorFiltro = teacherFilter === 'all' ? 'Todos' : (professorPorId.get(teacherFilter)?.nome || teacherFilter);

  const toggleStudent = (studentId) => {
    setSelectedStudents(prev => 
      prev.includes(studentId) 
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const toggleAll = () => {
    const filteredStudents = students.filter(s => s.name?.toLowerCase().includes(searchTerm.toLowerCase()));
    if (selectedStudents.length === filteredStudents.length) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(filteredStudents.map(s => s.id));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedStudents.length === 0) return;
    const ok = await requestConfirm({
      title: 'Excluir alunos',
      message: `Excluir ${selectedStudents.length} aluno(s) selecionado(s)? Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
      variant: 'danger',
    });
    if (!ok) return;
    let falhas = 0;
    for (const id of selectedStudents) {
      if (!(await handleDeleteStudent(id, { silencioso: true }))) falhas += 1;
    }
    toastMsg(falhas
      ? `${selectedStudents.length - falhas} removido(s), ${falhas} com erro`
      : `${selectedStudents.length} aluno(s) removido(s); parcelas preservadas`);
    setSelectedStudents([]);
  };

  const handleBulkPayment = () => {
    if (selectedStudents.length === 0) return;
    setModal({ open: true, type: 'bulk-payment', data: { studentIds: selectedStudents } });
  };

  const handleBulkCancel = () => {
    const alvos = students.filter(s => selectedStudents.includes(s.id) && s.status !== 'cancelado');
    if (alvos.length === 0) {
      toastMsg('Nenhum aluno ativo na seleção');
      return;
    }
    setCancelarAlvo({ ids: alvos.map(s => s.id), nomes: alvos.map(s => s.name) });
  };

  const semTurmaCount = useMemo(() =>
    students.filter(s => s.status !== 'cancelado' && !alunosEmTurma.has(s.id)).length,
    [students, alunosEmTurma]
  );

  const contratoPendenteCount = useMemo(() => students.filter(s => s.status !== 'cancelado' && !contratosAssinados[s.id]).length, [students, contratosAssinados]);
  const contratoAssinadoCount = useMemo(() => students.filter(s => s.status !== 'cancelado' && contratosAssinados[s.id]).length, [students, contratosAssinados]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.toLowerCase();
    const preCadItems = preCadastros
      .filter(p => !q || p.nome?.toLowerCase().includes(q) || p.celular?.includes(q))
      .filter(() => statusFilter === 'all' || statusFilter === 'aguardando')
      .map(p => ({ ...p, _isPreCad: true, name: p.nome }));

    const studentItems = students
      .filter(s => {
        const nome = (s.name || '').toLowerCase();
        const resp = (s.responsibleName || '').toLowerCase();
        return !q || nome.includes(q) || resp.includes(q);
      })
      .filter(s => {
        if (statusFilter === 'aguardando') return false;
        if (statusFilter === 'all') return true;
        if (statusFilter === 'ativo') return s.status !== 'cancelado';
        if (statusFilter === 'cancelado') return s.status === 'cancelado';
        if (statusFilter === 'sem-turma') return s.status !== 'cancelado' && !alunosEmTurma.has(s.id);
        if (statusFilter === 'varias-turmas') return emVariasTurmas.has(s.id);
        return true;
      })
      .filter(s => {
        if (contratoFilter === 'all') return true;
        if (contratoFilter === 'assinado') return !!contratosAssinados[s.id];
        if (contratoFilter === 'pendente') return s.status !== 'cancelado' && !contratosAssinados[s.id];
        return true;
      })
      .filter(s => teacherFilter === 'all' || s.professorId === teacherFilter)
      .sort((a, b) => {
        const nameA = (a.name || '').toLowerCase();
        const nameB = (b.name || '').toLowerCase();
        return sortOrder === 'asc' ? nameA.localeCompare(nameB) : nameB.localeCompare(nameA);
      });

    return [...preCadItems, ...studentItems];
  }, [students, preCadastros, searchTerm, statusFilter, contratoFilter, teacherFilter, sortOrder, alunosEmTurma, contratosAssinados]);

  // Calcular estatísticas do professor baseado em pagamentos do período (igual ao Dashboard)
  const teacherFilteredStats = useMemo(() => {
    if (teacherFilter === 'all') return { count: 0, revenue: 0 };

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    // Criar Map de alunos ativos para lookup rápido
    const activeStudentsMap = new Map();
    students.forEach(s => {
      const status = s.status || 'ativo';
      if (status === 'ativo') {
        activeStudentsMap.set(s.id, s);
      }
    });

    const studentsSet = new Set();
    let revenue = 0;

    payments.forEach(payment => {
      if (!payment.dueDate || !payment.studentId) return;

      const dueDate = new Date(payment.dueDate);
      const isInPeriod = dashboardRange === 'month'
        ? dueDate.getFullYear() === currentYear && dueDate.getMonth() === currentMonth
        : dueDate.getFullYear() === currentYear;

      if (!isInPeriod) return;

      // Buscar aluno e verificar se está ativo
      const student = activeStudentsMap.get(payment.studentId);
      if (!student) return;

      // Verificar se é do professor filtrado
      if (student.professorId !== teacherFilter) return;

      studentsSet.add(payment.studentId);
      revenue += Number(payment.valuePlanned || 0);
    });

    return { count: studentsSet.size, revenue };
  }, [students, payments, teacherFilter, dashboardRange]);

  return (
    <>
      <div className={`grid gap-4 mb-4 ${pendingCount > 0 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        <KPI label="ATIVO" value={activeStudents} format="number" accent="blue" />
        <KPI label="INATIVO" value={inactiveStudents} format="number" accent="red" />
        {pendingCount > 0 && <KPI label="AGUARDANDO" value={pendingCount} format="number" accent="blue" />}
      </div>

      {/* Card de estatísticas do professor quando filtro é aplicado */}
      {teacherFilter !== 'all' && (
        <Card className="mb-4">
          <div className="flex items-center gap-4 p-4 bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg">
            <div className="p-3 bg-accent rounded-full">
              <School size={32} className="text-white" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-gray-600 mb-1">Professor(a) - {dashboardRange === 'month' ? 'Mês Atual' : 'Ano Atual'}</h3>
              <p className="text-2xl font-bold text-accent mb-1">{nomeProfessorFiltro}</p>
              <div className="flex items-center gap-4 text-sm">
                <span className="text-gray-700">
                  <strong className="text-accent text-xl">{teacherFilteredStats.count}</strong> aluno{teacherFilteredStats.count !== 1 ? 's' : ''} com pagamento{teacherFilteredStats.count !== 1 ? 's' : ''} no período
                </span>
                <span className="text-gray-400">"¢</span>
                <span className="text-gray-700">
                  Receita Prevista: <strong className="text-emerald-600">
                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(teacherFilteredStats.revenue)}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </Card>
      )}

      <Card>
        <div className="flex items-center justify-between mb-4">
          <div className="flex gap-2">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-4 py-2 rounded-full font-bold text-xs ${
                statusFilter === 'all' 
                  ? 'bg-accent text-white' 
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              Todos ({students.length})
            </button>
            <button
              onClick={() => setStatusFilter('ativo')}
              className={`px-4 py-2 rounded-full font-bold text-xs ${
                statusFilter === 'ativo' 
                  ? 'bg-emerald-500 text-white' 
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              Ativos ({activeStudents})
            </button>
            <button
              onClick={() => setStatusFilter('cancelado')}
              className={`px-4 py-2 rounded-full font-bold text-xs ${
                statusFilter === 'cancelado' 
                  ? 'bg-red-500 text-white' 
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              Inativos ({inactiveStudents})
            </button>
            <button
              onClick={() => setStatusFilter('sem-turma')}
              className={`px-4 py-2 rounded-full font-bold text-xs flex items-center gap-1 ${
                statusFilter === 'sem-turma'
                  ? 'bg-orange-500 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              <UserX size={12} /> Sem turma ({semTurmaCount})
            </button>
            {emVariasTurmas.size > 0 && (
              <button
                onClick={() => setStatusFilter(statusFilter === 'varias-turmas' ? 'all' : 'varias-turmas')}
                title="Alunos ativos em mais de uma turma — confira se é de propósito (reforço, VIP) ou troca que não tirou da turma antiga"
                className={`px-4 py-2 rounded-full font-bold text-xs flex items-center gap-1 ${
                  statusFilter === 'varias-turmas' ? 'bg-amber-500 text-white' : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                }`}
              >
                <GraduationCap size={12} /> Em 2+ turmas ({emVariasTurmas.size})
              </button>
            )}
            {pendingCount > 0 && (
              <button
                onClick={() => setStatusFilter(statusFilter === 'aguardando' ? 'all' : 'aguardando')}
                className={`px-4 py-2 rounded-full font-bold text-xs flex items-center gap-1 ${
                  statusFilter === 'aguardando'
                    ? 'bg-amber-500 text-white'
                    : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                }`}
              >
                <Clock size={12} /> Aguardando ({pendingCount})
              </button>
            )}
            <button
              onClick={() => setContratoFilter(prev => prev === 'pendente' ? 'all' : 'pendente')}
              className={`px-4 py-2 rounded-full font-bold text-xs flex items-center gap-1 ${
                contratoFilter === 'pendente'
                  ? 'bg-amber-500 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
              title="Alunos ativos sem contrato assinado"
            >
              <FileClock size={12} /> Sem contrato ({contratoPendenteCount})
            </button>
            <button
              onClick={() => setContratoFilter(prev => prev === 'assinado' ? 'all' : 'assinado')}
              className={`px-4 py-2 rounded-full font-bold text-xs flex items-center gap-1 ${
                contratoFilter === 'assinado'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              <FileCheck size={12} /> Assinados ({contratoAssinadoCount})
            </button>
            <button
              onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
              className="px-4 py-2 rounded-full font-bold text-xs bg-gray-200 text-gray-700 hover:bg-gray-300 flex items-center gap-1"
              title={sortOrder === 'asc' ? 'Ordenar Z-A' : 'Ordenar A-Z'}
            >
              <ArrowUpDown size={14} />
              {sortOrder === 'asc' ? 'A-Z' : 'Z-A'}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-400">Professor:</label>
            <select 
              value={teacherFilter} 
              onChange={e => setTeacherFilter(e.target.value)}
              className="border px-3 py-2 rounded-lg text-xs"
            >
              <option value="all">Todos</option>
              {teachers.map(teacher => (
                <option key={teacher.id} value={teacher.id}>{teacher.nome}</option>
              ))}
            </select>
          </div>
        </div>
        
        <div className="flex items-center justify-between mb-4">
          <div></div>
          <div className="flex gap-2">
          <LimparCanceladosBotao students={students} turmas={turmas} requestConfirm={requestConfirm} toastMsg={toastMsg} />
          <button
            onClick={printActiveStudents}
            className="border border-slate-300 text-slate-600 px-4 py-2 rounded-full font-semibold text-xs flex gap-2 items-center hover:bg-slate-100 transition-colors"
            title="Imprimir lista de alunos ativos"
          >
            <Printer size={15}/> Imprimir lista
          </button>
          {selectedStudents.length > 0 && (
            <>
              <button 
                onClick={handleBulkPayment}
                className="bg-accent text-white px-4 py-2 rounded-full font-bold flex gap-2 items-center hover:bg-blue-700"
              >
                Dar Baixa ({selectedStudents.length})
              </button>
              <button 
                onClick={handleBulkCancel}
                className="bg-red-500 text-white px-4 py-2 rounded-full font-bold flex gap-2 items-center hover:bg-red-600"
              >
                <X size={16}/> Cancelar Matrícula ({selectedStudents.length})
              </button>
              {/* Excluir apaga o aluno do histórico — só admin. Secretaria cancela. */}
              {role === 'admin' && (
                <button
                  onClick={handleBulkDelete}
                  className="bg-red-700 text-white px-4 py-2 rounded-full font-bold flex gap-2 items-center hover:bg-red-800"
                >
                  <Trash2 size={16}/> Excluir ({selectedStudents.length})
                </button>
              )}
            </>
          )}
          <input
            type="file"
            id="excelUpload"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleExcelUpload}
          />
          <button 
            onClick={() => document.getElementById('excelUpload').click()} 
            className="border border-slate-300 text-slate-600 px-4 py-2 rounded-full font-semibold text-xs flex gap-2 items-center hover:bg-slate-100 transition-colors"
          >
            <FileText size={15}/> Importar Excel
          </button>
        </div>
      </div>
      
      <input
        placeholder="Buscar aluno..."
        className="mb-4 border p-2 rounded-xl w-full"
        value={searchTerm}
        onChange={e => setSearchTerm(e.target.value)}
      />
      
      <Table
        header={[
          <button key="select-all" onClick={toggleAll} className="flex items-center">
            {selectedStudents.length === filteredStudents.length && filteredStudents.length > 0 ? 
              <CheckSquare size={18}/> : <Square size={18}/>
            }
          </button>,
          <span key="nome">Nome do aluno</span>, 
          <span key="contato">Contato do aluno</span>, 
          <span key="curso">Curso</span>, 
          <span key="professor">Professor</span>, 
          <span key="mensalidade">Mensalidade</span>, 
          <span key="vencimento">Vencimento</span>, 
          <span key="frequencia">Frequência</span>,
          <span key="contrato">Contrato</span>,
          <span key="acoes"></span>
        ]}
        data={filteredStudents}
        render={s => s._isPreCad ? (
          <>
            <td key="select" className="px-6 py-3 text-slate-200"><Square size={18} /></td>
            <td key="name" className="px-6 py-3">
              <div className="font-bold text-xs text-slate-800">{s.nome}</div>
              <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-700 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-amber-200 mt-0.5">
                <Clock size={9} /> Aguardando matrícula
              </span>
            </td>
            <td key="contact" className="px-6 py-3">
              <div className="text-xs">{s.celular}</div>
              {s.email && <div className="text-[10px] text-slate-400 mt-0.5">{s.email}</div>}
            </td>
            <td key="course" className="px-6 py-3 text-xs text-slate-400">{s.formaPagamento || '"”'}</td>
            <td key="teacher" className="px-6 py-3 text-xs text-slate-300">"”</td>
            <td key="mensalidade" className="px-6 py-3 text-xs text-slate-300">"”</td>
            <td key="vencimento" className="px-6 py-3 text-xs text-slate-400">{s.diaVencimento ? `Dia ${s.diaVencimento}` : '"”'}</td>
            <td key="freq" className="px-6 py-3 text-xs text-slate-300">"”</td>
            <td key="contrato" className="px-6 py-3 text-xs text-slate-300">"”</td>
            <td key="actions" className="px-6 py-3">
              <button
                onClick={() => setConfirmarMatricula(s)}
                title="Confirmar matrícula"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover transition-colors"
              >
                <CheckCircle size={12} /> Confirmar
              </button>
            </td>
          </>
        ) : (
          <>
            <td key="select" className="px-6 py-3">
              <button onClick={() => toggleStudent(s.id)}>
                {selectedStudents.includes(s.id) ?
                  <CheckSquare size={18} className="text-accent"/> :
                  <Square size={18} className="text-slate-300"/>
                }
              </button>
            </td>
            <td key="name" className="px-6 py-3">
              <div className="flex items-center gap-1.5">
                <div className="font-bold text-xs">{s.name}</div>
                {s.status !== 'cancelado' && (
                  alunosEmTurma.has(s.id)
                    ? <span title="Inserido em turma"><UserCheck size={13} className="text-emerald-500 flex-shrink-0" /></span>
                    : <span title="Sem turma"><UserX size={13} className="text-orange-400 flex-shrink-0" /></span>
                )}
              </div>
              {s.responsibleName && (
                <div className="text-[10px] text-slate-400 mt-0.5">{s.responsibleName}</div>
              )}
              {alunoTurmaMap.has(s.id) && (
                <div className="mt-1">
                  <span className="inline-flex items-center gap-1 bg-[#0e48fe]/8 text-accent text-[10px] font-semibold px-2 py-0.5 rounded-full border border-[#0e48fe]/20">
                    <GraduationCap size={10} />
                    {alunoTurmaMap.get(s.id).nome || alunoTurmaMap.get(s.id).name || 'Turma'}
                  </span>
                  {emVariasTurmas.has(s.id) && <span className="ml-1 text-[10px] font-semibold text-amber-700" title={turmasDoAluno(turmas, s.id).map(t => t.nome).join(' · ')}>+{turmasDoAluno(turmas, s.id).length - 1}</span>}
                </div>
              )}
            </td>
            <td key="contact" className="px-6 py-3">
              <div className="text-xs">{s.contact}</div>
              {s.responsibleContact && (
                <div className="text-[10px] text-slate-400 mt-1">{s.responsibleContact}</div>
              )}
            </td>
            <td key="course" className="px-6 py-3 text-xs">{s.course}</td>
            <td key="teacher" className="px-6 py-3 text-xs">{nomeProfessorExibido(s)}</td>
            <td key="fee" className="px-6 py-3 text-xs">
              {s.status === 'cancelado' ? (
                <span className="text-red-600 font-bold">INATIVO</span>
              ) : (
                `R$ ${Number(s.fee || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}`
              )}
            </td>
            <td key="nextPayment" className="px-6 py-3 text-xs">
              {(() => {
                const next = payments
                  .filter(p => p.studentId === s.id && p.status !== "Pago" && p.status !== "cancelada")
                  .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))[0];
                return next ? formatDate(next.dueDate) : '-';
              })()}
            </td>
            <td key="freq" className="px-6 py-3 text-xs">
              {(() => {
                const aulasAluno = aulasData.filter(a =>
                  (a.chamadas || []).some(c => c.alunoId === s.id)
                );
                if (!aulasAluno.length) return <span className="text-gray-400">"”</span>;
                const presencas = aulasAluno.filter(a =>
                  (a.chamadas || []).find(c => c.alunoId === s.id)?.status === 'presente'
                ).length;
                const pct = Math.round(presencas / aulasAluno.length * 100);
                const cls = pct >= 75 ? 'text-emerald-600' : pct >= 50 ? 'text-amber-600' : 'text-red-600';
                return (
                  <button
                    onClick={() => setFreqAluno({ aluno: s, turma: alunoTurmaMap.get(s.id) || null })}
                    className={`font-semibold ${cls} underline-offset-2 hover:underline cursor-pointer bg-transparent border-none p-0`}
                    title={`${presencas}/${aulasAluno.length} aulas "” clique para ver relatório`}
                  >
                    {pct}%
                  </button>
                );
              })()}
            </td>
            <td key="contrato" className="px-6 py-3">
              {s.status === 'cancelado' ? (
                <span className="text-slate-300">"”</span>
              ) : contratosAssinados[s.id] ? (
                <span className="flex items-center gap-1 text-emerald-600 text-[10px] font-semibold" title={`Assinado por ${contratosAssinados[s.id].nome} em ${contratosAssinados[s.id].timestamp}`}>
                  <FileCheck size={13}/> Assinado
                </span>
              ) : s.contratoEnviadoEm ? (
                <span className="flex items-center gap-1 text-amber-600 text-[10px] font-semibold" title={`Link enviado em ${new Date(s.contratoEnviadoEm).toLocaleDateString('pt-BR')}`}>
                  <FileClock size={13}/> Pendente
                </span>
              ) : (
                <span className="flex items-center gap-1 text-slate-400 text-[10px]">
                  <FileMinus size={13}/> Não enviado
                </span>
              )}
              <ContratoDoAno studentId={s.id} cancelado={s.status === 'cancelado'} contratos={contratosAssinados} renovacao={s.renovacoes?.[ANO_RENOVACAO]} />
            </td>
            <td key="actions" className="px-6 py-3">
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setModal({open: true, type: 'view', data: { ...s, turmaInfo: alunoTurmaMap.get(s.id) || null }})} 
                  aria-label="Visualizar aluno"
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors"
                >
                  <Search size={15}/>
                </button>
                <button
                  onClick={() => { setInserirModal(s); setTurmaSelecionada(''); setFiltroTurmaProf(''); setFiltroTurmaDia(''); }}
                  aria-label="Inserir em turma"
                  className="p-1.5 rounded-lg hover:bg-orange-50 text-orange-400 hover:text-orange-600 transition-colors"
                  title="Inserir em turma"
                >
                  <Users size={15}/>
                </button>
                <button
                  onClick={() => gerarBoletim(s)}
                  disabled={generatingBoletimId === s.id}
                  aria-label="Gerar boletim do aluno"
                  className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-400 hover:text-blue-600 transition-colors disabled:opacity-50"
                  title="Gerar Boletim"
                >
                  {generatingBoletimId === s.id ? <Loader2 size={15} className="animate-spin" /> : <School size={15}/>}
                </button>
                <button
                  onClick={() => setCertificadoAluno({ aluno: s, turma: alunoTurmaMap.get(s.id) || null })}
                  aria-label="Emitir certificado"
                  title="Emitir certificado"
                  className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-500 hover:text-emerald-700 transition-colors"
                >
                  <Award size={15}/>
                </button>
                <button
                  onClick={() => setModal({open: true, type: 'student', data: s})}
                  aria-label="Editar aluno"
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                >
                  <Edit size={15}/>
                </button>
                {s.status === 'cancelado' ? (
                  <button
                    onClick={() => setReativarAluno(s)}
                    aria-label="Reativar matrícula"
                    title="Reativar matrícula"
                    className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-500 hover:text-emerald-700 transition-colors"
                  >
                    <RotateCcw size={15}/>
                  </button>
                ) : (
                  <button
                    onClick={() => setCancelarAlvo({ ids: [s.id], nomes: [s.name] })}
                    aria-label="Cancelar matrícula"
                    title="Cancelar matrícula"
                    className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 hover:text-red-600 transition-colors"
                  >
                    <X size={15}/>
                  </button>
                )}
              </div>
            </td>
          </>
        )}
      />

    </Card>
    {inserirModal && (
      <InserirEmTurmaModal
        aluno={inserirModal}
        onClose={() => setInserirModal(null)}
        turmas={turmas}
        filtroProf={filtroTurmaProf}
        setFiltroProf={setFiltroTurmaProf}
        filtroDia={filtroTurmaDia}
        setFiltroDia={setFiltroTurmaDia}
        turmaSelecionada={turmaSelecionada}
        setTurmaSelecionada={setTurmaSelecionada}
        onConfirm={handleInserirEmTurma}
        inserindo={inserindo}
      />
    )}
    {boletimAluno && (
      <BoletimModal
        aluno={{ ...boletimAluno, teacher: nomeProfessorExibido(boletimAluno) }}
        boletimData={boletimData}
        setBoletimData={setBoletimData}
        loading={loadingBoletim}
        onSave={handleSaveBoletim}
        onClose={() => setBoletimAluno(null)}
      />
    )}
      <ConfirmDialog {...confirmState} onConfirm={handleConfirm} onCancel={handleCancel} />

      {certificadoAluno && (
        <EmitirCertificadoModal
          aluno={certificadoAluno.aluno}
          turma={certificadoAluno.turma}
          toastMsg={toastMsg}
          onClose={() => setCertificadoAluno(null)}
        />
      )}

      {confirmarMatricula && (
        <ConfirmarMatriculaModal
          preCad={confirmarMatricula}
          duplicados={duplicadosPreCad}
          saving={savingConfirmar}
          onClose={() => setConfirmarMatricula(null)}
          onConfirm={(campos) => handleConfirmarMatricula(confirmarMatricula, campos)}
          onReativarExistente={(aluno) => {
            // Ex-aluno voltando pelo formulário online: reativa o cadastro dele
            // e fecha o pré-cadastro junto, em vez de criar um aluno novo.
            setReativarAluno({ ...aluno, _preCadastroId: confirmarMatricula.id });
            setConfirmarMatricula(null);
          }}
          onDescartar={async () => {
            const ativo = duplicadosPreCad.find(s => s.status !== 'cancelado');
            if (await descartarPreCadastro(confirmarMatricula.id, ativo?.id || null, toastMsg)) {
              setConfirmarMatricula(null);
            }
          }}
        />
      )}

      {reativarAluno && (
        <ReativarMatriculaModal
          aluno={reativarAluno}
          turmas={turmas}
          saving={savingReativar}
          onClose={() => setReativarAluno(null)}
          onConfirm={async (params) => {
            setSavingReativar(true);
            const ok = await handleReactivateEnrollment(reativarAluno.id, params, { preCadastroId: reativarAluno._preCadastroId });
            setSavingReativar(false);
            if (ok) setReativarAluno(null);
          }}
        />
      )}

      {cancelarAlvo && (
        <CancelarMatriculaModal
          nomes={cancelarAlvo.nomes}
          resumo={resumoCancelamento}
          saving={savingCancelar}
          onClose={() => setCancelarAlvo(null)}
          onConfirm={executarCancelamento}
        />
      )}

      {freqAluno && (
        <FrequenciaAlunoModal
          aluno={freqAluno.aluno}
          aulas={aulasData}
          turma={freqAluno.turma}
          onClose={() => setFreqAluno(null)}
        />
      )}
    </>
  );
};

export default Students;
