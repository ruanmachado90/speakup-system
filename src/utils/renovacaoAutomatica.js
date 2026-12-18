/**
 * Renovação automática (17/12/2026): a secretaria confirma a renovação de quem
 * renova sem responder o link (adultos, em geral). Vale pela cláusula 1.4 do
 * contrato ("podendo ser renovado automaticamente"): não há nova assinatura.
 *
 * Decisões do Ruan (17/12/2026):
 *  - o desconto de renovação no prazo vale SEMPRE (mesmo confirmada depois do
 *    encerramento); as condições continuam (estar em dia, 1ª paga até 10/01);
 *  - o plano padrão é o mesmo que o aluno paga hoje (12x, semestral ou à vista),
 *    com o dia e a forma de pagamento do cadastro quando houver;
 *  - depois de confirmar, a secretaria recebe uma mensagem pronta para a família.
 *
 * Puro: monta o que gravar e os textos; quem grava é useRenovacoes. A resposta
 * fica igual à do link (planoId, forma, dia, respondidaEm), com
 * `canal: 'automatica'` — a efetivação (etapa 5) trata as duas do mesmo jeito.
 */
import { STATUS, podeMudarStatus, opcoesDePlano, planoDaCampanha, datasDosPagamentos, descontosExtras } from './renovacao';
import { montarConvite } from './renovacaoEnvio';

export const CANAL_AUTOMATICA = 'automatica';

/** A resposta veio da renovação automática? (garante o desconto no prazo) */
export const ehAutomatica = (resposta) => resposta?.canal === CANAL_AUTOMATICA;

/** Dá para confirmar: sem convite, ou convite ainda sem resposta. */
export const podeRenovarAutomatico = (convite) =>
  !convite || [STATUS.GERADA, STATUS.ENVIADA, STATUS.ABERTA].includes(convite.status);

/** Desfazer só antes de efetivar, e só o que foi automático. */
export const podeDesfazerAutomatica = (convite) =>
  convite?.status === STATUS.RESPONDIDA && ehAutomatica(convite.resposta);

const PLANO_POR_PAGAMENTOS = { 1: 'avista', 2: 'semestral' };

/**
 * Escolha inicial para um aluno (linha do painel): o plano que paga hoje,
 * o dia e a forma do cadastro — trocados pelo mais próximo que a campanha
 * aceita quando não existem nela.
 */
export function sugestaoAutomatica(linha, campanha) {
  const planos = campanha.planos || [];
  const idHoje = PLANO_POR_PAGAMENTOS[linha.pagamentoAtual?.pagamentos] || '12x';
  const planoId = planos.some((p) => p.id === idHoje) ? idHoje : (planos.find((p) => p.meses.length === 12) || planos[0])?.id;

  const formas = campanha.formasPagamento || [];
  const forma = formas.find((f) => f.toLowerCase() === String(linha.habitual?.forma || '').toLowerCase());

  const dias = campanha.diasVencimento || [];
  const diaHoje = linha.habitual?.dia;
  const diaVencimento = dias.includes(diaHoje)
    ? diaHoje
    : (diaHoje ? [...dias].sort((a, b) => Math.abs(a - diaHoje) - Math.abs(b - diaHoje) || a - b)[0] : (dias.includes(10) ? 10 : dias[0]));

  return { planoId, formaPagamento: forma || formas[0], diaVencimento };
}

/** Mensalidade base: a do convite (pode ter sido ajustada) ou a da linha. */
const baseDe = (linha) => linha.convite?.mensalidadeBaseCentavos ?? linha.mensalidadeAtual;

/** Valores do plano escolhido, com o desconto de renovação garantido. */
export function calculoAutomatico(linha, campanha, planoId) {
  const { opcoes } = opcoesDePlano({
    campanha,
    mensalidadeBaseCentavos: baseDe(linha),
    respondidaEm: null,
    // sem convite ainda: o convite nasce com o irmão reconhecido e a bolsa do cadastro
    irmao: linha.convite ? Boolean(linha.convite.descontoIrmao) : Boolean(linha.irmaos?.length),
    noPrazoGarantido: true,
    extras: descontosExtras(linha.convite || linha),
  });
  return opcoes.find((o) => o.planoId === planoId) || null;
}

/** Erros da escolha de um aluno (vazio = pode confirmar). */
export function validarEscolhaAutomatica({ planoId, formaPagamento, diaVencimento }, campanha) {
  const erros = [];
  if (!(campanha.planos || []).some((p) => p.id === planoId)) erros.push('escolha o plano');
  if (!(campanha.formasPagamento || []).includes(formaPagamento)) erros.push('escolha a forma de pagamento');
  if (!(campanha.diasVencimento || []).includes(Number(diaVencimento))) erros.push('escolha o dia de vencimento');
  return erros;
}

/** Resposta gravada (sem `respondidaEm`: quem grava põe o horário do servidor). */
export const respostaAutomatica = ({ planoId, formaPagamento, diaVencimento }) => ({
  planoId,
  formaPagamento,
  diaVencimento: Number(diaVencimento),
  canal: CANAL_AUTOMATICA,
});

/** Patch de um convite existente (gerado, enviado ou aberto) → respondido. */
export function patchRenovacaoAutomatica(convite, escolha, { agora = Date.now(), por = null } = {}) {
  if (!podeRenovarAutomatico(convite) || !podeMudarStatus(convite.status, STATUS.RESPONDIDA)) {
    throw new Error(`${convite.alunoNome || 'Este aluno'} já respondeu ou saiu da campanha; atualize a página.`);
  }
  return {
    status: STATUS.RESPONDIDA,
    resposta: respostaAutomatica(escolha),
    entradaHistorico: { evento: STATUS.RESPONDIDA, canal: CANAL_AUTOMATICA, em: agora, por },
  };
}

/** Convite novo, já respondido, para quem ainda não tinha convite. */
export function conviteAutomatico({ codigo, student, linha, campanha, escolha, por = null, agora = Date.now() }) {
  const convite = montarConvite({ codigo, student, linha, campanha, por, agora, status: STATUS.RESPONDIDA });
  return {
    ...convite,
    resposta: respostaAutomatica(escolha),
    historico: [{ evento: STATUS.RESPONDIDA, canal: CANAL_AUTOMATICA, em: agora, por }],
  };
}

/**
 * Desfazer: volta para onde estava (aberto, enviado ou gerado) e apaga a
 * resposta — `apagar` vira deleteField() em quem grava (a página da família
 * só aceita responder se o campo não existir).
 */
export function patchDesfazerAutomatica(convite, { agora = Date.now(), por = null } = {}) {
  if (!podeDesfazerAutomatica(convite)) throw new Error('Só dá para desfazer uma renovação automática ainda não efetivada.');
  const status = convite.abertaEm ? STATUS.ABERTA : (convite.enviosQtd || convite.enviadaEm) ? STATUS.ENVIADA : STATUS.GERADA;
  return {
    status,
    apagar: ['resposta'],
    entradaHistorico: { evento: 'renovacao_automatica_desfeita', em: agora, por },
  };
}

const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const primeiroNome = (n) => String(n || '').trim().split(/\s+/)[0] || '';

/**
 * Mensagem para a família depois de confirmar (WhatsApp: *negrito*).
 * `linha` = linha do painel; `escolha` = { planoId, formaPagamento, diaVencimento }.
 */
export function mensagemRenovacaoAutomatica({ linha, escolha, campanha }) {
  const ano = campanha.anoLetivo;
  const plano = planoDaCampanha(campanha, escolha.planoId);
  const calc = calculoAutomatico(linha, campanha, escolha.planoId);
  const datas = datasDosPagamentos({ ano, meses: plano.meses, dia: escolha.diaVencimento });
  const nome = primeiroNome(linha.nome);
  const destinatario = primeiroNome(linha.responsavel) || nome;
  const valor = calc.pagamentos === 1
    ? `${brl(calc.valorPagamento)} (pagamento único)`
    : `${calc.pagamentos}x de ${brl(calc.valorPagamento)}`;
  const noPrazo = calc.desconto?.id === 'renovacao_no_prazo';
  const limite = campanha.descontoRenovacaoNoPrazo?.primeiraParcelaPagaAte;

  const linhas = [
    `Olá, ${destinatario}! Tudo bem?`,
    '',
    `A matrícula de *${linha.nome}* na SpeakUp foi renovada para ${ano}.`,
    '',
    `*Plano:* ${plano.rotulo}`,
    `*Valor:* ${valor}`,
    `*Forma de pagamento:* ${escolha.formaPagamento}`,
    `*1º vencimento:* ${dataBR(datas[0])}`,
  ];
  if (calc.desconto) {
    linhas.push('', `Você ganhou o desconto de ${calc.desconto.nome.toLowerCase()} (${String(calc.desconto.pct).replace('.', ',')}%).`);
    if (noPrazo && limite) linhas.push(`Para manter o desconto, é só pagar a 1ª parcela até ${dataBR(limite)}.`);
  }
  linhas.push(
    '',
    'Se quiser mudar o plano, a forma ou o dia de pagamento, é só responder esta mensagem.',
    '',
    `Obrigado por seguir com a gente em ${ano}!`,
    '',
    'Equipe SpeakUp',
  );
  return linhas.join('\n');
}
