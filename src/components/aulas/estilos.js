// Classes e regras compartilhadas pelas telas de Aulas (diário e relatório).
// ── Estilos do design system (mesmos de Despesas e Renovação) ─────────────
export const selectCls = 'border border-strong bg-surface-card rounded-su-sm px-3 py-2 text-su-sm font-semibold text-content-body focus:outline-none focus-visible:shadow-ring-accent';
export const iconBtnCls = 'p-2 rounded-su-sm text-content-muted hover:text-content-body hover:bg-surface-sunken transition-colors focus:outline-none focus-visible:shadow-ring-accent';
export const secondaryBtnCls = 'px-4 py-2 rounded-su-sm border border-strong bg-surface-card text-su-sm font-semibold text-content-body flex items-center gap-2 hover:bg-gr-50 transition-colors focus:outline-none focus-visible:shadow-ring-accent';
export const theadCls = 'bg-surface-sunken text-su-xs uppercase tracking-wide text-content-muted';

export const MESES = [
  'Janeiro','Fevereiro','Março','Abril','Maio','Junho',
  'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro',
];

export const pct = (n) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
export const umaCasa = (n) => Math.round(n * 10) / 10;
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// Faixas de frequência: ≥ 85 regular, 75–85 atenção, < 75 risco
export const freqTom = (f) => f === null ? 'text-content-faint' : f >= 85 ? 'text-success-fg' : f >= 75 ? 'text-warning-fg' : 'text-danger-fg';
export const freqSituacao = (f) => f === null ? null
  : f >= 85 ? { rotulo: 'Regular', cls: 'bg-success-bg text-success-fg' }
  : f >= 75 ? { rotulo: 'Atenção', cls: 'bg-warning-bg text-warning-fg' }
  : { rotulo: 'Risco', cls: 'bg-danger-bg text-danger-fg' };
export const freqAccent = (f) => f === null ? undefined : f >= 85 ? 'green' : f >= 75 ? 'yellow' : 'red';
