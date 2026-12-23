import { cobrancaWhatsApp } from '../../utils/mensagemCobranca';

/**
 * Abre o WhatsApp com a mensagem de cobrança já montada (a mesma do
 * Financeiro, utils/mensagemCobranca.js). Usado pelo card "Vencimentos" e pelo
 * detalhe de "Cobranças vencidas". Com `payments`, irmãos no mesmo dia vão
 * numa mensagem só.
 */
export const enviarWhatsAppCobranca = (payment, students, payments = []) => {
  const { url } = cobrancaWhatsApp(payment, { payments, students, origem: window.location.origin });
  window.open(url, '_blank');
};
