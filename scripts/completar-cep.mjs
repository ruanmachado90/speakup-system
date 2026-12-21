// Completa o CEP dos alunos que têm endereço mas estão sem CEP (issue #10).
//
// Fora do app: Firebase Admin SDK com a chave de serviço local (nunca no git
// nem no front-end). A leitura do endereço e a decisão do CEP ficam em
// src/utils/cepEndereco.js (testado); aqui só Firestore, ViaCEP e arquivos.
//
// Uso:
//   node scripts/completar-cep.mjs
//       DRY-RUN (padrão): só lê. Mostra as contagens, consulta o ViaCEP e gera
//       em scripts/saida/cep/ (fora do git) o CSV de revisão e o plano JSON.
//   node scripts/completar-cep.mjs --apply scripts/saida/cep/plano-AAAAMMDD-HHMM.json
//       Grava SÓ o campo `cep` das linhas "gravar" do plano aprovado, e só se o
//       aluno ainda estiver igual ao do relatório (CEP e endereço). Antes faz
//       backup JSON dos documentos; depois grava log e relê para recontar.
//
// O relatório não leva CPF, telefone nem e-mail.
import admin from 'firebase-admin';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  classificar, enderecoDe, lerEndereco, escolherCep, chaveDeBusca, urlViaCep, cepDigitos,
} from '../src/utils/cepEndereco.js';

const require = createRequire(import.meta.url);
const AQUI = path.dirname(fileURLToPath(import.meta.url));

// Credencial de admin (fora do repositório). Se a chave for rotacionada, passe
// o caminho novo em GOOGLE_APPLICATION_CREDENTIALS em vez de editar aqui.
const SERVICE_ACCOUNT_PATH = process.env.GOOGLE_APPLICATION_CREDENTIALS
  || 'C:\\xampp\\htdocs\\lms-speakup\\config\\speakup-system-2c79e080ef8a.json';
const APP_ID = 'speakup-manager';
const SAIDA = path.join(AQUI, 'saida', 'cep');
const LOTE = 400; // writeBatch aceita 500 operações
const INTERVALO_MS = 500; // ViaCEP: no máximo 2 requisições por segundo

const iApply = process.argv.indexOf('--apply');
const APPLY = iApply !== -1;
const PLANO = APPLY ? process.argv[iApply + 1] : null;
if (APPLY && !PLANO) {
  console.error('Uso: node scripts/completar-cep.mjs --apply <plano.json do dry-run aprovado>');
  process.exit(1);
}

// Com FIRESTORE_EMULATOR_HOST (ex.: 127.0.0.1:8080) roda no emulador, sem chave.
const EMULADOR = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
if (EMULADOR) console.log(`EMULADOR (${process.env.FIRESTORE_EMULATOR_HOST}): nada vai para a produção.`);
admin.initializeApp(EMULADOR
  ? { projectId: 'demo-speakup' }
  : { credential: admin.credential.cert(require(SERVICE_ACCOUNT_PATH)) });
const db = admin.firestore();
const colecao = (nome) => db.collection(`artifacts/${APP_ID}/public/data/${nome}`);

const carimbo = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 16).replace(/[-:]/g, '').replace(' ', '-');
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// ── ViaCEP: cache por endereço normalizado + ritmo + retry ──────────────────

const cache = new Map();
let ultimaRequisicao = 0;

async function buscarViaCep(endereco) {
  const chave = chaveDeBusca(endereco);
  if (cache.has(chave)) return cache.get(chave);
  let erro;
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const espera = ultimaRequisicao + INTERVALO_MS - Date.now();
    if (espera > 0) await dormir(espera);
    ultimaRequisicao = Date.now();
    try {
      const resp = await fetch(urlViaCep(endereco), { headers: { Accept: 'application/json' } });
      if (resp.status === 400) { cache.set(chave, []); return []; } // formato que o ViaCEP não aceita
      if (resp.status === 429 || resp.status >= 500) throw new Error(`HTTP ${resp.status}`);
      const dados = await resp.json();
      const lista = Array.isArray(dados) ? dados : [];
      cache.set(chave, lista);
      return lista;
    } catch (e) {
      erro = e;
      await dormir(1000 * 2 ** tentativa);
    }
  }
  throw new Error(`ViaCEP falhou para "${chave}": ${erro?.message}`);
}

// ── Leitura e classificação ─────────────────────────────────────────────────

const ROTULOS = {
  completo: 'com CEP e endereço',
  sem_cep: 'com endereço, sem CEP',
  sem_endereco: 'sem endereço',
  cep_invalido: 'CEP inválido (sem 8 dígitos)',
};

async function lerAlunos() {
  const snap = await colecao('students').get();
  return snap.docs.map((d) => ({ id: d.id, ref: d.ref, data: d.data() }));
}

function contar(alunos) {
  const c = { completo: 0, sem_cep: 0, sem_endereco: 0, cep_invalido: 0 };
  alunos.forEach((a) => { c[classificar(a.data)] += 1; });
  return c;
}

function imprimirContagem(titulo, alunos) {
  const c = contar(alunos);
  const ativos = alunos.filter((a) => a.data.status === 'ativo').length;
  console.log(`\n${titulo}: ${alunos.length} alunos (${ativos} ativos)`);
  Object.entries(ROTULOS).forEach(([k, rot]) => console.log(`  ${String(c[k]).padStart(4)}  ${rot}`));
  return c;
}

// ── CSV ─────────────────────────────────────────────────────────────────────

const celula = (v) => {
  const s = String(v ?? '');
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (linhas, colunas) => '\uFEFF' + [colunas.join(';'), ...linhas.map((l) => colunas.map((c) => celula(l[c])).join(';'))].join('\r\n') + '\r\n';
const textoCandidatos = (cs = []) => cs.map((c) => `${c.cep} ${c.logradouro} (${c.bairro})${c.complemento ? ` [${c.complemento}]` : ''}`).join(' | ');

// ── Dry-run ─────────────────────────────────────────────────────────────────

async function dryRun() {
  const alunos = await lerAlunos();
  imprimirContagem('Alunos', alunos);

  const alvo = alunos.filter((a) => {
    const k = classificar(a.data);
    return k === 'sem_cep' || (k === 'cep_invalido' && enderecoDe(a.data));
  });
  console.log(`\nConsultando o ViaCEP para ${alvo.length} aluno(s) (máx. 2 req/s)…`);

  const linhas = [];
  for (const a of alvo) {
    const endereco = enderecoDe(a.data);
    const base = {
      id: a.id,
      nome: a.data.name || '',
      status: a.data.status || '',
      situacao: ROTULOS[classificar(a.data)],
      endereco,
      cep_atual: String(a.data.cep || ''),
    };
    const lido = lerEndereco(endereco);
    if (!lido) {
      linhas.push({ ...base, decisao: 'revisar', cep_proposto: '', fonte_ou_motivo: 'não deu para identificar a rua', candidatos: '' });
      continue;
    }
    const resultado = escolherCep(lido, await buscarViaCep(lido));
    linhas.push({
      ...base,
      decisao: resultado.cep ? 'gravar' : 'revisar',
      cep_proposto: resultado.cep || '',
      fonte_ou_motivo: resultado.cep ? resultado.fonte : resultado.motivo,
      candidatos: textoCandidatos(resultado.candidatos),
      rua_lida: lido.logradouro,
      bairro_lido: lido.bairro,
      cidade_lida: `${lido.cidade}${lido.cidadePresumida ? ' (presumida)' : ''} - ${lido.uf}`,
    });
  }

  // Pré-cadastros pendentes: só leitura.
  const pre = (await colecao('pre-cadastros').where('status', '==', 'pendente').get()).docs.map((d) => d.data());
  const preSemCep = pre.filter((p) => classificar(p) === 'sem_cep').length;
  const preInvalido = pre.filter((p) => classificar(p) === 'cep_invalido').length;
  console.log(`\nPré-cadastros pendentes: ${pre.length} · ${preSemCep} com endereço sem CEP · ${preInvalido} com CEP inválido (não alterados)`);

  const gravar = linhas.filter((l) => l.decisao === 'gravar');
  const porFonte = gravar.reduce((acc, l) => ({ ...acc, [l.fonte_ou_motivo]: (acc[l.fonte_ou_motivo] || 0) + 1 }), {});
  console.log(`\nProposta: ${gravar.length} CEP(s) a gravar ${JSON.stringify(porFonte)} · ${linhas.length - gravar.length} para revisar manualmente`);

  fs.mkdirSync(SAIDA, { recursive: true });
  const c = carimbo();
  const arqCsv = path.join(SAIDA, `revisao-${c}.csv`);
  const arqPlano = path.join(SAIDA, `plano-${c}.json`);
  const ordem = (l) => (l.decisao === 'gravar' ? 1 : 0); // revisar primeiro
  const ordenadas = [...linhas].sort((x, y) => ordem(x) - ordem(y) || x.nome.localeCompare(y.nome, 'pt-BR'));
  fs.writeFileSync(arqCsv, csv(ordenadas, ['decisao', 'nome', 'status', 'situacao', 'endereco', 'cep_atual', 'cep_proposto', 'fonte_ou_motivo', 'candidatos', 'rua_lida', 'bairro_lido', 'cidade_lida', 'id']));
  fs.writeFileSync(arqPlano, JSON.stringify({
    geradoEm: new Date().toISOString(),
    itens: gravar.map((l) => ({ id: l.id, nome: l.nome, endereco: l.endereco, cepAtual: l.cep_atual, cepNovo: l.cep_proposto, fonte: l.fonte_ou_motivo })),
  }, null, 2));
  console.log(`\nRelatório (abra no Excel): ${arqCsv}`);
  console.log(`Plano para o --apply:      ${arqPlano}`);
  console.log('\nNada foi gravado. Depois do OK no relatório:');
  console.log(`  node scripts/completar-cep.mjs --apply "${path.relative(process.cwd(), arqPlano)}"`);
}

// ── Apply ───────────────────────────────────────────────────────────────────

async function aplicar() {
  const plano = JSON.parse(fs.readFileSync(PLANO, 'utf8'));
  const alunos = await lerAlunos();
  const porId = new Map(alunos.map((a) => [a.id, a]));

  const mudar = [];
  const pulados = [];
  for (const item of plano.itens) {
    const a = porId.get(item.id);
    if (!a) { pulados.push({ ...item, motivo: 'aluno não existe mais' }); continue; }
    if (String(a.data.cep || '') !== item.cepAtual || enderecoDe(a.data) !== item.endereco) {
      pulados.push({ ...item, motivo: 'CEP ou endereço mudou desde o relatório' });
      continue;
    }
    if (!cepDigitos(item.cepNovo)) { pulados.push({ ...item, motivo: 'CEP do plano inválido' }); continue; }
    mudar.push({ a, item });
  }

  fs.mkdirSync(SAIDA, { recursive: true });
  const c = carimbo();
  const arqBackup = path.join(SAIDA, `backup-${c}.json`);
  fs.writeFileSync(arqBackup, JSON.stringify(mudar.map(({ a }) => ({ id: a.id, data: a.data })), null, 2));
  console.log(`Backup de ${mudar.length} documento(s): ${arqBackup}`);

  const agora = new Date().toISOString();
  for (let i = 0; i < mudar.length; i += LOTE) {
    const batch = db.batch();
    mudar.slice(i, i + LOTE).forEach(({ a, item }) => batch.update(a.ref, { cep: item.cepNovo }));
    await batch.commit();
  }

  const arqLog = path.join(SAIDA, `aplicado-${c}.csv`);
  fs.writeFileSync(arqLog, csv([
    ...mudar.map(({ a, item }) => ({ id: a.id, nome: item.nome, cep_antigo: item.cepAtual, cep_novo: item.cepNovo, data: agora, resultado: 'gravado' })),
    ...pulados.map((p) => ({ id: p.id, nome: p.nome, cep_antigo: p.cepAtual, cep_novo: p.cepNovo, data: agora, resultado: `pulado: ${p.motivo}` })),
  ], ['id', 'nome', 'cep_antigo', 'cep_novo', 'data', 'resultado']));
  console.log(`Gravados: ${mudar.length} · pulados: ${pulados.length} · log: ${arqLog}`);

  // Releitura: quantos ainda estão sem CEP e por quê.
  const depois = await lerAlunos();
  imprimirContagem('Depois da gravação', depois);
  const manuais = depois.filter((a) => ['sem_cep', 'cep_invalido'].includes(classificar(a.data)) && a.data.status === 'ativo');
  if (manuais.length) {
    console.log(`\nAtivos para a secretaria confirmar com o responsável (${manuais.length}):`);
    manuais.slice(0, 40).forEach((a) => console.log(`  - ${a.data.name || a.id}: "${enderecoDe(a.data)}"${a.data.cep ? ` (CEP atual "${a.data.cep}")` : ''}`));
    if (manuais.length > 40) console.log(`  … e mais ${manuais.length - 40} (ver o CSV de revisão)`);
  }
}

await (APPLY ? aplicar() : dryRun());
process.exit(0);
