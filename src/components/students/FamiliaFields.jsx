import { Users } from 'lucide-react';
import { irmaosVinculados } from '../../utils/familia';

const primeiroNome = (s) => String(s?.name || '').split(' ')[0];

/**
 * Família no formulário do aluno (23/12/2026, utils/familia.js).
 * Matrícula de irmão: avisa o que veio preenchido e manda o vínculo.
 * Edição de quem tem irmãos: oferece levar responsável e endereço junto.
 */
export default function FamiliaFields({ aluno, students = [] }) {
  if (!aluno.id && aluno.irmaoDe) {
    return (
      <div className="flex gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        <Users size={18} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
        <p>
          Irmão(ã) de <strong>{aluno.irmaoDe.name}</strong>: responsável e endereço já vieram preenchidos
          {aluno.vencimentoSugerido ? ' e o 1º vencimento está no mesmo dia do irmão (uma cobrança só para a família)' : ''}.
          Confira e complete os dados do aluno.
        </p>
        <input type="hidden" name="familiaId" value={aluno.familiaId} />
        <input type="hidden" name="irmaoDeId" value={aluno.irmaoDe.id} />
        <input type="hidden" name="irmaoSemFamilia" value={aluno.irmaoDe.temFamilia ? '0' : '1'} />
      </div>
    );
  }

  const irmaos = aluno.id ? irmaosVinculados(aluno, students) : [];
  if (!irmaos.length) return null;
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
      <input type="checkbox" name="aplicarIrmaos" defaultChecked className="mt-1 h-4 w-4 accent-accent" />
      <input type="hidden" name="irmaosIds" value={irmaos.map((s) => s.id).join(',')} />
      <span>
        Atualizar também o responsável e o endereço de {irmaos.map(primeiroNome).join(', ')}
        <span className="block text-xs text-slate-500">Irmãos têm o mesmo responsável. Campo em branco aqui não apaga o dos irmãos.</span>
      </span>
    </label>
  );
}
