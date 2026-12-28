import { formatCurrency } from '../utils';
import { valorDaBusca } from '../utils/buscaValor';

// Aparece abaixo da busca do Financeiro quando a secretaria digita um valor.
export default function AvisoBuscaValor({ termo, total, periodo }) {
  const valor = valorDaBusca(termo);
  if (valor === null) return null;
  return (
    <p className="mt-2 text-xs text-slate-500">
      Mostrando mensalidades de <strong className="text-slate-700">{formatCurrency(valor)}</strong>
      {' — '}{total} {total === 1 ? 'cobrança' : 'cobranças'} em {periodo}
    </p>
  );
}
