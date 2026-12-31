import React, { useEffect, useRef, useCallback, useMemo, useState } from 'react';
import { X, Search, AlertTriangle, Loader2, CalendarClock, Tag } from 'lucide-react';
import { NIVEIS, DIAS_DISPONIVEIS, CURSOS, BOOKS_POR_CURSO, CURSOS_COM_COMPLEMENTO, HORAS_VIP } from '../../constants/turmasConfig';
import { calcularPrevisaoAulas } from '../../utils/calendarioLetivo';
import { useCalendarioLetivo } from '../../hooks/useCalendarioLetivo';
import { outrasTurmasDoAluno } from '../../utils/movimentacaoTurma';
import { idsDosMembros } from '../../utils/buscarAlunos';

const FieldError = ({ field, formErrors }) =>
  formErrors[field] ? (
    <span className="text-red-500 text-xs ml-2 inline-flex items-center gap-1">
      <AlertTriangle size={12} /> {formErrors[field]}
    </span>
  ) : null;

/**
 * Modal de criação/edição de turma com focus trap e fechar com ESC.
 */
export default function TurmasForm({
  isOpen,
  editingTurma,
  turmas = [],
  professores,
  form,
  formErrors,
  saving,
  selectedAlunos,
  searchAluno,
  alunosFiltrados,
  nomeFinal = '',
  nomeRepetido = false,
  turmaAntigaSemCurso = false,
  complementoSugerido = '',
  onClose,
  onSave,
  onFormChange,
  onAdicionarAluno,
  onRemoverAluno,
  onSearchChange,
}) {
  const firstFocusRef = useRef(null);
  const modalRef = useRef(null);

  // Em dezembro as turmas novas já são do ano seguinte: a previsão usa o
  // calendário letivo do próximo ano.
  const hoje = new Date();
  const anoAtual = hoje.getMonth() === 11 ? hoje.getFullYear() + 1 : hoje.getFullYear();
  const { dados: calendarioAno, loading: loadingCalendario } = useCalendarioLetivo(anoAtual);
  const previsao = useMemo(
    () => calcularPrevisaoAulas(form.horarios, calendarioAno),
    [form.horarios, calendarioAno]
  );

  // Troca de turma: aluno novo aqui que já está em outra turma sai de lá ao
  // salvar, a não ser que a secretaria marque para manter nas duas.
  const [manterNasDuas, setManterNasDuas] = useState(() => new Set());
  const [abertoAntes, setAbertoAntes] = useState(isOpen);
  if (abertoAntes !== isOpen) {
    setAbertoAntes(isOpen);
    setManterNasDuas(new Set());
  }
  const trocas = useMemo(() => {
    const jaEstavam = new Set(idsDosMembros(editingTurma?.alunosIds || []));
    return selectedAlunos
      .filter((a) => !jaEstavam.has(a.id))
      .map((aluno) => ({ aluno, outras: outrasTurmasDoAluno(turmas, aluno.id, editingTurma?.id) }))
      .filter((t) => t.outras.length > 0);
  }, [selectedAlunos, turmas, editingTurma]);
  const alternarManter = (id) => setManterNasDuas((atual) => {
    const novo = new Set(atual);
    if (novo.has(id)) novo.delete(id); else novo.add(id);
    return novo;
  });

  // Foco inicial quando o modal abre
  useEffect(() => {
    if (isOpen && firstFocusRef.current) {
      setTimeout(() => firstFocusRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Fechar com ESC e fazer trap de foco dentro do modal
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.key !== 'Tab' || !modalRef.current) return;

      const focusableSelectors =
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
      const focusable = Array.from(modalRef.current.querySelectorAll(focusableSelectors));
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const clearFieldError = useCallback(
    (field) => {
      if (formErrors[field]) onFormChange({ ...form, _clearError: field });
    },
    [formErrors, form, onFormChange]
  );

  if (!isOpen) return null;

  const usaComplemento = CURSOS_COM_COMPLEMENTO.includes(form.curso);
  const books = BOOKS_POR_CURSO[form.curso] || [];

  const inputCls = (field) =>
    `w-full border rounded-lg px-3 py-2 transition-colors focus:outline-none focus:ring-2 ${
      formErrors[field]
        ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
        : 'border-gray-300 focus:border-accent focus:ring-blue-200'
    }`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="turmas-form-title"
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
    >
      <div
        ref={modalRef}
        className="bg-white p-6 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl"
      >
        {/* Cabeçalho */}
        <div className="flex justify-between items-center mb-5">
          <h3 id="turmas-form-title" className="text-xl font-bold text-gray-900">
            {editingTurma ? 'Editar Turma' : 'Nova Turma'}
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 transition-colors rounded-lg p-1 hover:bg-gray-100"
            aria-label="Fechar modal"
          >
            <X size={22} />
          </button>
        </div>

        {/* Curso + Book (ou aluno/empresa) — formam o nome da turma ao salvar */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label htmlFor="turma-curso" className="block text-sm font-semibold mb-1.5">
              Curso {!turmaAntigaSemCurso && '*'} <FieldError field="curso" formErrors={formErrors} />
            </label>
            <select
              ref={firstFocusRef}
              id="turma-curso"
              value={form.curso || ''}
              onChange={(e) => {
                const curso = e.target.value;
                const books = BOOKS_POR_CURSO[curso] || [];
                onFormChange({ ...form, curso, book: books.length === 1 ? books[0] : '' });
                clearFieldError('curso');
              }}
              className={inputCls('curso')}
              disabled={saving}
            >
              <option value="">Selecione o curso</option>
              {CURSOS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="turma-book" className="block text-sm font-semibold mb-1.5">
              Book
            </label>
            <select
              id="turma-book"
              value={form.book || ''}
              onChange={(e) => onFormChange({ ...form, book: e.target.value })}
              className={inputCls('book')}
              disabled={saving || !form.curso || books.length === 0}
            >
              <option value="">{!form.curso ? 'Escolha o curso primeiro' : books.length ? 'Selecione o book' : 'Sem book'}</option>
              {books.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
        </div>

        {/* VIP: horas por semana. VIP, reforço, conversação e in company: aluno/empresa no nome. */}
        {usaComplemento && (
          <div className="grid grid-cols-2 gap-4 mb-4">
            {form.curso === 'VIP' && (
              <div>
                <label htmlFor="turma-horas-vip" className="block text-sm font-semibold mb-1.5">
                  Horas por semana * <FieldError field="horasVip" formErrors={formErrors} />
                </label>
                <select
                  id="turma-horas-vip"
                  value={form.horasVip || ''}
                  onChange={(e) => { onFormChange({ ...form, horasVip: e.target.value }); clearFieldError('horasVip'); }}
                  className={inputCls('horasVip')}
                  disabled={saving}
                >
                  <option value="">Selecione</option>
                  {HORAS_VIP.map((h) => (
                    <option key={h} value={h}>{h.toLowerCase()} por semana</option>
                  ))}
                </select>
              </div>
            )}
            <div className={form.curso === 'VIP' ? '' : 'col-span-2'}>
              <label htmlFor="turma-complemento" className="block text-sm font-semibold mb-1.5">
                {form.curso === 'IN COMPANY' ? 'Empresa' : 'Aluno(s)'} <FieldError field="complemento" formErrors={formErrors} />
              </label>
              <input
                id="turma-complemento"
                type="text"
                value={form.complemento || ''}
                onChange={(e) => { onFormChange({ ...form, complemento: e.target.value }); clearFieldError('complemento'); }}
                className={inputCls('complemento')}
                placeholder={complementoSugerido || (form.curso === 'IN COMPANY' ? 'Ex.: Santa Rosa' : 'Vem dos alunos adicionados')}
                maxLength={30}
                disabled={saving}
              />
              <p className="text-xs text-gray-400 mt-1">
                {form.curso === 'IN COMPANY' ? 'Nome curto da empresa.' : 'Em branco, usa o primeiro nome dos alunos da turma.'}
              </p>
            </div>
          </div>
        )}

        {/* Nível + Professor */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label htmlFor="turma-nivel" className="block text-sm font-semibold mb-1.5">
              Nível * <FieldError field="nivel" formErrors={formErrors} />
            </label>
            <select
              id="turma-nivel"
              value={form.nivel}
              onChange={(e) => {
                onFormChange({ ...form, nivel: e.target.value });
                clearFieldError('nivel');
              }}
              className={inputCls('nivel')}
              disabled={saving}
            >
              <option value="">Selecione o nível</option>
              {NIVEIS.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>

          {/* Professor */}
          <div>
            <label htmlFor="turma-professor" className="block text-sm font-semibold mb-1.5">
              Professor * <FieldError field="professor" formErrors={formErrors} />
            </label>
            <select
              id="turma-professor"
              value={form.professor}
              onChange={(e) => {
                onFormChange({ ...form, professor: e.target.value });
                clearFieldError('professor');
              }}
              className={inputCls('professor')}
              disabled={saving}
            >
              <option value="">Selecione o professor</option>
              {(professores || []).map((p) => (
                <option key={p.id} value={p.nome}>{p.nome}</option>
              ))}
            </select>
          </div>

        </div>

        {/* Dias e Horários (combinado) */}
        <div className="mb-4">
          <label className="block text-sm font-semibold mb-1.5">
            Dias e Horários * <FieldError field="horarios" formErrors={formErrors} />
          </label>
          <div className={`border rounded-lg p-3 ${formErrors.horarios ? 'border-red-300' : 'border-gray-300'}`}>
            {/* Chips de dias */}
            <div className="flex flex-wrap gap-2">
              {DIAS_DISPONIVEIS.map((dia) => {
                const selected = (form.horarios || []).some((h) => h.dia === dia);
                return (
                  <button
                    key={dia}
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      const current = form.horarios || [];
                      const novo = selected
                        ? current.filter((h) => h.dia !== dia)
                        // Dia novo já vem com o horário do primeiro dia (a secretaria ajusta se for diferente).
                        : [...current, { dia, horario: current[0]?.horario || '', horarioFim: current[0]?.horarioFim || '' }];
                      const sorted = DIAS_DISPONIVEIS
                        .map((d) => novo.find((h) => h.dia === d))
                        .filter(Boolean);
                      onFormChange({ ...form, horarios: sorted });
                      clearFieldError('horarios');
                    }}
                    className={`px-3 py-1 rounded-full text-sm font-medium border transition-colors ${
                      selected
                        ? 'bg-accent text-white border-accent'
                        : 'bg-white text-gray-600 border-gray-300 hover:border-accent hover:text-accent'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {dia}
                  </button>
                );
              })}
            </div>

            {/* Inputs de horário por dia */}
            {(form.horarios || []).length > 0 ? (
              <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                {(form.horarios || []).map((entry, idx) => (
                  <div key={entry.dia} className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-accent w-16 flex-shrink-0">{entry.dia}</span>

                    {/* Início */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-gray-400 whitespace-nowrap">Início</span>
                      <input
                        type="time"
                        value={entry.horario}
                        onChange={(e) => {
                          const novo = form.horarios.map((h, i) =>
                            i === idx ? { ...h, horario: e.target.value } : h
                          );
                          onFormChange({ ...form, horarios: novo });
                          clearFieldError('horarios');
                        }}
                        className={`border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent transition-colors ${
                          !entry.horario && formErrors.horarios ? 'border-red-300' : 'border-gray-300'
                        }`}
                        disabled={saving}
                      />
                    </div>

                    <span className="text-gray-300">–</span>

                    {/* Término */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-gray-400 whitespace-nowrap">Término</span>
                      <input
                        type="time"
                        value={entry.horarioFim || ''}
                        onChange={(e) => {
                          const novo = form.horarios.map((h, i) =>
                            i === idx ? { ...h, horarioFim: e.target.value } : h
                          );
                          onFormChange({ ...form, horarios: novo });
                          clearFieldError('horarios');
                        }}
                        className={`border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent transition-colors ${
                          !entry.horarioFim && formErrors.horarios ? 'border-red-300' : 'border-gray-300'
                        }`}
                        disabled={saving}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-400 text-center mt-3">Selecione ao menos um dia acima</p>
            )}
          </div>

          {/* Previsão de aulas/horas até o fim do ano letivo, cruzando os dias
              escolhidos acima com o calendário letivo (feriados + recesso). */}
          {(form.horarios || []).length > 0 && (
            <div className="mt-2 flex items-center gap-2 text-xs">
              <CalendarClock size={14} className="text-gray-400 flex-shrink-0" />
              {loadingCalendario ? (
                <span className="text-gray-400">Calculando previsão de aulas...</span>
              ) : previsao === null ? (
                <span className="text-amber-600">
                  Calendário letivo de {anoAtual} ainda não cadastrado — cadastre na aba Calendário pra ver a previsão de aulas.
                </span>
              ) : (
                <span className="text-gray-600">
                  <strong className="text-accent">≈ {previsao.aulas} aula{previsao.aulas !== 1 ? 's' : ''}</strong>
                  {previsao.horas > 0 && <> · <strong className="text-accent">{previsao.horas.toFixed(1)}h</strong></>}
                  {' '}até o fim do ano letivo ({previsao.fimAno.split('-').reverse().join('/')})
                </span>
              )}
            </div>
          )}
        </div>

        {/* Máx + Total Aulas */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label htmlFor="turma-max" className="block text-sm font-semibold mb-1.5">
              Máximo de Alunos * <FieldError field="maxAlunos" formErrors={formErrors} />
            </label>
            <input
              id="turma-max"
              type="number"
              value={form.maxAlunos}
              onChange={(e) => {
                onFormChange({ ...form, maxAlunos: e.target.value === '' ? '' : parseInt(e.target.value, 10) });
                clearFieldError('maxAlunos');
              }}
              className={inputCls('maxAlunos')}
              min="1" max="30" placeholder="15"
              disabled={saving}
            />
          </div>
          <div>
            <label htmlFor="turma-total-aulas" className="block text-sm font-semibold mb-1.5">
              Total de Aulas Previstas
            </label>
            <input
              id="turma-total-aulas"
              type="number"
              value={form.totalAulas}
              onChange={(e) => onFormChange({ ...form, totalAulas: e.target.value === '' ? '' : parseInt(e.target.value, 10) })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent transition-colors"
              min="1" max="200" placeholder="40"
              disabled={saving}
            />
            {previsao && previsao.aulas > 0 && Number(form.totalAulas) !== previsao.aulas ? (
              <button
                type="button"
                onClick={() => onFormChange({ ...form, totalAulas: previsao.aulas })}
                disabled={saving}
                className="text-xs text-accent hover:underline mt-1"
              >
                Usar a previsão do calendário: {previsao.aulas} aulas
              </button>
            ) : (
              <p className="text-xs text-gray-400 mt-1">Quantidade total de aulas planejadas</p>
            )}
          </div>
        </div>

        {/* Horas por mês — usado no custo do professor no relatório gerencial */}
        <div className="mb-4">
          <label htmlFor="turma-horas-mes" className="block text-sm font-semibold mb-1.5">
            Horas de aula por mês
          </label>
          <input
            id="turma-horas-mes"
            type="number"
            value={form.horasMensais ?? ''}
            onChange={(e) => onFormChange({ ...form, horasMensais: e.target.value === '' ? '' : (parseFloat(e.target.value) || 0) })}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent transition-colors"
            min="0" max="60" step="0.5" placeholder="4"
            disabled={saving}
          />
          <p className="text-xs text-gray-400 mt-1">
            Calculado pelos horários (horas por semana x 4). Pode mudar se precisar. Usado no custo do professor por turma.
          </p>
        </div>

        {/* Busca de Alunos */}
        <div className="mb-4">
          <label htmlFor="turma-search-aluno" className="block text-sm font-semibold mb-1.5">
            Adicionar Alunos
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              id="turma-search-aluno"
              type="text"
              value={searchAluno}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-colors"
              placeholder="Buscar alunos para adicionar..."
              disabled={saving}
              autoComplete="off"
            />
            {searchAluno && alunosFiltrados.length > 0 && (
              <div className="absolute top-full left-0 right-0 bg-white border border-t-0 rounded-b-lg max-h-40 overflow-y-auto z-10 shadow-lg">
                {alunosFiltrados.slice(0, 8).map((aluno) => (
                  <button
                    key={aluno.id}
                    onClick={() => onAdicionarAluno(aluno)}
                    disabled={saving || !!selectedAlunos.find((a) => a.id === aluno.id)}
                    className="w-full text-left px-3 py-2 hover:bg-gray-100 flex justify-between items-center disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <span className="font-medium">{aluno.name}</span>
                    <span className="text-xs text-gray-500">{aluno.course || 'Sem curso'}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Alunos Selecionados */}
        {selectedAlunos.length > 0 && (
          <div className="mb-5">
            <label className="block text-sm font-semibold mb-1.5">
              Alunos da Turma ({selectedAlunos.length}/{form.maxAlunos})
              {selectedAlunos.length >= form.maxAlunos && (
                <span className="text-orange-600 text-xs ml-2">Turma lotada</span>
              )}
            </label>
            <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-3 bg-gray-50 rounded-lg border border-gray-200">
              {selectedAlunos.map((aluno) => (
                <div
                  key={aluno.id}
                  className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full flex items-center gap-2 text-sm"
                >
                  <span>{aluno.name}</span>
                  <button
                    onClick={() => onRemoverAluno(aluno.id)}
                    disabled={saving}
                    className="text-blue-600 hover:text-blue-800 disabled:opacity-50 transition-colors"
                    aria-label={`Remover ${aluno.name}`}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
            {selectedAlunos.length >= form.maxAlunos && (
              <p className="text-xs text-orange-600 mt-1 flex items-center gap-1">
                <AlertTriangle size={12} />
                Limite atingido. Aumente o máximo ou remova alguns alunos.
              </p>
            )}
            {trocas.length > 0 && (
              <div className="mt-2 rounded-lg border border-warning bg-warning-bg px-3 py-2.5 text-xs text-warning-fg">
                <p className="font-semibold mb-1">Troca de turma: ao salvar, estes alunos saem da turma antiga</p>
                {trocas.map(({ aluno, outras }) => (
                  <label key={aluno.id} className="flex items-start gap-2 py-0.5 cursor-pointer">
                    <input type="checkbox" className="mt-0.5" checked={!manterNasDuas.has(aluno.id)} onChange={() => alternarManter(aluno.id)} disabled={saving} />
                    <span><strong>{aluno.name}</strong> sai de {outras.map((t) => t.nome || 'turma sem nome').join(', ')}</span>
                  </label>
                ))}
                <p className="mt-1">Desmarque para manter o aluno nas duas turmas (reforço, VIP + grupo). Chamadas e notas antigas continuam no histórico.</p>
              </div>
            )}
          </div>
        )}

        {/* Prévia do nome + botões. O nome é montado e gravado ao clicar em
            Criar turma / Salvar (padrão A: curso + book · dias hora). */}
        <div className="sticky bottom-0 -mx-6 -mb-6 px-6 py-4 bg-white border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-gray-500 flex items-center gap-1"><Tag size={12} /> Vai se chamar <FieldError field="nome" formErrors={formErrors} /></p>
            <p className="font-semibold text-gray-900 truncate" title={nomeFinal}>
              {nomeFinal || <span className="text-gray-400 font-normal">escolha o curso e os dias</span>}
            </p>
            {nomeRepetido && (
              <p className="text-xs text-amber-600">Já existe uma turma com esse nome, então o professor entrou no final.</p>
            )}
            {turmaAntigaSemCurso && (
              <p className="text-xs text-amber-600">Turma antiga sem curso: escolha o curso para o nome entrar no padrão.</p>
            )}
          </div>
          <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors text-sm font-medium"
          >
            Cancelar
          </button>
          <button
            onClick={() => onSave({ manterNasDuas: [...manterNasDuas] })}
            disabled={saving}
            className="bg-accent text-white px-4 py-2 rounded-lg hover:bg-[#0048b3] disabled:opacity-50 flex items-center gap-2 transition-colors text-sm font-semibold"
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            {editingTurma ? 'Salvar Alterações' : 'Criar Turma'}
          </button>
          </div>
        </div>
      </div>
    </div>
  );
}
