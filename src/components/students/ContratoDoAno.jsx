import { FileCheck, BadgeCheck, Clock } from 'lucide-react';
import { CAMPANHA_PADRAO_2027 } from '../../config/renovacao';

export const ANO_RENOVACAO = CAMPANHA_PADRAO_2027.anoLetivo;
const ANO = ANO_RENOVACAO;

/**
 * Renovação do ano seguinte na lista de alunos, abaixo do status do contrato
 * atual: "Renovou 2027" (efetivada, em `students.renovacoes.{ano}`),
 * "2027: aguardando" (parcela vencida) ou "2027 assinado" (respondeu pelo
 * link, ainda não efetivado). Nada aparece enquanto não houver.
 */
export default function ContratoDoAno({ studentId, cancelado, contratos, renovacao }) {
  if (cancelado) return null;
  const cls = 'mt-1 flex items-center gap-1 text-[10px] font-semibold';
  if (renovacao?.status === 'efetivada') {
    return <span className={`${cls} text-emerald-700`} title={`Renovação de ${ANO} efetivada`}><BadgeCheck size={13} aria-hidden="true" /> Renovou {ANO}</span>;
  }
  if (renovacao?.status === 'aguardando_regularizacao') {
    return <span className={`${cls} text-amber-700`} title="Respondeu, mas tem parcela vencida: efetiva quando quitar"><Clock size={13} aria-hidden="true" /> {ANO}: aguardando</span>;
  }
  const c = contratos[`${studentId}_${ANO}`];
  if (!c) return null;
  return (
    <span className={`${cls} text-emerald-600`} title={`Contrato de ${ANO} assinado por ${c.nome} em ${c.timestamp}`}>
      <FileCheck size={13} aria-hidden="true" /> {ANO} assinado
    </span>
  );
}
