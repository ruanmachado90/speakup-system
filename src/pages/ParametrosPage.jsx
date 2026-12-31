import { useState, useEffect } from 'react';
import { Save, RotateCcw, Info } from 'lucide-react';
import { useParametrosData } from '../hooks';
import { PARAMETROS_PADRAO } from '../config/parametros';
import { GRUPOS } from '../utils/despesasAnalise';
import { CURSOS } from '../constants/turmasConfig';

// Grupos de custo que aceitam orçamento próprio. 'Outros' e o legado de folha
// ficam fora: são caixas de passagem, não linha de orçamento.
const GRUPOS_ORCAMENTO = GRUPOS.filter((g) => g.faixa);

const CAMPOS = [
  {
    grupo: 'Custo do professor',
    itens: [
      { chave: 'valorHoraAula', label: 'Valor da hora-aula (R$)', hint: 'O que o professor recebe por hora-aula.' },
      { chave: 'encargosProfessorPct', label: 'Encargos sobre a hora-aula (%)', hint: 'CLT: FGTS 8% + INSS 20% + provisão de 13º/férias + RAT ≈ 70%. PJ/MEI: 0%.' },
      { chave: 'horasMensaisPadraoTurma', label: 'Horas/mês padrão da turma', hint: 'Usado quando a turma não tem "Horas por mês" cadastrado. Custo da turma = horas × hora-aula × (1 + encargos).' },
    ],
  },
  {
    grupo: 'Metas para alertas do relatório',
    itens: [
      { chave: 'metaChurnPct', label: 'Churn mensal máximo (%)', hint: 'Acima disso o relatório dispara alerta crítico.' },
      { chave: 'metaInadimplenciaPct', label: 'Inadimplência máxima (% da receita prevista)', hint: 'Acima disso o relatório dispara alerta crítico.' },
      { chave: 'metaOcupacaoPct', label: 'Ocupação mínima por turma (%)', hint: 'Turmas abaixo disso aparecem como alerta.' },
    ],
  },
];

export default function ParametrosPage() {
  const { parametros, parametrosLoading, salvarParametros } = useParametrosData();
  const [form, setForm] = useState(parametros);
  const [salvando, setSalvando] = useState(false);
  const [feedback, setFeedback] = useState(null); // { tipo, msg }

  // Sincroniza o form quando os parâmetros salvos chegam/mudam (e não estamos editando).
  useEffect(() => {
    if (!parametrosLoading) setForm(parametros);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parametrosLoading, JSON.stringify(parametros)]);

  const alterado = JSON.stringify(form) !== JSON.stringify(parametros);

  const setCampo = (chave, valor) => {
    setForm((f) => ({ ...f, [chave]: valor }));
    setFeedback(null);
  };

  const setOrcamento = (grupo, valor) => {
    setForm((f) => ({ ...f, orcamentoDespesas: { ...(f.orcamentoDespesas || {}), [grupo]: valor } }));
    setFeedback(null);
  };

  const setPreco = (curso, valor) => {
    setForm((f) => ({ ...f, precoPorCurso: { ...(f.precoPorCurso || {}), [curso]: valor } }));
    setFeedback(null);
  };

  const handleSalvar = async () => {
    // Valida: todos numéricos e >= 0
    for (const chave of Object.keys(PARAMETROS_PADRAO)) {
      const v = Number(form[chave]);
      if (!Number.isFinite(v) || v < 0) {
        setFeedback({ tipo: 'erro', msg: 'Todos os campos devem ser números maiores ou iguais a zero.' });
        return;
      }
    }
    setSalvando(true);
    try {
      // Curso apagado vai como 0 ("sem preço"): o merge do Firestore não
      // remove chave ausente, e o preço antigo voltaria.
      const precoPorCurso = Object.fromEntries(
        Object.entries(form.precoPorCurso || {}).map(([c, v]) => [c, v === '' || v == null ? 0 : Number(v)])
      );
      await salvarParametros({ ...form, precoPorCurso });
      setFeedback({ tipo: 'ok', msg: 'Parâmetros salvos. Os relatórios já usam os novos valores.' });
    } catch (err) {
      console.error('[ParametrosPage] Erro ao salvar:', err);
      setFeedback({ tipo: 'erro', msg: 'Erro ao salvar. Tente novamente.' });
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6 p-1">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Parâmetros de negócio</h2>
        <p className="text-sm text-slate-500 mt-1">
          Valores usados pelos relatórios gerenciais. Vêm da auditoria financeira — mantenha-os atualizados.
        </p>
      </div>

      {feedback && (
        <div className={`rounded-xl px-4 py-3 text-sm border ${
          feedback.tipo === 'ok'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
            : 'bg-red-50 border-red-200 text-red-700'
        }`}>
          {feedback.msg}
        </div>
      )}

      {CAMPOS.map((grupo) => (
        <div key={grupo.grupo} className="bg-white border border-slate-200 rounded-2xl p-5">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wide mb-4">{grupo.grupo}</h3>
          <div className="space-y-4">
            {grupo.itens.map((item) => (
              <div key={item.chave}>
                <label htmlFor={item.chave} className="block text-sm font-semibold text-slate-600 mb-1">
                  {item.label}
                </label>
                <input
                  id={item.chave}
                  type="number"
                  min="0"
                  step={item.chave.includes('Pct') || item.chave.startsWith('horas') ? '1' : '0.01'}
                  value={form[item.chave] ?? ''}
                  onChange={(e) => setCampo(item.chave, e.target.value === '' ? '' : Number(e.target.value))}
                  disabled={parametrosLoading || salvando}
                  className="w-full max-w-xs border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent disabled:bg-slate-50"
                />
                <p className="flex items-start gap-1.5 text-xs text-slate-400 mt-1">
                  <Info size={12} className="mt-0.5 flex-shrink-0" />
                  {item.hint} <span className="text-slate-300">· padrão: {PARAMETROS_PADRAO[item.chave]}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wide mb-1">Mensalidade por curso</h3>
        <p className="text-xs text-slate-400 mb-4">
          Preço cheio de cada curso, sem desconto. Na matrícula, ao escolher o curso, a mensalidade já vem
          com este valor; a secretaria aplica desconto ou bolsa ali. Deixe em branco para digitar na hora.
          Mudar aqui não altera alunos já matriculados.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
          {CURSOS.map((curso) => (
            <div key={curso}>
              <label htmlFor={`preco-${curso}`} className="block text-sm font-semibold text-slate-600 mb-1">
                {curso} (R$/mês)
              </label>
              <input
                id={`preco-${curso}`}
                type="number"
                min="0"
                step="0.01"
                value={form.precoPorCurso?.[curso] ? form.precoPorCurso[curso] : ''}
                onChange={(e) => setPreco(curso, e.target.value === '' ? '' : Number(e.target.value))}
                disabled={parametrosLoading || salvando}
                className="w-full max-w-xs border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent disabled:bg-slate-50"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wide mb-1">Orçamento mensal por grupo de custo</h3>
        <p className="text-xs text-slate-400 mb-4">
          Opcional. Com um valor aqui, a tela de Despesas compara o realizado com o SEU orçamento
          em vez da faixa de referência do setor. Deixe em branco ou zero para usar a faixa.
        </p>
        <div className="space-y-4">
          {GRUPOS_ORCAMENTO.map((g) => (
            <div key={g.id}>
              <label htmlFor={`orc-${g.id}`} className="block text-sm font-semibold text-slate-600 mb-1">
                {g.nome} (R$/mês)
              </label>
              <input
                id={`orc-${g.id}`}
                type="number"
                min="0"
                step="0.01"
                value={form.orcamentoDespesas?.[g.id] ?? ''}
                onChange={(e) => setOrcamento(g.id, e.target.value === '' ? '' : Number(e.target.value))}
                disabled={parametrosLoading || salvando}
                className="w-full max-w-xs border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent disabled:bg-slate-50"
              />
              <p className="flex items-start gap-1.5 text-xs text-slate-400 mt-1">
                <Info size={12} className="mt-0.5 flex-shrink-0" />
                Referência do setor: {g.faixa[0]}–{g.faixa[1]}% da receita recebida.
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={handleSalvar}
          disabled={!alterado || salvando || parametrosLoading}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all ${
            !alterado || salvando || parametrosLoading
              ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
              : 'bg-accent text-white hover:bg-accent-hover'
          }`}
        >
          <Save size={16} />
          {salvando ? 'Salvando...' : 'Salvar parâmetros'}
        </button>
        {alterado && !salvando && (
          <button
            onClick={() => { setForm(parametros); setFeedback(null); }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-slate-500 hover:bg-slate-100 transition-colors"
          >
            <RotateCcw size={15} />
            Descartar
          </button>
        )}
      </div>
    </div>
  );
}
