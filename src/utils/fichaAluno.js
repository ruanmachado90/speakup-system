/**
 * Ficha do aluno em PDF com o papel timbrado SpeakUp (mesmo cabeçalho e
 * rodapé do contrato e dos recibos, via timbre.js).
 *
 * dadosDaFicha() é puro (testado); gerarFichaPDF() só desenha.
 * jsPDF é carregado sob demanda.
 */

import { formatDate } from './formatters';
import { textoAbatimento } from './precoCurso';
import {
  BRAND, MARGIN, PAGE_W, PAGE_H, CONTENT_W,
  setFill, setText, setDraw, nomeArquivo, carregarLogo,
  desenharCabecalho, desenharRodapePagina,
} from './timbre';

const MESES_ABREV = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const VENCIDO = '#b42318';

const vazio = (v) => (v == null || String(v).trim() === '' ? '—' : String(v));
const brl = (v) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatCPF = (raw) => {
  if (!raw) return '—';
  const d = String(raw).replace(/\D/g, '');
  if (d.length !== 11) return String(raw);
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
};

const data = (v) => (v ? formatDate(v) : '—');
const diaIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const referencia = (p) => {
  const m = Number(p.month);
  const mes = m >= 1 && m <= 12 ? MESES_ABREV[m - 1] : (p.month ?? '');
  return [mes, p.year].filter((x) => x !== '' && x != null).join('/') || '—';
};

/** Situação da parcela no vocabulário do design system. */
export const situacaoParcela = (p, hojeIso) => {
  const s = String(p?.status || '').toLowerCase();
  if (s === 'pago') return 'Pago';
  // O sistema grava 'cancelada' (renovação, cancelamento de matrícula).
  if (s === 'cancelado' || s === 'cancelada') return 'Cancelado';
  const venc = typeof p?.dueDate === 'string' ? p.dueDate.slice(0, 10) : '';
  if (s === 'atrasado' || (venc && venc < hojeIso)) return 'Vencido';
  return 'Pendente';
};

/**
 * Organiza tudo o que a ficha mostra, já formatado.
 * @param {object} student
 * @param {Array} payments  todas as parcelas (filtra as do aluno)
 * @param {Date} [hoje]
 */
export function dadosDaFicha(student, payments = [], hoje = new Date()) {
  const a = student || {};
  const hojeIso = diaIso(hoje);

  // "2026-01-10" via new Date() vira dia 9 no fuso de Brasília; lê o dia do texto.
  const diaDe = (v) => {
    if (!v) return null;
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return Number(v.slice(8, 10));
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d.getDate();
  };
  const diaVenc = diaDe(a.dueDate) ?? diaDe(a.startDate);

  const aluno = [
    [['Nome', vazio(a.name)], ['CPF', formatCPF(a.cpf)]],
    [['Data de nascimento', data(a.dataNascimento)], ['Contato', vazio(a.contact)]],
    [['E-mail', vazio(a.email)], ['CEP', vazio(a.cep)]],
    [['Endereço', vazio(a.address)], ['', '']],
  ];

  const temResponsavel = [a.responsibleName, a.responsibleCpf, a.responsibleContact, a.responsibleEmail]
    .some((v) => v && String(v).trim());
  const responsavel = temResponsavel ? [
    [['Nome', vazio(a.responsibleName)], ['CPF', formatCPF(a.responsibleCpf)]],
    [['Contato', vazio(a.responsibleContact)], ['E-mail', vazio(a.responsibleEmail)]],
  ] : null;

  const curso = [
    [['Curso', vazio(a.course)], ['Material', vazio(a.book)]],
    [['Professor(a)', vazio(a.teacher)], ['Início das aulas', data(a.startDate)]],
    [['Mensalidade', brl(a.fee)], ['Parcelas', String(a.installments || 12)]],
    ...(textoAbatimento(a) ? [[['Desconto ou bolsa', textoAbatimento(a)], ['', '']]] : []),
    [['Vencimento', diaVenc ? `dia ${diaVenc}` : '—'], ['Matrícula em', data(a.matriculaDate)]],
  ];

  const parcelas = payments
    .filter((p) => p.studentId === a.id)
    .sort((x, y) => (Number(x.year) - Number(y.year)) || (Number(x.installmentNum) - Number(y.installmentNum)))
    .map((p) => ({
      num: vazio(p.installmentNum),
      ref: referencia(p),
      venc: data(p.dueDate),
      previsto: brl(p.valuePlanned),
      pago: p.valuePaid ? brl(p.valuePaid) : '—',
      situacao: situacaoParcela(p, hojeIso),
      _previsto: Number(p.valuePlanned || 0),
      _pago: Number(p.valuePaid || 0),
    }));

  const pagas = parcelas.filter((p) => p.situacao === 'Pago');
  const abertas = parcelas.filter((p) => p.situacao === 'Pendente' || p.situacao === 'Vencido');
  const vencidas = parcelas.filter((p) => p.situacao === 'Vencido');
  const totais = {
    pagas: pagas.length,
    totalPago: pagas.reduce((s, p) => s + p._pago, 0),
    abertas: abertas.length,
    totalAberto: abertas.reduce((s, p) => s + p._previsto, 0),
    vencidas: vencidas.length,
    totalVencido: vencidas.reduce((s, p) => s + p._previsto, 0),
  };

  return {
    nome: vazio(a.name),
    cancelado: a.status === 'cancelado',
    cancelamento: a.cancelDate ? data(a.cancelDate) : null,
    aluno, responsavel, curso, parcelas, totais,
  };
}

/**
 * Gera a ficha em PDF.
 * @param {object} student
 * @param {Array} payments
 * @param {object} [opts]
 * @param {boolean} [opts.retornarBlob]  resolve com Blob em vez de baixar
 * @returns {Promise<Blob|void>}
 */
export async function gerarFichaPDF(student, payments, opts = {}) {
  const { retornarBlob = false, hoje = new Date() } = opts;
  const { jsPDF } = await import('jspdf');
  const logoData = await carregarLogo();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const f = dadosDaFicha(student, payments, hoje);

  const rightX = PAGE_W - MARGIN;
  const bottom = PAGE_H - 22;
  let y = 0;

  const fonte = (size, peso = 'normal', cor = BRAND.ink) => {
    doc.setFont('helvetica', peso);
    doc.setFontSize(size);
    setText(doc, cor);
  };

  const rotuloSecao = (txt) => {
    fonte(7.5, 'bold', BRAND.faint);
    doc.text(txt, MARGIN, y, { charSpace: 0.6 });
    y += 4;
  };

  /** Painel cinza com fio azul à esquerda e pares rótulo/valor em 2 colunas. */
  const quadro = (linhas) => {
    const rowH = 10.5;
    const colW = CONTENT_W / 2;
    const top = y;
    const h = linhas.length * rowH + 4;
    setFill(doc, BRAND.panel);
    doc.rect(MARGIN, top - 2, CONTENT_W, h, 'F');
    setFill(doc, BRAND.accent);
    doc.rect(MARGIN, top - 2, 1.5, h, 'F');
    linhas.forEach((par, i) => {
      const rowY = top + i * rowH + 3;
      const ultimaSozinha = !par[1][0];
      par.forEach(([label, value], col) => {
        if (!label) return;
        const cx = MARGIN + 8 + col * (colW - 4);
        const larg = ultimaSozinha ? CONTENT_W - 14 : colW - 12;
        fonte(6.8, 'bold', BRAND.faint);
        doc.text(label.toUpperCase(), cx, rowY, { charSpace: 0.4 });
        fonte(9, 'normal', BRAND.ink);
        doc.text(doc.splitTextToSize(String(value), larg)[0], cx, rowY + 5);
      });
    });
    y = top + h + 7;
  };

  // ---- Página 1: cabeçalho, título ----
  desenharCabecalho(doc, logoData);
  y = 46;
  fonte(15, 'bold');
  doc.text('FICHA DO ALUNO', MARGIN, y);

  // Selo da situação da matrícula
  const selo = f.cancelado ? 'MATRÍCULA CANCELADA' : 'MATRÍCULA ATIVA';
  fonte(7.5, 'bold');
  const sw = doc.getTextWidth(selo) + 8;
  setFill(doc, f.cancelado ? BRAND.muted : BRAND.positive);
  doc.roundedRect(rightX - sw, y - 5, sw, 6.6, 1.4, 1.4, 'F');
  setText(doc, '#ffffff');
  doc.text(selo, rightX - sw / 2, y - 0.6, { align: 'center' });

  y += 6;
  fonte(8.5, 'normal', BRAND.faint);
  const sub = [`Emitida em ${hoje.toLocaleDateString('pt-BR')}`];
  if (f.cancelamento) sub.push(`cancelada em ${f.cancelamento}`);
  doc.text(sub.join(' · '), MARGIN, y);
  y += 10;

  rotuloSecao('ALUNO(A)');
  quadro(f.aluno);

  if (f.responsavel) {
    rotuloSecao('RESPONSÁVEL FINANCEIRO');
    quadro(f.responsavel);
  }

  rotuloSecao('CURSO E CONTRATO');
  quadro(f.curso);

  // ---- Histórico de pagamentos ----
  const cols = [
    { titulo: '#', w: 10 },
    { titulo: 'REFERÊNCIA', w: 28 },
    { titulo: 'VENCIMENTO', w: 28 },
    { titulo: 'PREVISTO', w: 32, direita: true },
    { titulo: 'PAGO', w: 32, direita: true },
    { titulo: 'SITUAÇÃO', w: CONTENT_W - 130 },
  ];
  const linhaH = 6.6;
  const xCol = (i) => MARGIN + cols.slice(0, i).reduce((s, c) => s + c.w, 0);
  const xTexto = (i) => (cols[i].direita ? xCol(i) + cols[i].w - 4 : xCol(i) + 2);

  const cabecalhoTabela = () => {
    fonte(6.8, 'bold', BRAND.faint);
    // charSpace desalinha o texto alinhado à direita no jsPDF: só nas colunas à esquerda.
    cols.forEach((c, i) => doc.text(c.titulo, xTexto(i), y, c.direita ? { align: 'right' } : { charSpace: 0.4 }));
    y += 2.2;
    setDraw(doc, BRAND.ink);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, y, rightX, y);
    y += 4.6;
  };

  const novaPagina = () => {
    doc.addPage();
    y = desenharCabecalho(doc, logoData, { compact: true }) + 9;
    rotuloSecao('HISTÓRICO DE PAGAMENTOS (CONTINUAÇÃO)');
    y += 1;
    cabecalhoTabela();
  };

  // título + resumo + cabeçalho + ao menos 3 linhas precisam caber juntos
  if (y + 24 + linhaH * 3 > bottom) {
    doc.addPage();
    y = desenharCabecalho(doc, logoData, { compact: true }) + 9;
  }
  rotuloSecao('HISTÓRICO DE PAGAMENTOS');

  if (!f.parcelas.length) {
    fonte(9, 'normal', BRAND.muted);
    doc.text('Nenhuma parcela lançada para este aluno.', MARGIN, y + 1);
    y += 7;
  } else {
    const t = f.totais;
    const resumo = [
      `${t.pagas} paga${t.pagas === 1 ? '' : 's'} (${brl(t.totalPago)})`,
      `${t.abertas} em aberto (${brl(t.totalAberto)})`,
    ].join('  ·  ');
    fonte(8.5, 'normal', BRAND.muted);
    doc.text(resumo, MARGIN, y + 1);
    if (t.vencidas) {
      doc.text('  ·  ', MARGIN + doc.getTextWidth(resumo), y + 1);
      const xV = MARGIN + doc.getTextWidth(`${resumo}  ·  `);
      fonte(8.5, 'bold', VENCIDO);
      doc.text(`${t.vencidas} vencida${t.vencidas === 1 ? '' : 's'} (${brl(t.totalVencido)})`, xV, y + 1);
    }
    y += 8;

    cabecalhoTabela();
    f.parcelas.forEach((p, idx) => {
      if (y + linhaH > bottom) novaPagina();
      if (idx % 2 === 1) {
        setFill(doc, BRAND.panel);
        doc.rect(MARGIN, y - 4.4, CONTENT_W, linhaH, 'F');
      }
      const valores = [p.num, p.ref, p.venc, p.previsto, p.pago, p.situacao];
      valores.forEach((v, i) => {
        const ehSituacao = i === 5;
        let cor = BRAND.ink;
        if (ehSituacao && p.situacao === 'Pago') cor = BRAND.positive;
        if (ehSituacao && p.situacao === 'Vencido') cor = VENCIDO;
        if (ehSituacao && p.situacao === 'Cancelado') cor = BRAND.faint;
        if (i === 4 && v === '—') cor = BRAND.faint;
        fonte(8.6, ehSituacao && p.situacao === 'Vencido' ? 'bold' : 'normal', cor);
        doc.text(String(v), xTexto(i), y, { align: cols[i].direita ? 'right' : 'left' });
      });
      y += linhaH;
    });
    setDraw(doc, BRAND.hair);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, y - 4.4, rightX, y - 4.4);
  }

  // ---- Rodapé em todas as páginas ----
  const total = doc.internal.getNumberOfPages();
  const emitido = hoje.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  for (let pg = 1; pg <= total; pg += 1) {
    doc.setPage(pg);
    desenharRodapePagina(doc, {
      pagina: pg,
      total,
      texto: pg === total
        ? `Documento gerado eletronicamente pelo sistema SpeakUp em ${emitido}.`
        : `Ficha do aluno — ${f.nome}`,
    });
  }

  if (retornarBlob) return doc.output('blob');
  doc.save(`Ficha-${nomeArquivo(f.nome)}.pdf`);
}
