// Página do boletim de um aluno (aberta em Alunos → "Gerar Boletim"): a folha
// de utils/boletim.js dentro da moldura do site, com Imprimir, Baixar PDF e a
// mensagem pronta para a secretaria colar no WhatsApp.
import { CIRC, STYLE, buildBoletimBody, conc, esc, logoAbsoluta } from './boletim';

/**
 * Mensagem padrão de entrega do boletim, para a secretaria colar no WhatsApp
 * junto com o PDF. Usa a formatação do WhatsApp (*negrito*). A secretaria
 * ainda pode editar o texto na página antes de copiar.
 */
export function mensagemBoletimWhatsApp({ student, turmaInfo, totalFinal, anoAtual }) {
  const nome = String(student?.name || '').trim() || 'o(a) aluno(a)';
  const turma = turmaInfo ? (turmaInfo.nome || turmaInfo.name || '') : (student?.course || '');
  const professor = student?.teacher || '';
  const linhas = [
    'Olá! Tudo bem?',
    '',
    `Segue em anexo o boletim de *${nome}* referente ao ano letivo de ${anoAtual} na SpeakUp.`,
    '',
  ];
  if (turma) linhas.push(`*Turma:* ${turma}`);
  if (professor) linhas.push(`*Professor(a):* ${professor}`);
  if (totalFinal != null) linhas.push(`*Resultado final:* ${Math.round(totalFinal)}/100 (conceito ${conc(totalFinal)})`);
  if (turma || professor || totalFinal != null) linhas.push('');
  linhas.push(
    'No boletim estão as notas de Reading & Use of English, Listening e Speaking de cada semestre e o conceito final. Se tiverem qualquer dúvida sobre o desempenho, é só falar com a gente por aqui.',
    '',
    `Agradecemos a parceria e a confiança ao longo de ${anoAtual}!`,
    '',
    'Equipe SpeakUp',
  );
  return linhas.join('\n');
}

/** "Boletim 2026 - Maria Clara Souza.pdf" (sem caracteres que o Windows recusa). */
export function nomeArquivoBoletim(student, anoAtual) {
  const nome = String(student?.name || 'aluno').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  return `Boletim ${anoAtual} - ${nome}.pdf`;
}

const ICONE_WHATSAPP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3Z"/></svg>';
const ICONE_IMPRIMIR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>';
const ICONE_BAIXAR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
const ICONE_COPIAR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';

// Moldura da página do boletim no padrão do site (mesma da página da família,
// components/renovacao/PaginaFamilia.jsx): papel pontilhado, barra com a logo,
// título em Manrope com a palavra marcada (azul + sublinhado amarelo).
// Na impressão só a folha do boletim aparece.
const PAGE_STYLE = `
:root{--ink:#101214;--gr-50:#f7f8f9;--gr-100:#eef0f2;--gr-200:#dfe3e7;--gr-300:#c7ccd1;--gr-500:#6b7280;--gr-700:#343a40;--blue-600:#0a39d6;--blue-50:#eef2ff;--blue-700:#0a2fab;--yellow:#ffae1e}
html,body{min-height:100%}
body.pagina{min-height:100vh;color:var(--gr-700);background-color:var(--gr-50);background-image:radial-gradient(circle,var(--gr-300) .6px,transparent .6px);background-size:8px 8px;box-shadow:inset 0 0 0 9999px rgba(255,255,255,.4)}
.topo{position:sticky;top:0;z-index:30;border-bottom:1px solid var(--gr-200);background:rgba(247,248,249,.9);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
.topo-in{max-width:1240px;margin:0 auto;height:64px;padding:0 20px;display:flex;align-items:center;justify-content:space-between;gap:16px}
.topo-in img{display:block;height:26px;width:auto}
.acoes{display:flex;gap:8px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;padding:0 16px;border-radius:6px;font-family:var(--title);font-size:14px;font-weight:700;cursor:pointer;border:1px solid transparent;transition:background-color .15s,transform .1s;white-space:nowrap}
.btn:active{transform:scale(.97)}
.btn:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(14,72,254,.3)}
.btn[disabled]{opacity:.6;cursor:progress}
.btn-pri{background:var(--blue);color:#fff}
.btn-pri:hover{background:var(--blue-600)}
.btn-sec{background:#fff;color:var(--ink);border-color:var(--gr-300)}
.btn-sec:hover{background:var(--gr-100)}
.btn svg{display:block;flex:none}
.conteudo{max-width:1240px;margin:0 auto;padding:40px 20px 64px}
.hero{max-width:760px;margin-bottom:32px}
.eyebrow{font-family:var(--title);font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--gr-500);margin-bottom:12px}
.hero h1{font-family:var(--title);font-size:40px;font-weight:800;line-height:1.06;letter-spacing:-.03em;color:var(--ink)}
.marca{color:var(--blue);box-shadow:inset 0 -.14em 0 var(--yellow)}
.lead{margin-top:14px;font-size:17px;line-height:1.55;color:var(--gr-700)}
.layout{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:32px;align-items:start}
.folha{min-width:0}
.folha .boletim-page{padding:0;justify-content:flex-start}
.folha .boletim{max-width:none;flex:none;border-radius:8px;box-shadow:0 1px 2px rgba(16,18,20,.06),0 12px 32px rgba(16,18,20,.08)}
.lateral{position:sticky;top:88px;display:flex;flex-direction:column;gap:16px}
.cartao{background:#fff;border:1px solid var(--gr-200);border-radius:8px;padding:20px}
.cartao h2{font-family:var(--title);font-size:20px;font-weight:800;letter-spacing:-.02em;line-height:1.2;color:var(--ink)}
.cartao p.sub{margin-top:6px;font-size:14px;line-height:1.5;color:var(--gr-500)}
.passos{list-style:none;display:flex;flex-direction:column;gap:10px;margin-top:16px}
.passos li{display:flex;align-items:center;gap:12px;font-size:15px;color:var(--ink)}
.num{display:inline-flex;width:28px;height:28px;flex:none;align-items:center;justify-content:center;border-radius:6px;background:var(--blue-50);font-family:var(--title);font-size:13px;font-weight:800;color:var(--blue-700)}
.msg{display:block;width:100%;min-height:330px;margin-top:16px;padding:12px 14px;border:1px solid var(--gr-300);border-radius:6px;font-family:var(--body);font-size:14px;line-height:1.5;color:var(--ink);background:var(--gr-50);resize:vertical}
.msg:focus{outline:none;border-color:var(--blue);box-shadow:0 0 0 3px rgba(14,72,254,.15);background:#fff}
.cartao .btn{width:100%;margin-top:12px;height:44px}
.dica{margin-top:10px;font-size:13px;line-height:1.45;color:var(--gr-500)}
.aviso{display:none;margin-top:10px;padding:10px 12px;border-radius:6px;background:#fff4e5;color:#8a4b00;font-size:13px;line-height:1.45}
.aviso.on{display:block}
@media (max-width:1200px){
  .layout{grid-template-columns:minmax(0,1fr)}
  .lateral{position:static;max-width:794px}
}
@media (max-width:860px){
  .folha{overflow-x:auto;padding-bottom:8px}
}
@media (max-width:640px){
  .hero h1{font-size:32px}
  .topo-in{height:auto;padding:12px 16px;flex-wrap:wrap}
  .btn-rot{display:none}
}
@media print{
  .topo,.hero,.lateral{display:none!important}
  body.pagina{background:#fff!important;box-shadow:none!important}
  .conteudo{max-width:none;padding:0!important;margin:0}
  .layout{display:block}
  .folha{overflow:visible;padding:0}
  .folha .boletim{border-radius:0!important;box-shadow:none!important;width:100%!important}
}
`;

// Roda dentro da aba do boletim. html2canvas e jsPDF chegam injetados pelo
// sistema (Students.jsx → injetarLibsPdf), então o botão funciona mesmo que a
// aba do sistema seja fechada depois. Sem crase/${} aqui: o texto vai dentro
// de um template literal.
const PAGE_SCRIPT = `
(function(){
  var dados = JSON.parse(document.getElementById('dados-boletim').textContent);
  var circ = document.getElementById(dados.circleId);
  window.addEventListener('load', function(){
    setTimeout(function(){ if (circ) circ.style.strokeDashoffset = dados.circOffset; }, 300);
  });

  document.getElementById('btnImprimir').addEventListener('click', function(){ window.print(); });

  var aviso = document.getElementById('avisoPdf');
  function mostrarAviso(t){ aviso.textContent = t; aviso.classList.add('on'); }

  var btnPdf = document.getElementById('btnPdf');
  var rotuloPdf = btnPdf.querySelector('.btn-rot');
  var ocupado = false;
  btnPdf.addEventListener('click', function(){
    if (ocupado) return;
    if (!window.html2canvas || !window.jspdf) {
      mostrarAviso('O gerador de PDF ainda não carregou. Espere alguns segundos e tente de novo, ou use Imprimir e escolha "Salvar como PDF".');
      return;
    }
    ocupado = true; btnPdf.disabled = true; rotuloPdf.textContent = 'Gerando PDF…';
    aviso.classList.remove('on');
    var pronto = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    pronto.then(function(){
      return window.html2canvas(document.querySelector('.folha .boletim'), {
        scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false, windowWidth: 1280,
        onclone: function(doc){
          var b = doc.querySelector('.folha .boletim');
          b.style.borderRadius = '0'; b.style.boxShadow = 'none'; b.style.width = '794px';
          var c = doc.getElementById(dados.circleId);
          if (c) { c.style.transition = 'none'; c.style.strokeDashoffset = dados.circOffset; }
        }
      });
    }).then(function(canvas){
      var pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      var margem = 8, larguraMax = 210 - margem * 2, alturaMax = 297 - margem * 2;
      var w = larguraMax, h = canvas.height * w / canvas.width;
      if (h > alturaMax) { h = alturaMax; w = canvas.width * h / canvas.height; }
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', (210 - w) / 2, margem, w, h);
      pdf.setProperties({ title: dados.titulo, author: 'SpeakUp' });
      pdf.save(dados.arquivo);
    }).catch(function(e){
      console.error(e);
      mostrarAviso('Não foi possível gerar o PDF. Use Imprimir e escolha "Salvar como PDF".');
    }).then(function(){
      ocupado = false; btnPdf.disabled = false; rotuloPdf.textContent = 'Baixar PDF';
    });
  });

  var msg = document.getElementById('msg');
  var btnCopiar = document.getElementById('btnCopiar');
  var rotuloCopiar = btnCopiar.querySelector('.rot');
  var timer;
  function copiado(){
    rotuloCopiar.textContent = 'Mensagem copiada!';
    clearTimeout(timer);
    timer = setTimeout(function(){ rotuloCopiar.textContent = 'Copiar mensagem'; }, 2200);
  }
  function copiarSelecionando(){
    msg.focus(); msg.select();
    try { if (document.execCommand('copy')) { copiado(); return; } } catch (e) {}
    rotuloCopiar.textContent = 'Use Ctrl+C para copiar';
  }
  btnCopiar.addEventListener('click', function(){
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(msg.value).then(copiado, copiarSelecionando);
    } else {
      copiarSelecionando();
    }
  });
})();
`;

// Boletim de um único aluno: página no padrão do site, com a folha do
// boletim, Imprimir, Baixar PDF e a mensagem pronta para o WhatsApp.
export function buildBoletimHTML(params) {
  const circleId = 'cp-single';
  const pct = params.totalFinal != null ? params.totalFinal / 100 : 0;
  const circOffset = +(CIRC * (1 - pct)).toFixed(2);
  const body = buildBoletimBody(params, circleId, true);
  const { student, turmaInfo, anoAtual } = params;
  const nomeCompleto = String(student.name || '').trim();
  const primeiroNome = nomeCompleto.split(/\s+/)[0] || 'aluno(a)';
  const turma = turmaInfo ? (turmaInfo.nome || turmaInfo.name || '') : (student.course || '');
  const lead = [`Ano letivo ${anoAtual}`, turma, student.teacher ? `Professor(a) ${student.teacher}` : '']
    .filter(Boolean).map(esc).join(' &nbsp;·&nbsp; ');
  const dados = {
    circleId,
    circOffset: String(circOffset),
    arquivo: nomeArquivoBoletim(student, anoAtual),
    titulo: `Boletim ${anoAtual} — ${nomeCompleto}`,
  };
  // "<" vira \u003c para o JSON nunca fechar a tag <script> antes da hora.
  const dadosJson = JSON.stringify(dados).replace(/</g, '\\u003c');

  return `<!DOCTYPE html><html lang="pt-BR"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Boletim — ${esc(nomeCompleto)}</title>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Source+Sans+3:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${STYLE}
${PAGE_STYLE}
@media print{ #${circleId}{stroke-dashoffset:${circOffset}!important} }
</style></head><body class="pagina">
<header class="topo">
  <div class="topo-in">
    <img src="${logoAbsoluta()}" alt="SpeakUp English School" />
    <div class="acoes">
      <button type="button" class="btn btn-sec" id="btnImprimir" title="Imprimir">${ICONE_IMPRIMIR}<span class="btn-rot">Imprimir</span></button>
      <button type="button" class="btn btn-pri" id="btnPdf" title="Baixar PDF">${ICONE_BAIXAR}<span class="btn-rot">Baixar PDF</span></button>
    </div>
  </div>
</header>
<main class="conteudo">
  <div class="hero">
    <p class="eyebrow">Boletim semestral &nbsp;·&nbsp; ${esc(anoAtual)}</p>
    <h1>Boletim de <span class="marca">${esc(primeiroNome)}</span></h1>
    <p class="lead">${lead}</p>
    <p class="aviso" id="avisoPdf" role="status"></p>
  </div>
  <div class="layout">
    <div class="folha"><div class="boletim-page">${body}</div></div>
    <aside class="lateral">
      <section class="cartao">
        <h2>Entrega pelo WhatsApp</h2>
        <p class="sub">Envie o PDF e a mensagem para o responsável.</p>
        <ol class="passos">
          <li><span class="num">1</span><span>Clique em <strong>Baixar PDF</strong></span></li>
          <li><span class="num">2</span>Copie a mensagem abaixo</li>
          <li><span class="num">3</span>Cole no WhatsApp e anexe o PDF</li>
        </ol>
        <textarea id="msg" class="msg" spellcheck="true" aria-label="Mensagem para o WhatsApp">${esc(mensagemBoletimWhatsApp(params))}</textarea>
        <button type="button" class="btn btn-pri" id="btnCopiar">${ICONE_COPIAR}<span class="rot">Copiar mensagem</span></button>
        <p class="dica">${ICONE_WHATSAPP.replace('width="16" height="16"', 'width="13" height="13" style="display:inline;vertical-align:-2px;color:#16a34a"')} Dá para editar o texto antes de copiar. Os *asteriscos* viram negrito no WhatsApp.</p>
      </section>
    </aside>
  </div>
</main>
<script type="application/json" id="dados-boletim">${dadosJson}</script>
<script>${PAGE_SCRIPT}</script>
</body></html>`;
}

/**
 * Coloca html2canvas e jsPDF dentro da aba do boletim (como <script> com o
 * código, não link): o botão "Baixar PDF" não depende de CDN nem de a aba do
 * sistema continuar aberta. O código só é baixado quando alguém gera um boletim.
 */
async function carregarLibsPdf() {
  const [h2c, jspdf] = await Promise.all([
    import('html2canvas/dist/html2canvas.min.js?raw'),
    import('jspdf/dist/jspdf.umd.min.js?raw'),
  ]);
  return [h2c.default, jspdf.default];
}

function injetarLibsPdf(win, codigos) {
  for (const codigo of codigos) {
    const s = win.document.createElement('script');
    s.textContent = codigo;
    win.document.head.appendChild(s);
  }
}

/**
 * Abre a aba do boletim NA HORA do clique (chamar sem await antes, senão o
 * navegador trata como pop-up e bloqueia), mostra "Gerando boletim…" e depois
 * escreve a página que `gerarHtml` devolver. Em erro fecha a aba e avisa.
 */
export async function abrirBoletimEmNovaAba(avisar, gerarHtml) {
  const win = window.open('', '_blank');
  if (!win) {
    avisar('O navegador bloqueou a nova aba. Permita pop-ups deste site e tente de novo.');
    return;
  }
  win.document.write('<!DOCTYPE html><title>Gerando boletim…</title><body style="font-family:sans-serif;padding:48px;text-align:center">Gerando boletim…</body>');
  win.document.close();
  const libsPdf = carregarLibsPdf().catch((e) => { console.error(e); return null; });
  try {
    const html = await gerarHtml();
    const codigosPdf = await libsPdf;
    if (win.closed) return;
    win.document.open();
    win.document.write(html);
    win.document.close();
    // Sem as libs o "Baixar PDF" avisa e sugere Imprimir → Salvar como PDF.
    if (codigosPdf) injetarLibsPdf(win, codigosPdf);
  } catch (err) {
    console.error(err);
    if (!win.closed) win.close();
    avisar('Não foi possível gerar o boletim. Tente de novo.');
  }
}
