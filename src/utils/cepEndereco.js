/**
 * CEP a partir do endereço em texto (issue #10, dez/2026).
 *
 * Puro (sem Firebase, sem rede): o script scripts/completar-cep.mjs busca no
 * ViaCEP e usa estas funções para ler o endereço e decidir. Regra de ouro:
 * na dúvida NÃO grava — vira "revisar manualmente" com os candidatos.
 *
 * Endereço típico (formulário público, Registro.jsx, montado pelo ViaCEP):
 *   "Rua X, Bairro, Cataguases - MG"
 * Variações digitadas à mão: número ("Rua X, 45" / "Rua X 45" / "nº 45"),
 * "Cataguases/MG", "Cataguases MG", complemento (apto, casa, bloco), "CEP …",
 * sem cidade (aluno da cidade da escola).
 */

export const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

// Sem cidade no texto: a escola é em Cataguases, mas aí só o bairro decide.
export const CIDADE_PADRAO = { cidade: 'Cataguases', uf: 'MG' };

export const normalizar = (s) => String(s || '')
  .normalize('NFD').replace(/\p{Mn}/gu, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** "36770-028", "36770028" → "36770028"; o resto → '' */
export const cepDigitos = (cep) => {
  const d = String(cep || '').replace(/\D/g, '');
  return d.length === 8 ? d : '';
};

/** Formato gravado pelo formulário público (maskCEP): 00000-000 */
export const formatarCep = (d) => `${d.slice(0, 5)}-${d.slice(5)}`;

/** Endereço do aluno: `address` (gestão) ou `endereco` (pré-cadastro). */
export const enderecoDe = (doc) => String(doc?.address ?? doc?.endereco ?? '').trim();

/**
 * Situação do cadastro:
 *  completo      CEP válido + endereço
 *  sem_cep       endereço sem CEP            → o script tenta completar
 *  cep_invalido  CEP preenchido sem 8 dígitos (com endereço → tenta completar)
 *  sem_endereco  sem endereço (com ou sem CEP) → nada a fazer
 */
export function classificar(doc) {
  const endereco = enderecoDe(doc);
  const cepBruto = String(doc?.cep || '').trim();
  if (cepBruto && !cepDigitos(cepBruto)) return 'cep_invalido';
  if (!endereco) return 'sem_endereco';
  return cepDigitos(cepBruto) ? 'completo' : 'sem_cep';
}

const TIPOS_LOGRADOURO = /^(rua|r|avenida|av|travessa|tv|trav|praca|pc|pca|alameda|al|rodovia|rod|estrada|est|beco|largo|ladeira)\b\.?\s*/;
// Abreviações comuns digitadas à mão (o ViaCEP grava por extenso).
const ABREVIACOES = {
  cel: 'coronel', dr: 'doutor', dra: 'doutora', pres: 'presidente', gov: 'governador', prof: 'professor',
  profa: 'professora', sen: 'senador', dep: 'deputado', mal: 'marechal', gal: 'general', gen: 'general',
  ten: 'tenente', cap: 'capitao', maj: 'major', eng: 'engenheiro', pe: 'padre', sta: 'santa', sto: 'santo',
  vig: 'vigario', mons: 'monsenhor', cons: 'conselheiro', des: 'desembargador', min: 'ministro',
};
const COMPLEMENTO = /^(apto?|apartamento|ap|casa|cs|bloco|bl|fundos|frente|lote|lt|quadra|qd|sala|loja|andar|edificio|ed|cond|condominio|km)\b/;
const PREFIXO_BAIRRO = /^(bairro|b)\b\.?\s*/;
const NUMERO = /^(n|no|num|numero)?\s*\.?\s*(\d+[a-z]?|s ?n)$/; // sobre texto normalizado

/** Nome da rua sem o tipo ("Rua", "Av."), normalizado — chave de comparação. */
export const nomeDaRua = (logradouro) => normalizar(logradouro).replace(TIPOS_LOGRADOURO, '').trim()
  .split(' ').map((p) => ABREVIACOES[p] || p).join(' ');

/**
 * Lê o texto do endereço. Devolve { logradouro, numero, bairro, cidade, uf,
 * cidadePresumida } ou null quando nem a rua dá para identificar.
 */
export function lerEndereco(texto) {
  let t = String(texto || '').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  t = t.replace(/\bCEP\b\s*:?\s*[\d.\s-]{8,10}/gi, ' ');
  t = t.replace(/\s+/g, ' ').replace(/[\s,;–-]+$/, '').trim();

  // Cidade/UF no fim: "Cataguases - MG", "Cataguases/MG", "Cataguases MG", "Cataguases-MG"
  let cidade = '';
  let uf = '';
  const fim = t.match(/[,\-–/]?\s*([A-Za-zÀ-ÿ' ]{3,}?)\s*(?:[-–/,]\s*|\s+)([A-Za-z]{2})\.?\s*$/);
  if (fim && UFS.includes(fim[2].toUpperCase())) {
    cidade = fim[1].trim();
    uf = fim[2].toUpperCase();
    t = t.slice(0, fim.index).trim();
  }

  // Partes: vírgula, " - " e " – " separam; "/" sozinho não (ex.: "s/n").
  const partes = t.split(/\s*,\s*|\s+[-–]\s+/).map((p) => p.trim()).filter(Boolean);
  if (!partes.length) return null;

  let logradouro = partes.shift();
  let numero = '';
  // número colado na rua: "Rua X 45", "Rua X nº 45", "Rua X, n. 45"
  const colado = logradouro.match(/^(.*?)[\s,]+(?:n[º°o.]?\s*\.?\s*)?(\d+[A-Za-z]?|s\/?n)$/i);
  // "Rua 15" é nome de rua, não número: só separa se sobrar nome.
  if (colado && nomeDaRua(colado[1]).length >= 3) {
    logradouro = colado[1].trim();
    numero = colado[2];
  }

  const resto = [];
  for (const p of partes) {
    const n = normalizar(p);
    if (!n) continue;
    if (!numero && NUMERO.test(n)) { numero = p.replace(/^n[º°o.]?\s*\.?\s*/i, ''); continue; }
    if (COMPLEMENTO.test(n)) continue;
    resto.push(p);
  }

  // Sem "- UF" no fim, a última parte pode ser a cidade conhecida.
  if (!cidade && resto.length >= 2 && normalizar(resto[resto.length - 1]) === normalizar(CIDADE_PADRAO.cidade)) {
    cidade = resto.pop();
    uf = CIDADE_PADRAO.uf;
  }

  const bairro = (resto[0] || '').replace(/^(bairro|b)\b\.?\s*:?\s*/i, '').trim();
  const cidadePresumida = !cidade;
  if (nomeDaRua(logradouro).length < 3) return null;
  return {
    logradouro: logradouro.replace(/[.,;]+$/, '').trim(),
    numero,
    bairro,
    cidade: cidade || CIDADE_PADRAO.cidade,
    uf: uf || CIDADE_PADRAO.uf,
    cidadePresumida,
  };
}

/** Chave do cache de consulta (mesma rua na mesma cidade = 1 requisição). */
export const chaveDeBusca = (e) => `${e.uf}|${normalizar(e.cidade)}|${nomeDaRua(e.logradouro)}`;

/** URL de busca por endereço do ViaCEP (rua sem o tipo; mínimo 3 letras). */
export const urlViaCep = (e) => `https://viacep.com.br/ws/${encodeURIComponent(e.uf)}/${encodeURIComponent(e.cidade)}/${encodeURIComponent(nomeDaRua(e.logradouro))}/json/`;

const mesmoBairro = (a, b) => {
  const x = normalizar(a).replace(PREFIXO_BAIRRO, '');
  const y = normalizar(b).replace(PREFIXO_BAIRRO, '');
  return Boolean(x && y) && (x === y || (x.length >= 4 && y.length >= 4 && (x.includes(y) || y.includes(x))));
};

const ceps = (lista) => [...new Set(lista.map((c) => cepDigitos(c.cep)).filter(Boolean))];

/**
 * Decide o CEP entre os resultados do ViaCEP.
 * Aceita só: (a) exatamente 1 CEP para a rua exata, com a cidade escrita no
 * endereço; ou (b) exatamente 1 CEP para a rua exata no bairro informado.
 * Qualquer outra coisa → { cep: null, motivo, candidatos } para revisar.
 */
export function escolherCep(endereco, resultados) {
  const lista = Array.isArray(resultados) ? resultados : [];
  const rua = nomeDaRua(endereco.logradouro);
  const exatos = lista.filter((r) => nomeDaRua(r.logradouro) === rua);
  const candidatos = (exatos.length ? exatos : lista).map((r) => ({
    cep: formatarCep(cepDigitos(r.cep)), logradouro: r.logradouro, bairro: r.bairro, complemento: r.complemento || '',
  }));

  if (!lista.length) return { cep: null, motivo: 'nenhum resultado no ViaCEP', candidatos: [] };
  if (!exatos.length) return { cep: null, motivo: 'nenhuma rua com o nome exato', candidatos };

  const unicos = ceps(exatos);
  if (unicos.length === 1 && !endereco.cidadePresumida) {
    return { cep: formatarCep(unicos[0]), fonte: 'viacep: resultado único', candidatos };
  }
  if (endereco.bairro) {
    const doBairro = ceps(exatos.filter((r) => mesmoBairro(r.bairro, endereco.bairro)));
    if (doBairro.length === 1) return { cep: formatarCep(doBairro[0]), fonte: 'viacep: bairro confere', candidatos };
    if (doBairro.length > 1) return { cep: null, motivo: `${doBairro.length} CEPs na rua dentro do bairro (faixa de número)`, candidatos };
  }
  if (unicos.length === 1) return { cep: null, motivo: 'cidade não escrita no endereço e bairro não confere', candidatos };
  return { cep: null, motivo: `${unicos.length} CEPs possíveis`, candidatos };
}

// ── Formulários: CEP digitado → endereço (busca por CEP do ViaCEP) ──────────

export const urlViaCepPorCep = (cep) => `https://viacep.com.br/ws/${cepDigitos(cep)}/json/`;

/**
 * Texto do endereço a partir da resposta do ViaCEP, no formato que o
 * formulário público sempre gravou ("Rua X, Bairro, Cidade - UF"). CEP geral
 * da cidade vem sem rua/bairro: só "Cidade - UF". Resposta inválida → ''.
 */
export function enderecoDoViaCep(dados) {
  if (!dados || dados.erro || !dados.localidade) return '';
  const cidade = `${dados.localidade}${dados.uf ? ` - ${dados.uf}` : ''}`;
  return [dados.logradouro, dados.bairro, cidade].map((p) => String(p || '').trim()).filter(Boolean).join(', ');
}

/** O endereço tem número da casa (ou "s/n")? */
export const temNumero = (endereco) => /\d|\bs\s*\/?\s*n\b/i.test(String(endereco || ''));

/** Erros de CEP/endereço para formulários que os exigem ({} = ok). */
export function validarCepEndereco({ cep, endereco }) {
  const e = {};
  if (!cepDigitos(cep)) e.cep = 'Informe o CEP (8 números).';
  const t = String(endereco || '').trim();
  if (t.length < 8) e.endereco = 'Informe o endereço.';
  else if (!temNumero(t)) e.endereco = 'Inclua o número da casa (ou s/n).';
  return e;
}
