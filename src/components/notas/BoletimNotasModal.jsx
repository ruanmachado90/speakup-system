import { Plus, X } from 'lucide-react';
import { CATEGORIAS, calcularConceito } from '../../hooks/useNotas';
import { escaparHtml as e, textoParaScript } from '../../utils/escaparHtml';

// ── Modal: card de nota para responsáveis ────────────────────────────────────
export default function BoletimModal({ aluno, totalFinal, conceito, medias, turma, semestre, professorNome, onClose }) {
  const [ano, sem] = semestre ? semestre.split('-') : ['2026', '1'];
  const semestreFmt = `${sem}º Semestre · ${ano}`;
  const iniciais = (aluno.name || '?').split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');

  const concInfo = (c) => {
    if (!c) return { label: '—', color: '#64748b', cls: '' };
    if (c === 'A+') return { label: 'Excelente',   color: '#16a34a', cls: 'conc-green' };
    if (c === 'A')  return { label: 'Ótimo',        color: '#16a34a', cls: 'conc-green' };
    if (c === 'B+') return { label: 'Muito Bom',    color: '#0e48fe', cls: 'conc-blue' };
    if (c === 'B')  return { label: 'Bom',          color: '#0e48fe', cls: 'conc-blue' };
    if (c === 'C+') return { label: 'Regular',      color: '#c2410c', cls: 'conc-orange' };
    if (c === 'C')  return { label: 'Suficiente',   color: '#fc6e1f', cls: 'conc-orange' };
    if (c === 'C-') return { label: 'Recuperação',  color: '#d97706', cls: 'conc-amber' };
    if (c === 'D')  return { label: 'Insuficiente', color: '#9d174d', cls: 'conc-red' };
    return { label: 'Reprovado', color: '#f30961', cls: 'conc-red' };
  };

  const ci = concInfo(conceito);
  const catConc = CATEGORIAS.map((cat, i) => {
    const m = medias[i];
    if (m === null) return { conceito: null, ...concInfo(null) };
    const c = calcularConceito((m / cat.max) * 100);
    return { conceito: c, ...concInfo(c) };
  });

  const professorDisplay = turma?.professor || professorNome || 'Professor(a)';
  const turmaDisplay = turma?.nome || '—';
  const nivelDisplay = turma?.nivel || '—';

  const svgW = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`;
  const svgL = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>`;
  const svgS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
  const catSvgs = { written: svgW, listening: svgL, speaking: svgS };

  const handlePrint = () => {
    const r = 82;
    const circ = Math.round(2 * Math.PI * r * 10) / 10;
    const off = totalFinal !== null ? Math.round((1 - totalFinal / 100) * circ * 10) / 10 : circ;

    const tableRows = CATEGORIAS.map((cat, i) => {
      const m = medias[i];
      const cc = catConc[i];
      return `<tr>
        <td class="td-av"><div class="test-row"><div class="test-icon">${catSvgs[cat.tipo]}</div><div class="test-info"><div class="test-name">${cat.label} Test</div><div class="test-pts">/ ${cat.max} pts</div></div></div></td>
        <td style="border-left:1px solid var(--bd)"><span class="nota-val">${m !== null ? m.toFixed(1) : '—'}</span></td>
        <td><span class="conc ${cc.cls}">${cc.conceito || '—'}</span></td>
      </tr>`;
    }).join('');

    const miniRows = CATEGORIAS.map((cat, i) => `
      <div class="mini-res">
        <div class="mini-res-label">${cat.label}</div>
        <div class="mini-res-val ${catConc[i].cls}">${catConc[i].conceito || '—'}</div>
      </div>`).join('');

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Boletim — ${e(aluno.name)}</title>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Source+Sans+3:wght@400;500;600;700&display=swap" rel="stylesheet">
<script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
<style>
:root{--B:#0e48fe;--B06:rgba(14,72,254,0.06);--B10:rgba(14,72,254,0.10);--OR:#fc6e1f;--RD:#f30961;--GR:#16a34a;--AM:#d97706;--wh:#fff;--dim:#f4f6fb;--bd:rgba(0,0,0,0.08);--t1:#111827;--t2:#6b7280;--th:#9ca3af;--pg:#e8edf5;--f1:'Manrope',sans-serif;--f2:'Source Sans 3',sans-serif}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--pg);font-family:var(--f2);-webkit-font-smoothing:antialiased}
body{display:flex;align-items:flex-start;justify-content:center;padding:16px;min-height:100vh}

/* ── Card principal ── */
.bol{width:277mm;background:var(--wh);border-radius:14px;overflow:hidden;box-shadow:0 8px 32px rgba(15,23,42,0.1)}

/* ── Header ── */
.hdr{background:linear-gradient(135deg,#003ba8 0%,#0e48fe 100%);padding:11px 20px;display:flex;align-items:center;justify-content:space-between;position:relative;overflow:hidden}
.hdr::after{content:'';position:absolute;top:-20px;right:80px;width:180px;height:120px;background:radial-gradient(circle,rgba(255,255,255,0.18) 1px,transparent 1px);background-size:9px 9px;pointer-events:none}
.hdr-left{display:flex;align-items:center;gap:14px;position:relative;z-index:1}
.brand-logo{height:30px;object-fit:contain}
.hdr-sep{width:1px;height:28px;background:rgba(255,255,255,0.25)}
.hdr-title{color:white;font-family:var(--f1);font-size:15px;font-weight:800;letter-spacing:-.01em;text-transform:uppercase;line-height:1}
.hdr-sub{color:rgba(255,255,255,0.6);font-size:8.5px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;margin-top:2px}
.doc-badge{display:flex;align-items:center;gap:6px;background:rgba(255,255,255,0.13);border:1px solid rgba(255,255,255,0.22);border-radius:999px;padding:5px 13px;position:relative;z-index:1}
.doc-badge svg{width:9px;height:9px;color:rgba(255,255,255,0.85)}
.doc-badge span{color:rgba(255,255,255,0.9);font-size:8.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase}

/* ── Faixa do aluno ── */
.stud{display:flex;align-items:center;padding:9px 20px;border-bottom:1px solid var(--bd);background:#fafbff;gap:0}
.stud-av{width:36px;height:36px;border-radius:50%;background:var(--B06);border:2px solid var(--B10);display:flex;align-items:center;justify-content:center;font-family:var(--f1);font-size:12px;font-weight:800;color:var(--B);flex-shrink:0}
.stud-info{margin-left:10px}
.stud-name{font-family:var(--f1);font-size:13px;font-weight:700;color:var(--t1);letter-spacing:-.02em}
.stud-meta{font-size:8.5px;color:var(--th);margin-top:1px}
.dv{width:1px;height:26px;background:var(--bd);margin:0 14px;flex-shrink:0}
.ic-col{display:flex;align-items:center;gap:7px}
.ic-lbl{font-size:7px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--th);margin-bottom:1px}
.ic-val{font-size:11px;font-weight:700;color:var(--t1);font-family:var(--f1)}

/* ── Layout principal: 2 colunas ── */
.main{display:grid;grid-template-columns:1fr 210px;gap:11px;padding:11px 20px 0}

/* ── Coluna esquerda ── */
.left{}

/* Tabela de notas */
.tbl-wrap{border:1px solid var(--bd);border-radius:9px;overflow:hidden;margin-bottom:10px}
.gt{width:100%;border-collapse:collapse}
.gt thead tr:first-child th{background:#f0f4ff;font-size:7.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--th);padding:7px 12px;border-bottom:1px solid var(--bd)}
.gt thead tr:first-child th.th-av{text-align:left;color:var(--t2)}
.gt thead tr:first-child th.th-res{color:var(--B)}
.gt td{padding:9px 12px;text-align:center;border-bottom:1px solid var(--bd);vertical-align:middle}
.gt td.td-av{text-align:left}
.gt tbody tr:last-child td{border-bottom:none}
.test-row{display:flex;align-items:center;gap:8px}
.test-icon{width:22px;height:22px;border-radius:5px;background:var(--B06);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.test-icon svg{width:10px;height:10px;color:var(--B)}
.test-name{font-size:11px;font-weight:600;color:var(--t1)}
.test-pts{font-size:7.5px;color:var(--th);margin-top:1px}
.nota-val{font-family:var(--f1);font-size:13px;font-weight:700;color:var(--t1)}
.conc{font-family:var(--f1);font-size:12px;font-weight:800}
.conc-green{color:#16a34a}.conc-blue{color:#0e48fe}.conc-orange{color:#fc6e1f}.conc-amber{color:#d97706}.conc-red{color:#f30961}
.total-row td{background:rgba(14,72,254,0.03)!important;border-top:1px solid rgba(14,72,254,0.12)!important}

/* Grade de critérios + escala lado a lado */
.bot-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.bot-card{border:1px solid var(--bd);border-radius:9px;padding:10px 12px}
.bot-ttl{font-size:7px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--t2);margin-bottom:7px;display:flex;align-items:center;gap:5px}
.bot-ttl svg{width:10px;height:10px;color:var(--B);flex-shrink:0}
.cr-item{display:flex;gap:6px;margin-bottom:5px;align-items:flex-start}
.cr-item:last-child{margin-bottom:0}
.cr-ico{width:16px;height:16px;border-radius:4px;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:1px}
.cr-ico svg{width:8px;height:8px}
.cr-ico.wr{background:var(--B06)}.cr-ico.wr svg{color:var(--B)}
.cr-ico.li{background:rgba(252,110,31,0.07)}.cr-ico.li svg{color:var(--OR)}
.cr-ico.sp{background:rgba(22,163,74,0.07)}.cr-ico.sp svg{color:var(--GR)}
.cr-txt{font-size:8px;color:var(--t2);line-height:1.45}
.cr-txt strong{color:var(--t1);font-weight:600}
.sc-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:3px}
.sc-item{display:flex;align-items:center;gap:4px;padding:3px 5px;border-radius:5px;border:1px solid var(--bd)}
.sc-badge{width:20px;height:15px;border-radius:3px;display:flex;align-items:center;justify-content:center;font-family:var(--f1);font-size:8px;font-weight:800;flex-shrink:0}
.sc-range{font-size:7.5px;color:var(--t2);white-space:nowrap}
.bg-ap{background:#f0fdf4;color:#166534}.bg-a{background:#f0fdf4;color:#16a34a}
.bg-bp{background:#eff6ff;color:#1e40af}.bg-b{background:var(--B06);color:var(--B)}
.bg-cp{background:rgba(252,110,31,0.07);color:#c2410c}.bg-c{background:rgba(252,110,31,0.07);color:var(--OR)}
.bg-cm{background:#fffbeb;color:#92400e}.bg-d{background:rgba(243,9,97,0.06);color:#9d174d}
.bg-f{background:rgba(243,9,97,0.08);color:var(--RD)}

/* ── Coluna direita ── */
.right{display:flex;flex-direction:column;gap:10px}

/* Card de resultado */
.res-card{border:1px solid var(--bd);border-radius:9px;padding:11px 10px 10px;display:flex;flex-direction:column;align-items:center}
.res-ttl{font-size:7px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--B);margin-bottom:8px;text-align:center}
.circ{position:relative;width:120px;height:120px;margin-bottom:4px}
.circ svg{width:120px;height:120px;transform:rotate(-90deg)}
.c-bg{fill:none;stroke:rgba(14,72,254,0.08);stroke-width:9}
.c-prog{fill:none;stroke:var(--B);stroke-width:9;stroke-linecap:round}
.c-inner{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.c-score{font-family:var(--f1);font-size:28px;font-weight:800;color:var(--t1);letter-spacing:-.04em;line-height:1}
.c-conc{font-family:var(--f1);font-size:13px;font-weight:800;line-height:1.2}
.res-status{font-size:8.5px;color:var(--th);margin-bottom:6px}
.divr{width:100%;height:1px;background:var(--bd);margin:0 0 6px}
.pts-lbl{font-size:7px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--B);margin-bottom:1px;text-align:center}
.pts-val{font-family:var(--f1);font-size:13px;font-weight:800;color:var(--t1);text-align:center}
.pts-val span{color:var(--t2);font-size:9px;font-weight:500}
.mini-g{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;width:100%;margin-top:5px}
.mini-res{background:var(--dim);border-radius:6px;padding:4px 2px;text-align:center}
.mini-res-label{font-size:6px;color:var(--th);font-weight:600;letter-spacing:.05em;text-transform:uppercase;margin-bottom:1px}
.mini-res-val{font-family:var(--f1);font-size:10px;font-weight:800}

/* Assinaturas */
.sigs-card{border:1px solid var(--bd);border-radius:9px;padding:10px;flex:1}
.sigs{display:grid;grid-template-columns:repeat(3,1fr);height:100%}
.sig-c{text-align:center;padding:0 6px;display:flex;flex-direction:column;align-items:center;justify-content:center}
.sig-c+.sig-c{border-left:1px solid var(--bd)}
.sig-role{font-size:7px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--th);margin-bottom:3px}
.sig-cur{font-family:'Georgia',serif;font-style:italic;font-size:11px;color:var(--t1);margin-bottom:1px;line-height:1.3}
.sig-line{color:#d1d5db;font-family:var(--f2);font-style:normal;font-size:10px}
.sig-nm{font-size:7.5px;color:var(--t2);font-weight:500}

/* ── Footer ── */
.foot{display:flex;justify-content:space-between;align-items:center;padding:7px 20px;margin-top:11px;border-top:1px solid var(--bd);background:#fafbff}
.foot-txt{font-size:7.5px;color:var(--th);font-weight:500}

/* ── Botão flutuante ── */
.btn-pdf{position:fixed;bottom:18px;right:18px;z-index:100;background:var(--B);color:white;border:none;border-radius:10px;padding:10px 20px;font-family:var(--f1);font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 4px 16px rgba(14,72,254,0.35);display:flex;align-items:center;gap:7px;transition:background .15s}
.btn-pdf:hover{background:#0041d4}
.btn-png{position:fixed;bottom:18px;right:160px;z-index:100;background:#0f172a;color:white;border:none;border-radius:10px;padding:10px 20px;font-family:var(--f1);font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 4px 16px rgba(15,23,42,0.3);display:flex;align-items:center;gap:7px;transition:background .15s}
.btn-png:hover{background:#1e293b}
.btn-png.loading{opacity:.7;cursor:default}

/* ── Impressão ── */
@page{size:A4 landscape;margin:5mm}
@media print{
  html,body{background:white!important;padding:0!important;display:block!important}
  .bol{box-shadow:none!important;border-radius:0!important;width:100%!important;max-width:none!important}
  .btn-pdf{display:none!important}
  .main{padding:8px 14px 0!important}
  .foot{margin-top:8px!important;padding:5px 14px!important}
}
</style>
</head>
<body>
<div class="bol">

  <!-- Header -->
  <div class="hdr">
    <div class="hdr-left">
      <img class="brand-logo" src="https://www.speakupcataguases.com/wp-content/uploads/2025/11/logo-speakup-brancal-1.png" alt="SpeakUp"/>
      <div class="hdr-sep"></div>
      <div>
        <div class="hdr-title">Boletim Semestral</div>
        <div class="hdr-sub">${e(semestreFmt)} &nbsp;·&nbsp; Ano letivo ${e(ano)}</div>
      </div>
    </div>
    <div class="doc-badge">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
      <span>Documento Oficial</span>
    </div>
  </div>

  <!-- Faixa do aluno -->
  <div class="stud">
    <div class="stud-av">${e(iniciais)}</div>
    <div class="stud-info">
      <div class="stud-name">${e(aluno.name)}</div>
      <div class="stud-meta">Aluno(a) &nbsp;·&nbsp; ${e(semestreFmt)}</div>
    </div>
    <div class="dv"></div>
    <div class="ic-col">
      <div><div class="ic-lbl">Turma</div><div class="ic-val">${e(turmaDisplay)}</div></div>
    </div>
    <div class="dv"></div>
    <div class="ic-col">
      <div><div class="ic-lbl">Nível</div><div class="ic-val">${e(nivelDisplay)}</div></div>
    </div>
    <div class="dv"></div>
    <div class="ic-col">
      <div><div class="ic-lbl">Professor(a)</div><div class="ic-val">${e(professorDisplay)}</div></div>
    </div>
  </div>

  <!-- Main: 2 colunas -->
  <div class="main">

    <!-- Esquerda: tabela + critérios + escala -->
    <div class="left">
      <div class="tbl-wrap">
        <table class="gt">
          <thead>
            <tr>
              <th class="th-av" style="padding-left:14px">Avaliação</th>
              <th style="border-left:1px solid var(--bd)">Nota</th>
              <th class="th-res">Conceito</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
            <tr class="total-row">
              <td class="td-av" style="font-family:var(--f1);font-size:12px;font-weight:700;padding-left:14px">TOTAL <span style="font-size:10px;color:var(--th);font-weight:500">/ 100 pts</span></td>
              <td style="border-left:1px solid rgba(14,72,254,0.12)"><span class="nota-val" style="font-size:16px">${totalFinal !== null ? totalFinal.toFixed(1) : '—'}</span></td>
              <td><span class="conc ${ci.cls}" style="font-size:15px">${conceito || '—'}</span></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="bot-grid">
        <div class="bot-card">
          <div class="bot-ttl">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            Critérios de Avaliação
          </div>
          <div class="cr-item"><div class="cr-ico wr">${svgW}</div><div class="cr-txt"><strong>Reading &amp; Use of English (50 pts)</strong> — Vocabulary, Grammar, Reading e Use of English.</div></div>
          <div class="cr-item"><div class="cr-ico li">${svgL}</div><div class="cr-txt"><strong>Listening (30 pts)</strong> — Compreensão de áudio: diálogos e narrações.</div></div>
          <div class="cr-item"><div class="cr-ico sp">${svgS}</div><div class="cr-txt"><strong>Speaking (20 pts)</strong> — Avaliação oral em dupla: fluência e desenvoltura.</div></div>
        </div>
        <div class="bot-card">
          <div class="bot-ttl">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
            Tabela de Conceitos
          </div>
          <div class="sc-grid">
            <div class="sc-item"><div class="sc-badge bg-ap">A+</div><span class="sc-range">95–100</span></div>
            <div class="sc-item"><div class="sc-badge bg-b">B</div><span class="sc-range">80–84</span></div>
            <div class="sc-item"><div class="sc-badge bg-cm">C–</div><span class="sc-range">60–69</span></div>
            <div class="sc-item"><div class="sc-badge bg-a">A</div><span class="sc-range">90–94</span></div>
            <div class="sc-item"><div class="sc-badge bg-cp">C+</div><span class="sc-range">75–79</span></div>
            <div class="sc-item"><div class="sc-badge bg-d">D</div><span class="sc-range">50–59</span></div>
            <div class="sc-item"><div class="sc-badge bg-bp">B+</div><span class="sc-range">85–89</span></div>
            <div class="sc-item"><div class="sc-badge bg-c">C</div><span class="sc-range">70–74</span></div>
            <div class="sc-item"><div class="sc-badge bg-f">F</div><span class="sc-range">&lt; 50</span></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Direita: resultado + assinaturas -->
    <div class="right">
      <div class="res-card">
        <div class="res-ttl">Resultado Semestral</div>
        <div class="circ">
          <svg viewBox="0 0 180 180">
            <circle class="c-bg" cx="90" cy="90" r="${r}"/>
            <circle class="c-prog" cx="90" cy="90" r="${r}" style="stroke-dasharray:${circ};stroke-dashoffset:${off}"/>
          </svg>
          <div class="c-inner">
            <div class="c-score">${totalFinal !== null ? Math.round(totalFinal) : '—'}</div>
            <div class="c-conc ${ci.cls}">${conceito || '—'}</div>
          </div>
        </div>
        <div class="res-status">${ci.label}</div>
        <div class="divr"></div>
        <div class="pts-lbl">Aproveitamento Geral</div>
        <div class="pts-val">${totalFinal !== null ? totalFinal.toFixed(1) : '—'} <span>/ 100 pts</span></div>
        <div class="mini-g">${miniRows}</div>
      </div>

      <div class="sigs-card">
        <div class="sigs">
          <div class="sig-c">
            <div class="sig-role">Professor(a)</div>
            <div class="sig-cur">${e(professorDisplay)}</div>
            <div class="sig-nm">${e(professorDisplay)}</div>
          </div>
          <div class="sig-c">
            <div class="sig-role">Responsável</div>
            <div class="sig-line">______________________</div>
            <div class="sig-nm">Assinatura</div>
          </div>
          <div class="sig-c">
            <div class="sig-role">Coordenação</div>
            <div class="sig-cur">SpeakUp</div>
            <div class="sig-nm">SpeakUp Academy</div>
          </div>
        </div>
      </div>
    </div>

  </div>

  <!-- Footer -->
  <footer class="foot">
    <span class="foot-txt">SpeakUp English Language Academy &nbsp;·&nbsp; Cataguases, MG</span>
    <span class="foot-txt">Documento oficial &nbsp;·&nbsp; ${new Date().toLocaleDateString('pt-BR')}</span>
  </footer>

</div>
<button class="btn-png" id="btnPng" onclick="baixarPng()">
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
  Baixar PNG
</button>
<button class="btn-pdf" onclick="window.print()">
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
  Baixar PDF
</button>
<script>
function baixarPng() {
  var btn = document.getElementById('btnPng');
  if (btn.classList.contains('loading')) return;
  btn.classList.add('loading');
  btn.textContent = 'Gerando…';
  var el = document.querySelector('.bol');
  html2canvas(el, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
  }).then(function(canvas) {
    var link = document.createElement('a');
    link.download = ${textoParaScript(`boletim-${String(aluno.name || '').replace(/\s+/g, '-').toLowerCase()}.png`)};
    link.href = canvas.toDataURL('image/png');
    link.click();
    btn.classList.remove('loading');
    btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg> Baixar PNG';
  }).catch(function() {
    btn.classList.remove('loading');
    btn.textContent = 'Baixar PNG';
    alert('Erro ao gerar imagem. Tente novamente.');
  });
}
</script>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (!win) {
      URL.revokeObjectURL(url);
      alert('Permita popups nesta página para gerar o boletim.');
      return;
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, overflowY: 'auto' }}>
      <div style={{ background: 'white', borderRadius: 20, overflow: 'hidden', width: '100%', maxWidth: 420, boxShadow: '0 24px 64px rgba(0,0,0,0.25)', marginTop: 20, marginBottom: 20 }}>
        <div style={{ background: 'linear-gradient(135deg,#0e48fe,#0b3ad4)', padding: '18px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img src="https://www.speakupcataguases.com/wp-content/uploads/2025/11/logo-speakup-brancal-1.png" alt="SpeakUp" style={{ height: 26, objectFit: 'contain' }} />
          </div>
          <div style={{ flex: 1, paddingLeft: 10 }}>
            <div style={{ color: 'white', fontWeight: 700, fontSize: 14 }}>Boletim Semestral</div>
            <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 11 }}>{semestreFmt}</div>
          </div>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.15)', border: 'none', color: 'white', borderRadius: 8, padding: '6px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '18px 20px', borderBottom: '1px solid #f1f5f9' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(14,72,254,0.06)', border: '2px solid rgba(14,72,254,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 800, color: '#0e48fe', flexShrink: 0 }}>
              {iniciais}
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, color: '#111827', letterSpacing: '-0.02em' }}>{aluno.name}</div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 5 }}>
                {turma && <span style={{ background: '#eff6ff', color: '#0e48fe', borderRadius: 20, padding: '2px 8px', fontSize: 10, fontWeight: 700, border: '1px solid rgba(14,72,254,0.15)' }}>{turma.nome}</span>}
                {turma?.nivel && <span style={{ background: '#eff6ff', color: '#0e48fe', borderRadius: 20, padding: '2px 8px', fontSize: 10, fontWeight: 700, border: '1px solid rgba(14,72,254,0.15)' }}>{turma.nivel}</span>}
                <span style={{ background: '#eff6ff', color: '#0e48fe', borderRadius: 20, padding: '2px 8px', fontSize: 10, fontWeight: 700, border: '1px solid rgba(14,72,254,0.15)' }}>{semestreFmt}</span>
              </div>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 7 }}>
            {CATEGORIAS.map((cat, i) => (
              <div key={cat.tipo} style={{ background: '#f8fafc', borderRadius: 10, padding: '8px 5px', textAlign: 'center', border: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: 9, color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 2 }}>{cat.prefix}</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: catConc[i].color }}>{catConc[i].conceito || '—'}</div>
                <div style={{ fontSize: 9, color: '#64748b' }}>{medias[i] !== null ? medias[i].toFixed(1) : '—'}/{cat.max}</div>
              </div>
            ))}
            <div style={{ background: 'rgba(14,72,254,0.05)', borderRadius: 10, padding: '8px 5px', textAlign: 'center', border: '1px solid rgba(14,72,254,0.1)' }}>
              <div style={{ fontSize: 9, color: '#0e48fe', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 2 }}>Total</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: ci.color }}>{conceito || '—'}</div>
              <div style={{ fontSize: 9, color: '#64748b' }}>{totalFinal !== null ? totalFinal.toFixed(1) : '—'}/100</div>
            </div>
          </div>
        </div>

        <div style={{ padding: '14px 20px', display: 'flex', gap: 8 }}>
          <button onClick={onClose} style={{ flex: 1, padding: '10px', background: '#f1f5f9', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 600, fontSize: 13, color: '#64748b' }}>Fechar</button>
          <button onClick={handlePrint} style={{ flex: 2, padding: '10px', background: 'linear-gradient(135deg,#0e48fe,#0b3ad4)', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 700, fontSize: 13, color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            📄 Gerar Boletim (PDF)
          </button>
        </div>
      </div>
    </div>
  );
}
