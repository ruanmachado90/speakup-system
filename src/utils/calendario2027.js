// Calendário letivo 2027 da SpeakUp, aprovado pelo Ruan em 30/12/2026
// (prévia "SpeakUp-Calendario-Letivo-2027", com o início de Kids e Teens
// mantido no sábado, 30/01). As datas abaixo são copiadas da prévia sem
// mudança: para alterar o calendário de 2027 depois de gravado, edite o
// documento calendarioLetivo/2027 no gestão, não este arquivo.
//
// `itens` é a lista completa que a página Calendário mostra. Os campos
// antigos (recesso, semanasProva, recuperacao, eventos, inicioAno, fimAno)
// são derivados dela por montarDocumentoCalendario, porque a previsão de
// aulas das turmas, a agenda dos professores e o espelho do LMS
// (cron/sync-crm.php lê só `recesso`) continuam lendo esses campos.

import { gerarFeriadosNacionais } from './calendarioLetivo';

export const TIPOS_CALENDARIO = {
  feriado: 'Feriado',
  recesso: 'Recesso',
  ferias: 'Férias',
  avaliacao: 'Revisão / avaliação',
  recuperacao: 'Recuperação',
  evento: 'Evento / marco',
};

export const ITENS_2027 = [
  { inicio: '2027-01-01', fim: '2027-01-01', tipo: 'feriado', nome: 'Confraternização Universal', curto: 'Ano novo', segmento: 'todos' },
  { inicio: '2027-01-01', fim: '2027-01-10', tipo: 'ferias', nome: 'Férias escolares de início de ano', curto: 'Férias', segmento: 'todos' },
  { inicio: '2027-01-11', fim: '2027-01-29', tipo: 'ferias', nome: 'Férias escolares · Kids e Teens', curto: 'Férias', segmento: 'kids', nota: 'Adults têm aulas a partir de 11/01.' },
  { inicio: '2027-01-11', fim: '2027-01-11', tipo: 'evento', nome: 'Início do ano letivo · Adults', curto: 'Início Adults', segmento: 'adults' },
  { inicio: '2027-01-30', fim: '2027-01-30', tipo: 'evento', nome: 'Início do ano letivo · Kids e Teens', curto: 'Início Kids/Teens', segmento: 'kids' },
  { inicio: '2027-01-23', fim: '2027-01-23', tipo: 'evento', nome: 'Inauguração da nova sede', curto: 'Inauguração', segmento: 'todos', nota: 'Horários das aulas a conciliar. Não cancela aulas automaticamente.' },
  { inicio: '2027-02-06', fim: '2027-02-12', tipo: 'recesso', nome: 'Recesso de Carnaval', curto: 'Carnaval', segmento: 'todos', nota: 'Retorno no sábado, 13/02.' },
  { inicio: '2027-03-25', fim: '2027-03-25', tipo: 'recesso', nome: 'Semana Santa: início do recesso Kids e Teens', curto: 'Semana Santa', segmento: 'kids', nota: 'Adults têm aula normal na quinta-feira.' },
  { inicio: '2027-03-26', fim: '2027-03-26', tipo: 'feriado', nome: 'Sexta-feira Santa', curto: 'Sexta-feira Santa', segmento: 'todos' },
  { inicio: '2027-03-27', fim: '2027-03-27', tipo: 'recesso', nome: 'Recesso de Semana Santa', curto: 'Semana Santa', segmento: 'todos' },
  { inicio: '2027-04-21', fim: '2027-04-21', tipo: 'feriado', nome: 'Tiradentes', curto: 'Tiradentes', segmento: 'todos' },
  { inicio: '2027-05-01', fim: '2027-05-01', tipo: 'feriado', nome: 'Dia do Trabalho', curto: 'Dia do Trabalho', segmento: 'todos' },
  { inicio: '2027-05-22', fim: '2027-05-22', tipo: 'feriado', nome: 'Santa Rita de Cássia · Padroeira de Cataguases', curto: 'Santa Rita', segmento: 'todos' },
  { inicio: '2027-05-27', fim: '2027-05-27', tipo: 'feriado', nome: 'Corpus Christi', curto: 'Corpus Christi', segmento: 'todos', nota: 'Sem emenda na sexta ou no sábado.' },
  { inicio: '2027-06-28', fim: '2027-07-03', tipo: 'avaliacao', nome: 'Semana de revisão', curto: 'Revisão', segmento: 'todos' },
  { inicio: '2027-07-05', fim: '2027-07-10', tipo: 'avaliacao', nome: 'Provas Cambridge · Listening / Writing', curto: 'Cambridge L/W', segmento: 'todos', nota: 'Kids não alfabetizados: observação das habilidades.' },
  { inicio: '2027-07-12', fim: '2027-07-17', tipo: 'avaliacao', nome: 'Avaliações orais', curto: 'Avaliações orais', segmento: 'todos' },
  { inicio: '2027-07-17', fim: '2027-07-17', tipo: 'evento', nome: 'Encerramento do 1º semestre', curto: 'Fim do semestre', segmento: 'todos' },
  { inicio: '2027-07-19', fim: '2027-08-01', tipo: 'ferias', nome: 'Férias escolares de julho', curto: 'Férias', segmento: 'todos' },
  { inicio: '2027-08-02', fim: '2027-08-02', tipo: 'evento', nome: 'Retorno às aulas · 2º semestre', curto: 'Retorno', segmento: 'todos' },
  { inicio: '2027-09-06', fim: '2027-09-06', tipo: 'recesso', nome: 'Recesso · emenda da Independência', curto: 'Emenda', segmento: 'todos' },
  { inicio: '2027-09-07', fim: '2027-09-07', tipo: 'feriado', nome: 'Independência do Brasil · Aniversário de Cataguases', curto: 'Independência', segmento: 'todos' },
  { inicio: '2027-10-11', fim: '2027-10-15', tipo: 'recesso', nome: 'Recesso · Semana da Criança', curto: 'Semana da Criança', segmento: 'todos', nota: 'Retorno no sábado, 16/10.' },
  { inicio: '2027-10-12', fim: '2027-10-12', tipo: 'feriado', nome: 'Nossa Senhora Aparecida · Dia das Crianças', curto: 'Dia das Crianças', segmento: 'todos' },
  { inicio: '2027-11-02', fim: '2027-11-02', tipo: 'feriado', nome: 'Finados', curto: 'Finados', segmento: 'todos' },
  { inicio: '2027-11-15', fim: '2027-11-15', tipo: 'feriado', nome: 'Proclamação da República', curto: 'Proclamação', segmento: 'todos' },
  { inicio: '2027-11-20', fim: '2027-11-20', tipo: 'feriado', nome: 'Dia Nacional de Zumbi e da Consciência Negra', curto: 'Consciência Negra', segmento: 'todos' },
  { inicio: '2027-11-22', fim: '2027-11-27', tipo: 'avaliacao', nome: 'Semana de revisão final', curto: 'Revisão', segmento: 'todos' },
  { inicio: '2027-11-29', fim: '2027-12-04', tipo: 'avaliacao', nome: 'Avaliações escritas e listening', curto: 'Provas / listening', segmento: 'todos', nota: 'Kids não alfabetizados: observação das habilidades.' },
  { inicio: '2027-12-06', fim: '2027-12-11', tipo: 'avaliacao', nome: 'Avaliações orais e últimas aulas regulares', curto: 'Avaliações orais', segmento: 'todos' },
  { inicio: '2027-12-11', fim: '2027-12-11', tipo: 'evento', nome: 'Últimas aulas regulares', curto: 'Fim das aulas', segmento: 'todos' },
  { inicio: '2027-12-13', fim: '2027-12-18', tipo: 'recuperacao', nome: 'Recuperação, reposições e fechamento', curto: 'Recuperação', segmento: 'todos', nota: 'Não é semana regular; atendimento conforme necessidade.' },
  { inicio: '2027-12-18', fim: '2027-12-18', tipo: 'evento', nome: 'Encerramento do ano letivo', curto: 'Encerramento', segmento: 'todos' },
  { inicio: '2027-12-19', fim: '2027-12-31', tipo: 'ferias', nome: 'Férias escolares de fim de ano', curto: 'Férias', segmento: 'todos' },
  { inicio: '2027-12-25', fim: '2027-12-25', tipo: 'feriado', nome: 'Natal', curto: 'Natal', segmento: 'todos' },
];

const TIPOS_SEM_AULA = ['feriado', 'recesso', 'ferias'];

/**
 * Monta o documento calendarioLetivo/{ano} a partir da lista completa.
 * - recesso: só o que vale para todos os segmentos e tira o dia de aula
 *   (recesso, férias e feriados que não são nacionais, como o municipal).
 *   Feriado nacional fica de fora: é calculado em utils/calendarioLetivo.js.
 * - Períodos de um segmento só (ex.: férias de Kids e Teens em janeiro)
 *   ficam em `recessoSegmento`, para não tirar a aula dos outros.
 */
export function montarDocumentoCalendario(ano, itens, { inicioAno, fimAno } = {}) {
  const nacionais = new Set(gerarFeriadosNacionais(ano).map((f) => f.data));
  const intervalo = (i) => ({ inicio: i.inicio, fim: i.fim, nome: i.nome });
  const todos = itens.filter((i) => i.segmento === 'todos');

  const recesso = todos
    .filter((i) => TIPOS_SEM_AULA.includes(i.tipo))
    .filter((i) => !(i.tipo === 'feriado' && i.inicio === i.fim && nacionais.has(i.inicio)))
    .map((i) => (i.tipo === 'feriado' ? { ...intervalo(i), nome: `Feriado: ${i.nome}` } : intervalo(i)));

  const recessoSegmento = itens
    .filter((i) => i.segmento !== 'todos' && TIPOS_SEM_AULA.includes(i.tipo))
    .map((i) => ({ ...intervalo(i), segmento: i.segmento }));

  const ordenar = (lista) => lista.sort((a, b) => (a.inicio || a.data).localeCompare(b.inicio || b.data));

  return {
    inicioAno,
    fimAno,
    itens: itens.map((i) => ({ ...i })),
    recesso: ordenar(recesso),
    recessoSegmento: ordenar(recessoSegmento),
    semanasProva: ordenar(todos.filter((i) => i.tipo === 'avaliacao').map(intervalo)),
    recuperacao: ordenar(todos.filter((i) => i.tipo === 'recuperacao').map(intervalo)),
    eventos: ordenar(itens.filter((i) => i.tipo === 'evento').map((i) => ({ data: i.inicio, nome: i.nome }))),
  };
}

// Início: primeiro dia de aula (Adults, 11/01). Fim: encerramento do ano
// letivo (18/12), como em 2026. A semana de recuperação (13 a 18/12) não
// conta como aula na previsão das turmas.
export const CALENDARIO_2027 = montarDocumentoCalendario(2027, ITENS_2027, {
  inicioAno: '2027-01-11',
  fimAno: '2027-12-18',
});

/**
 * Lista completa de um ano para a página Calendário. Ano com `itens`
 * gravados (2027 em diante) usa a lista como está. Ano antigo (2026) é
 * montado dos campos antigos + feriados nacionais calculados.
 */
export function itensDoCalendario(dados, ano) {
  if (Array.isArray(dados?.itens) && dados.itens.length) return dados.itens;
  const itens = gerarFeriadosNacionais(ano).map((f) => ({
    inicio: f.data, fim: f.data, tipo: 'feriado', nome: f.nome, curto: f.nome, segmento: 'todos',
  }));
  if (!dados) return itens;
  const add = (lista, tipo) => (lista || []).forEach((i) => itens.push({
    inicio: i.inicio, fim: i.fim, tipo, nome: i.nome, curto: i.nome, segmento: 'todos',
  }));
  add((dados.recesso || []).map((r) => ({ ...r })), 'recesso');
  itens.forEach((i) => { if (i.tipo === 'recesso' && /f[ée]rias/i.test(i.nome)) i.tipo = 'ferias'; });
  add(dados.semanasProva, 'avaliacao');
  add(dados.recuperacao, 'recuperacao');
  (dados.eventos || []).forEach((e) => itens.push({
    inicio: e.data, fim: e.data, tipo: 'evento', nome: e.nome, curto: e.nome, segmento: 'todos',
  }));
  return itens.sort((a, b) => a.inicio.localeCompare(b.inicio));
}

const vale = (item, seg) => seg === 'todos' || item.segmento === 'todos' || item.segmento === seg;

/** Dia de aula regular (seg a sáb) de um segmento ('kids' ou 'adults'). */
export function diaDeAula(itens, dados, data, seg) {
  if (!dados?.inicioAno || !dados?.fimAno || new Date(`${data}T12:00:00`).getDay() === 0) return false;
  const inicioKids = itens.find((i) => i.tipo === 'evento' && i.segmento === 'kids' && /in[ií]cio/i.test(i.nome))?.inicio;
  const inicio = seg === 'kids' && inicioKids ? inicioKids : dados.inicioAno;
  if (data < inicio || data > dados.fimAno) return false;
  return !itens.some((i) => vale(i, seg) && i.inicio <= data && i.fim >= data && (TIPOS_SEM_AULA.includes(i.tipo) || i.tipo === 'recuperacao'));
}
