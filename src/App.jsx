import { useState, useEffect, lazy, Suspense } from 'react';
import { PageLoader, RequireAdminAuth, RequireProfessorAuth } from './components/auth/RequireAuth';
import ProfessoresAdmin from './pages/ProfessoresAdmin';
import { useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth, db } from './firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { TITULOS_ADMIN } from './utils/rotasAdmin';
import { AuthProvider, useAuthContext } from './context/AuthContext';
import { Users, LayoutDashboard, FileText, PieChart, PlusCircle, Calendar, ClipboardCheck, UserPlus, Menu, Sparkles, MessageSquare, BookOpen, SlidersHorizontal, Award, RefreshCw, GraduationCap } from 'lucide-react';
import EmitirCertificadoModal from './components/students/EmitirCertificadoModal';
import FichaAluno from './components/students/FichaAluno';
import { PlacementTests, PlacementPublic } from './pages/placementLazy';

import {
  Modal,
  Logo,
  Nav
} from './components';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { StudentForm, PaymentForm, EditDueDateForm, NovaCobrancaForm, ExpenseForm, LeadForm } from './components/forms';
import { AppProvider } from './context';
import { 
  useStudentActions, 
  usePaymentActions, 
  useExpenseActions, 
  useLeadActions, 
  usePrintActions,
  usePage,
  useModal,
  useToast,
  useSearch,
  useFinanceFilters,
  useExpenseFilters,
  useDashboardRange,
  useStudents,
  usePayments,
  useExpenses,
  useLeads,
  useDashboardStats,
  useFinanceData,
  useSaving,
  usePaymentSaving,
  useExpenseSaving,
  useUser,
  useProfessoresData
} from './hooks';

// Lazy loading de páginas para melhor performance
const Dashboard = lazy(() => import('./pages/Dashboard').then(m => ({ default: m.Dashboard })));
const Students = lazy(() => import('./pages/Students').then(m => ({ default: m.Students })));
const Finance = lazy(() => import('./pages/Finance').then(m => ({ default: m.Finance })));
const Expenses = lazy(() => import('./pages/Expenses').then(m => ({ default: m.Expenses })));
const Leads = lazy(() => import('./pages/Leads').then(m => ({ default: m.Leads })));
const AIManager = lazy(() => import('./pages/AIManager'));
const CalendarPage = lazy(() => import('./pages/Calendar'));
const ContratoAssinatura = lazy(() => import('./pages/ContratoAssinatura'));
const Vendas = lazy(() => import('./pages/Vendas'));
const Recibo = lazy(() => import('./pages/Recibo'));
const PaymentLink = lazy(() => import('./pages/PaymentLink'));
const Agenda = lazy(() => import('./pages/Agenda'));
const Turmas = lazy(() => import('./pages/Turmas'));
const ParametrosPage = lazy(() => import('./pages/ParametrosPage'));
const Renovacao = lazy(() => import('./pages/Renovacao'));
const RenovarMatricula = lazy(() => import('./pages/RenovarMatricula'));
const ProfessorDashboard = lazy(() => import('./pages/ProfessorDashboard'));
const Notas = lazy(() => import('./pages/Notas'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const ProfessorLoginPage = lazy(() => import('./pages/ProfessorLoginPage'));
const Recados = lazy(() => import('./pages/Recados').then(m => ({ default: m.Recados })));
const AulasAdmin = lazy(() => import('./pages/AulasAdmin'));
const Registro = lazy(() => import('./pages/Registro'));
const VerificarCertificado = lazy(() => import('./pages/VerificarCertificado'));
import { BrowserRouter as Router, Routes, Route, Navigate, useParams } from 'react-router-dom';

// As páginas mobile do professor (home, frequencia, notas, avisos, tarefas,
// wiki, historico, relatorio-notas) foram removidas: o painel cobre tudo.
// Links antigos (favoritos, apps instalados) caem no painel.
function RedirectParaPainelProfessor() {
  const { professorSlug } = useParams();
  return <Navigate to={`/professor/${professorSlug}`} replace />;
}

function AppContent() {
  const navigate = useNavigate();
  const { user: authUser, role } = useAuthContext();
  const [sidebarMode, setSidebarMode] = useState('open'); // 'open' | 'mini' | 'closed'
  const [recadosNaoLidos, setRecadosNaoLidos] = useState(0);
  const [certificadoAluno, setCertificadoAluno] = useState(null); // { aluno, turma } | null

  /* ================= CONTEXT (usando hooks seletores para performance) ================= */
  const { page, setPage } = usePage();
  const { modal, setModal } = useModal();
  const { toast, toastMsg } = useToast();
  const { searchTerm, setSearchTerm } = useSearch();
  const { filterMonth, setFilterMonth, filterYear, setFilterYear, filterStatus, setFilterStatus } = useFinanceFilters();
  const { dashboardRange, setDashboardRange } = useDashboardRange();
  const { 
    expenseMonth, 
    setExpenseMonth, 
    expenseYear, 
    setExpenseYear, 
    expenseView, 
    setExpenseView,
    expenseCategorySelect,
    setExpenseCategorySelect,
    expenseCategoryOther
  } = useExpenseFilters();

  
  // Listener em tempo real para recados não lidos
  useEffect(() => {
    const q = query(collection(db, 'recados'), where('lido', '==', false));
    const unsub = onSnapshot(q, snap => setRecadosNaoLidos(snap.size));
    return unsub;
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setSidebarMode('closed');
      } else {
        setSidebarMode(prev => prev === 'closed' ? 'open' : prev);
      }
    };
    
    // Executar na montagem
    handleResize();
    
    // Escutar mudanças de tamanho
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  const { saving, setSaving } = useSaving();
  const { paymentSaving } = usePaymentSaving();
  const { expenseSaving, setExpenseSaving } = useExpenseSaving();
  const user = useUser();
  const students = useStudents();
  const payments = usePayments();
  const expenses = useExpenses();
  const leads = useLeads();
  const professores = useProfessoresData();
  const { stats, teacherStats, filteredExpenses, monthlyData, dataLoading } = useDashboardStats();
  const { financeStats, filteredPayments } = useFinanceData();
  // Despesas calcula os próprios cortes (realizado x a pagar) — sem useExpenseData.

  /* ================= ACTIONS ================= */
  const { saveStudent, handleCancelEnrollment, handleReactivateEnrollment, handleDeleteStudent, handleExcelUpload } = useStudentActions(user, modal, toastMsg, setModal, setSaving);
  const { savePayment, handleEditDueDate, handleAddPayment, handleUndoPayment } = usePaymentActions(modal, toastMsg, setModal, setSaving);
  const { saveExpense, handleDeleteExpense, marcarDespesaPaga, reabrirDespesa, gerarRecorrentes } = useExpenseActions(user, modal, toastMsg, setModal, setExpenseSaving);
  const { saveLead } = useLeadActions(user, modal, toastMsg, setModal, setSaving);
  const { printDashboard, printFicha } = usePrintActions(dashboardRange, stats, monthlyData, teacherStats, filteredExpenses, modal, payments, professores);

  /* ================= RENDER ================= */
  return (
    <div className="bg-pattern flex min-h-screen text-content-strong">
      
      {/* Print Styles */}
      <style>{`
        @media print {
          aside { display: none !important; }
          header { display: none !important; }
          .no-print { display: none !important; }
          main { margin-left: 0 !important; }
          body { background: white !important; }
        }
      `}</style>

      {/* SIDEBAR */}
      <aside className={`bg-white border-r border-slate-200 fixed h-full flex flex-col transition-all duration-300 ease-in-out z-20 shadow-lg ${
        sidebarMode === 'open' ? 'w-60 translate-x-0' :
        sidebarMode === 'mini' ? 'w-16 translate-x-0' :
        'w-60 -translate-x-full'
      }`}>
        <Logo collapsed={sidebarMode === 'mini'} />

        {/* Nav items — scrollável */}
        <nav className={`sidebar-nav flex-1 overflow-y-auto py-3 space-y-0.5 ${sidebarMode === 'mini' ? 'px-1' : 'px-3'}`}>
          {/* Dashboard */}
          <Nav collapsed={sidebarMode === 'mini'} icon={<LayoutDashboard size={16} />} label="Dashboard" active={page==="dashboard"} onClick={()=>setPage("dashboard")} />

          {/* PEDAGÓGICO */}
          <Nav collapsed={sidebarMode === 'mini'} icon={<Users size={16} />} label="Alunos" active={page==="students"} onClick={()=>setPage("students")} />
          <Nav collapsed={sidebarMode === 'mini'} icon={<RefreshCw size={16} />} label="Renovação 2027" active={page==="renovacao"} onClick={()=>setPage("renovacao")} />
          <Nav collapsed={sidebarMode === 'mini'} icon={<Users size={16} />} label="Turmas" active={page==="turmas"} onClick={()=>setPage("turmas")} />
          {(role === 'admin' || role === 'secretaria') && (
            <Nav collapsed={sidebarMode === 'mini'} icon={<BookOpen size={16} />} label="Aulas" active={page==="aulas"} onClick={()=>setPage("aulas")} />
          )}
          {(role === 'admin' || role === 'secretaria') && (
            <Nav collapsed={sidebarMode === 'mini'} icon={<ClipboardCheck size={16} />} label="Agenda" active={page==="agenda"} onClick={()=>setPage("agenda")} />
          )}
          {role === 'admin' && (
            <Nav collapsed={sidebarMode === 'mini'} icon={<Calendar size={16} />} label="Calendário" active={page==="calendar"} onClick={()=>setPage("calendar")} />
          )}

          {/* COMERCIAL */}
          <Nav collapsed={sidebarMode === 'mini'} icon={<UserPlus size={16} />} label="Leads" active={page==="leads"} onClick={()=>setPage("leads")} />
          {(role === 'admin' || role === 'secretaria') && <Nav collapsed={sidebarMode === 'mini'} icon={<GraduationCap size={16} />} label="Placement tests" active={page==="placement"} onClick={()=>setPage("placement")} />}
          <Nav collapsed={sidebarMode === 'mini'} icon={<FileText size={16} />} label="Vendas" active={page==="vendas"} onClick={()=>setPage("vendas")} />

          {/* FINANCEIRO */}
          <Nav collapsed={sidebarMode === 'mini'} icon={<FileText size={16} />} label="Financeiro" active={page==="finance"} onClick={()=>setPage("finance")} />
          <Nav collapsed={sidebarMode === 'mini'} icon={<PieChart size={16} />} label="Despesas" active={page==="expenses"} onClick={()=>setPage("expenses")} />

          {/* GESTÃO (Admin only) */}
          {role === 'admin' && (
            <>
              <Nav collapsed={sidebarMode === 'mini'} icon={<Users size={16} />} label="Professores" active={page==="professores"} onClick={()=>setPage("professores")} />
              <Nav collapsed={sidebarMode === 'mini'} icon={<SlidersHorizontal size={16} />} label="Parâmetros" active={page==="config"} onClick={()=>setPage("config")} />
              <Nav
                collapsed={sidebarMode === 'mini'}
                icon={
                  <span className="relative">
                    <MessageSquare size={16} />
                    {recadosNaoLidos > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[9px] font-bold w-4 h-4 flex items-center justify-center rounded-full leading-none">
                        {recadosNaoLidos > 9 ? '9+' : recadosNaoLidos}
                      </span>
                    )}
                  </span>
                }
                label="Recados"
                active={page==="recados"}
                onClick={()=>setPage("recados")}
              />
              <Nav collapsed={sidebarMode === 'mini'} icon={<Sparkles size={16} />} label="IA Gerencial" active={page==="ia"} onClick={()=>setPage("ia")} />
            </>
          )}
        </nav>

        {/* Usuário logado na parte inferior da sidebar */}
        <div className="flex-shrink-0 border-t border-slate-100 py-3">
          {sidebarMode === 'mini' ? (
            <div className="flex justify-center">
              {authUser?.photoURL ? (
                <img src={authUser.photoURL} alt="" title={authUser?.displayName || authUser?.email} className="w-8 h-8 rounded-full border-2 border-slate-200 cursor-pointer" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#0e48fe]/10 flex items-center justify-center text-sm font-bold text-accent cursor-pointer" title={authUser?.displayName || authUser?.email}>
                  {(authUser?.displayName || authUser?.email || '?')[0].toUpperCase()}
                </div>
              )}
            </div>
          ) : (
            <div className="px-4">
              <div className="flex items-center gap-2.5 mb-2">
                {authUser?.photoURL ? (
                  <img src={authUser.photoURL} alt="" className="w-8 h-8 rounded-full border-2 border-slate-200 flex-shrink-0" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#0e48fe]/10 flex items-center justify-center text-sm font-bold text-accent flex-shrink-0">
                    {(authUser?.displayName || authUser?.email || '?')[0].toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-700 truncate leading-tight">{authUser?.displayName || authUser?.email}</p>
                  <p className="text-[11px] text-slate-400 leading-tight mt-0.5 capitalize">
                    {role === 'admin' ? 'Administrador' : role === 'secretaria' ? 'Secretaria' : role}
                  </p>
                </div>
              </div>
              <button
                onClick={() => signOut(auth).then(() => navigate('/login'))}
                className="w-full text-[11px] text-slate-500 hover:text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors text-left"
              >
                Sair da conta
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Overlay para mobile */}
      {sidebarMode === 'open' && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-10 lg:hidden transition-opacity duration-300"
          onClick={() => setSidebarMode('closed')}
          aria-hidden="true"
        />
      )}

      {/* MAIN */}
      <main className={`flex-1 transition-all duration-300 ease-in-out ${
        sidebarMode === 'open' ? 'ml-60' :
        sidebarMode === 'mini' ? 'ml-16' :
        'ml-0'
      }`}>

        {/* HEADER */}
        <header className="bg-white border-b px-6 py-3.5 flex justify-between items-center sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setSidebarMode(prev => prev === 'open' ? 'closed' : 'open');
                } else {
                  setSidebarMode(prev => prev === 'open' ? 'mini' : 'open');
                }
              }}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-500"
              aria-label="Toggle menu"
            >
              <Menu size={20} />
            </button>
            <h1 className="font-semibold text-slate-800 text-base">
              {TITULOS_ADMIN[page]}
            </h1>
          </div>

          <div className="flex gap-2 items-center">
            {page !== "dashboard" && page !== "renovacao" && page !== "placement" && (
              <button
                onClick={() => setModal({ open: true, type: page === 'expenses' ? 'expense' : 'student' })}
                className="bg-accent text-white px-4 py-2 rounded-full font-semibold text-sm flex gap-2 items-center hover:bg-accent-hover transition-colors"
              >
                <PlusCircle size={15}/> Novo
              </button>
            )}
          </div>
        </header>

        {/* CONTENT */}
        <div className="p-8 space-y-8">
          <Suspense fallback={<PageLoader />}>
            {page === "dashboard" && <Dashboard 
              dashboardRange={dashboardRange}
              setDashboardRange={setDashboardRange}
              printDashboard={printDashboard}
              stats={stats}
              monthlyData={monthlyData}
              teacherStats={teacherStats}
              filteredExpenses={filteredExpenses}
              students={students}
              payments={payments}
              professores={professores}
              role={role}
              dataLoading={dataLoading}
            />}

            {page === "students" && <Students
              students={students}
              payments={payments}
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              setModal={setModal}
              handleCancelEnrollment={handleCancelEnrollment}
              handleReactivateEnrollment={handleReactivateEnrollment}
              handleDeleteStudent={handleDeleteStudent}
              handleExcelUpload={handleExcelUpload}
              dashboardRange={dashboardRange}
              role={role}
            />}

            {page === "finance" && <Finance 
              students={students}
              payments={payments}
              filterMonth={filterMonth}
              setFilterMonth={setFilterMonth}
              filterYear={filterYear}
              setFilterYear={setFilterYear}
              filterStatus={filterStatus}
              setFilterStatus={setFilterStatus}
              financeStats={financeStats}
              filteredPayments={filteredPayments}
              setModal={setModal}
              handleUndoPayment={handleUndoPayment}
            />}

            {page === "ia" && (
              role === 'admin'
                ? <AIManager
                    students={students}
                    payments={payments}
                    expenses={expenses}
                    leads={leads}
                    filterMonth={filterMonth}
                    filterYear={filterYear}
                  />
                : <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                    <Sparkles size={40} className="mb-3 opacity-30" />
                    <p className="font-medium">Acesso restrito ao administrador</p>
                  </div>
            )}

            {page === "expenses" && <Expenses 
              expenseView={expenseView}
              setExpenseView={setExpenseView}
              expenseMonth={expenseMonth}
              setExpenseMonth={setExpenseMonth}
              expenseYear={expenseYear}
              setExpenseYear={setExpenseYear}
              expenses={expenses}
              setModal={setModal}
              handleDeleteExpense={handleDeleteExpense}
              marcarDespesaPaga={marcarDespesaPaga} reabrirDespesa={reabrirDespesa} gerarRecorrentes={gerarRecorrentes}
            />}

            {page === "leads" && <Leads setModal={setModal} leads={leads} />}

            {page === "calendar" && <CalendarPage />}

            {page === "agenda" && (role === 'admin' || role === 'secretaria') && <Agenda students={students} />}

            {page === "turmas" && <Turmas students={students} />}

            {page === "vendas" && <Vendas />}
            {page === "placement" && (role === 'admin' || role === 'secretaria') && <PlacementTests />}
            {page === "recados" && <Recados />}
            {page === "professores" && role === 'admin' && <ProfessoresAdmin />}
            {page === "config" && role === 'admin' && <ParametrosPage />}
            {page === "renovacao" && (role === 'admin' || role === 'secretaria') && <Renovacao />}
            {page === "aulas" && (role === 'admin' || role === 'secretaria') && <AulasAdmin />}
          </Suspense>
        </div>
      </main>

      {/* MODAL */}
      {modal.open && modal.type !== 'view' && (
        <Modal onClose={()=>setModal({open:false,type:null,data:null})}>
          {modal.type === 'student' && (
            <StudentForm 
              modal={modal}
              saving={saving}
              onSubmit={saveStudent}
              onCancel={()=>setModal({open:false,type:null,data:null})}
            />
          )}

          {modal.type === 'payment' && (
            <PaymentForm 
              modal={modal}
              paymentSaving={paymentSaving}
              onSubmit={savePayment}
              onCancel={()=>setModal({open:false,type:null,data:null})}
            />
          )}

          {modal.type === 'edit-payment' && (
            <PaymentForm
              modal={modal}
              paymentSaving={paymentSaving}
              onSubmit={savePayment}
              onCancel={()=>setModal({open:false,type:null,data:null})}
              isEdit={true}
            />
          )}

          {modal.type === 'edit-due-date' && (
            <EditDueDateForm
              modal={modal}
              saving={paymentSaving}
              onSubmit={handleEditDueDate}
              onCancel={()=>setModal({open:false,type:null,data:null})}
            />
          )}

          {modal.type === 'new-charge' && (
            <NovaCobrancaForm
              students={students}
              saving={paymentSaving}
              onSubmit={handleAddPayment}
              onCancel={()=>setModal({open:false,type:null,data:null})}
            />
          )}

          {modal.type === 'expense' && (
            <ExpenseForm 
              modal={modal}
              expenseSaving={expenseSaving}
              expenseCategorySelect={expenseCategorySelect}
              setExpenseCategorySelect={setExpenseCategorySelect}
              expenseCategoryOther={expenseCategoryOther}
              onSubmit={saveExpense}
              onCancel={()=>setModal({open:false,type:null,data:null})}
            />
          )}

          {modal.type === 'lead' && (
            <LeadForm 
              modal={modal}
              saving={saving}
              onSubmit={saveLead}
              onCancel={()=>setModal({open:false,type:null,data:null})}
            />
          )}


        </Modal>
      )}

      {modal.open && modal.type === 'view' && modal.data && (
        <FichaAluno
          aluno={modal.data}
          onClose={() => setModal({ open: false, type: null, data: null })}
          onImprimir={printFicha}
          onCertificado={() => setCertificadoAluno({ aluno: modal.data, turma: modal.data.turmaInfo || null })}
          onVerTurma={() => { setModal({ open: false, type: null, data: null }); setPage('turmas'); }}
        />
      )}

      {certificadoAluno && (
        <EmitirCertificadoModal
          aluno={certificadoAluno.aluno}
          turma={certificadoAluno.turma}
          toastMsg={toastMsg}
          onClose={() => setCertificadoAluno(null)}
        />
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 bg-accent text-white px-6 py-3 rounded-xl shadow-xl">
          {toast}
        </div>
      )}

    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
    <Router>
      <AuthProvider>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Páginas públicas */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/professor-login" element={<ProfessorLoginPage />} />
            <Route path="/registro" element={<Registro />} />
            <Route path="/verificar" element={<VerificarCertificado />} />
            <Route path="/verificar/:codigo" element={<VerificarCertificado />} />
            <Route path="/contrato/:id" element={<ContratoAssinatura />} />
            <Route path="/renovar/:codigo" element={<RenovarMatricula />} />
            <Route path="/recibo/:id" element={<Recibo />} />
            <Route path="/pagamento/:paymentId" element={<PaymentLink />} />
            <Route path="/notas/view/:turmaId/:semestre" element={<Notas readOnly={true} />} />
            <Route path="/placement/:test" element={<PlacementPublic />} />

            {/* Rotas do professor (magic link) */}
            <Route path="/professor/dashboard" element={<Navigate to="/" replace />} />
            <Route
              path="/professor/:professorSlug"
              element={
                <RequireProfessorAuth>
                  <ProfessorDashboard />
                </RequireProfessorAuth>
              }
            />
            <Route
              path="/professor/:professorSlug/*"
              element={
                <RequireProfessorAuth>
                  <RedirectParaPainelProfessor />
                </RequireProfessorAuth>
              }
            />

            {/* Painel admin (Google Sign-In) */}
            <Route
              path="*"
              element={
                <RequireAdminAuth>
                  <AppProvider>
                    <AppContent />
                  </AppProvider>
                </RequireAdminAuth>
              }
            />
          </Routes>
        </Suspense>
      </AuthProvider>
    </Router>
    </ErrorBoundary>
  );
}