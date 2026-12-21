import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { cepDigitos, urlViaCepPorCep, enderecoDoViaCep, temNumero } from '../../utils/cepEndereco';

const labelCls = 'text-sm font-bold text-slate-600 mb-1';
const inputCls = 'border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent';
const mascaraCep = (v) => String(v || '').replace(/\D/g, '').slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2');

/**
 * CEP e endereço do aluno (inputs `cep` e `address`). Opcionais no balcão
 * (quem está ali nem sempre sabe o CEP); digitar o CEP completa o endereço
 * pelo ViaCEP, como no formulário online — sem apagar o que já foi digitado.
 */
export default function EnderecoFields({ aluno = {} }) {
  const [cep, setCep] = useState(aluno.cep || '');
  const [endereco, setEndereco] = useState(aluno.address || '');
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState('');

  const mudarCep = async (valor) => {
    const novo = mascaraCep(valor);
    setCep(novo);
    setAviso('');
    if (!cepDigitos(novo)) return;
    setBuscando(true);
    try {
      const achado = enderecoDoViaCep(await (await fetch(urlViaCepPorCep(novo))).json());
      if (!achado) setAviso('CEP não encontrado.');
      // Só preenche se o campo está vazio ou foi preenchido pelo CEP anterior.
      else setEndereco((atual) => (!atual.trim() || !temNumero(atual) ? achado : atual));
    } catch {
      setAviso('Não foi possível buscar o CEP agora; digite o endereço.');
    } finally {
      setBuscando(false);
    }
  };

  return (
    <div className="grid grid-cols-3 gap-4">
      <div className="flex flex-col">
        <label htmlFor="cep" className={labelCls}>CEP</label>
        <div className="relative">
          <input id="cep" name="cep" type="text" inputMode="numeric" value={cep} onChange={(e) => mudarCep(e.target.value)}
            placeholder="00000-000" className={`${inputCls} w-full`} />
          {buscando && <Loader2 size={14} className="animate-spin absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-label="Buscando CEP" />}
        </div>
        {aviso && <p className="mt-1 text-xs text-amber-700">{aviso}</p>}
      </div>
      <div className="col-span-2 flex flex-col">
        <label htmlFor="address" className={labelCls}>Endereço</label>
        <input id="address" name="address" type="text" value={endereco} onChange={(e) => setEndereco(e.target.value)}
          placeholder="Rua, número, bairro, cidade - UF" maxLength={300} className={inputCls} />
        {endereco && !temNumero(endereco) && <p className="mt-1 text-xs text-slate-500">Acrescente o número da casa (ou s/n).</p>}
      </div>
    </div>
  );
}
