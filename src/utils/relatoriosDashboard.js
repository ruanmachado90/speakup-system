/**
 * HTML dos relatórios de impressão do Dashboard (matrículas e cancelamentos).
 * Puro, para dar para testar: nomes chegam do formulário público /registro,
 * então todo valor interpolado passa por escaparHtml.
 */
import { formatCurrency, formatDate } from './formatters';
import { escaparHtml as e } from './escaparHtml';

const ESTILO = `
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: Arial, sans-serif; padding: 20px; color: #000; font-size: 11px; }
          .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #000; padding-bottom: 10px; }
          .logo { font-size: 18px; font-weight: bold; margin-bottom: 5px; }
          .subtitle { font-size: 10px; margin-top: 3px; }
          .info-box { margin-bottom: 15px; font-size: 10px; }
          .info-row { margin-bottom: 3px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th { text-align: left; padding: 6px 4px; border-bottom: 1px solid #000; font-size: 10px; font-weight: bold; }
          td { padding: 5px 4px; border-bottom: 1px solid #ddd; font-size: 10px; vertical-align: top; }
          .footer { text-align: center; margin-top: 20px; padding-top: 10px; border-top: 1px solid #000; font-size: 9px; }
          @media print { body { padding: 10px; } tr { page-break-inside: avoid; } }`;

const periodo = (dashboardRange) => (dashboardRange === 'month' ? 'Mês Atual' : 'Ano Atual');
const geradoEm = (agora) => `${agora.toLocaleDateString('pt-BR')} às ${agora.toLocaleTimeString('pt-BR')}`;

const situacaoDaMatricula = (student, agora) =>
  student.paymentStatus === 'Pago' ? 'Pago' :
  student.paymentStatus === 'Sem pagamento' ? 'Sem Cobrança' :
  (student.firstPayment?.dueDate && new Date(student.firstPayment.dueDate) < agora) ? 'Vencido' : 'Pendente';

export function htmlRelatorioMatriculas({ students = [], dashboardRange, agora = new Date() }) {
  return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Relatório de Matrículas - SpeakUp</title>
        <style>${ESTILO}
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo">SpeakUp English Language Academy</div>
          <div class="subtitle">Relatório de Novas Matrículas - ${periodo(dashboardRange)}</div>
          <div class="subtitle">Gerado em: ${geradoEm(agora)}</div>
        </div>
        <div class="info-box">
          <div class="info-row"><strong>Total de Matrículas:</strong> ${students.length}</div>
          <div class="info-row"><strong>Receita Estimada:</strong> ${e(formatCurrency(students.reduce((acc, s) => acc + Number(s.fee || 0), 0)))}</div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Nome</th><th>Responsável</th><th>Matrícula</th>
              <th>Curso</th><th>Mensalidade</th><th>Status</th><th>Vencimento</th>
            </tr>
          </thead>
          <tbody>
            ${students.map((student) => `<tr>
                <td><strong>${e(student.name)}</strong></td>
                <td>${e(student.responsibleName || '-')}</td>
                <td>${e(formatDate(student.matriculaDate))}</td>
                <td>${e(student.course || '-')}</td>
                <td>${e(formatCurrency(Number(student.fee || 0)))}</td>
                <td>${situacaoDaMatricula(student, agora)}</td>
                <td>${e(student.firstPayment ? formatDate(student.firstPayment.dueDate) : '-')}</td>
              </tr>`).join('')}
          </tbody>
        </table>
        <div class="footer">
          <p>SpeakUp English Language Academy - Cataguases/MG</p>
          <p>Total de ${students.length} matrícula${students.length !== 1 ? 's' : ''}</p>
        </div>
        <script>window.onload = function(){ window.print(); setTimeout(()=>window.close(), 200); };</script>
      </body>
      </html>`;
}

export function htmlRelatorioCancelamentos({ students = [], dashboardRange, nomeProfessor = (s) => s.teacher, agora = new Date() }) {
  return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Relatório de Cancelamentos - SpeakUp</title>
        <style>${ESTILO}
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo">SpeakUp English Language Academy</div>
          <div class="subtitle">Relatório de Cancelamentos - ${periodo(dashboardRange)}</div>
          <div class="subtitle">Gerado em: ${geradoEm(agora)}</div>
        </div>
        <div class="info-box">
          <div class="info-row"><strong>Total de Cancelamentos:</strong> ${students.length}</div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Nome</th><th>Responsável</th><th>Cancelamento</th>
              <th>Professor</th><th>Curso</th><th>Mensalidade</th><th>Telefone</th>
            </tr>
          </thead>
          <tbody>
            ${students.map((student) => `<tr>
              <td><strong>${e(student.name || '---')}</strong></td>
              <td>${e(student.responsibleName || '-')}</td>
              <td>${e(formatDate(student.cancelDate))}</td>
              <td>${e(nomeProfessor(student) || '-')}</td>
              <td>${e(student.course || '-')}</td>
              <td>${e(formatCurrency(Number(student.fee || 0)))}</td>
              <td>${e(student.responsiblePhone || student.phone || '-')}</td>
            </tr>`).join('')}
          </tbody>
        </table>
        <div class="footer">
          <p>SpeakUp English Language Academy - Cataguases/MG</p>
          <p>Total de ${students.length} cancelamento${students.length !== 1 ? 's' : ''}</p>
        </div>
        <script>window.onload = function(){ window.print(); setTimeout(()=>window.close(), 200); };</script>
      </body>
      </html>`;
}
