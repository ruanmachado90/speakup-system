/**
 * Escapa texto para entrar em HTML montado em string (janelas de impressão,
 * relatórios, contrato). Todo valor que vem do banco ou do usuário passa por
 * aqui: nomes chegam do formulário público /registro, e a janela de impressão
 * tem a mesma origem do app (roda com a sessão de quem imprimiu).
 *
 * Só escapa o valor interpolado; o HTML fixo do template fica como está.
 * null/undefined → ''.
 */
const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };

export const escaparHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ENTIDADES[c]);

// Montados pelo código numérico de propósito: sem barra invertida no fonte.
const BARRA = String.fromCharCode(92);
const TROCAS_SCRIPT = [
  ['<', `${BARRA}u003c`],
  [String.fromCharCode(0x2028), `${BARRA}u2028`],
  [String.fromCharCode(0x2029), `${BARRA}u2029`],
];

/**
 * Texto para entrar DENTRO de um <script> montado em string, já com as aspas:
 * `var nome = ${textoParaScript(nome)};`. Escapar HTML não serve ali (o
 * conteúdo do script não decodifica entidades); JSON fecha a string, e o "<"
 * vira o escape unicode u003c para um "</script>" no texto não encerrar o bloco.
 */
export const textoParaScript = (s) => TROCAS_SCRIPT.reduce(
  (txt, [de, para]) => txt.split(de).join(para),
  JSON.stringify(String(s ?? '')),
);

export default escaparHtml;
