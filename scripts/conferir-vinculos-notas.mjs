// Conferência ANTES de publicar a regra das notas (professor só grava nota da
// própria turma). Só lê. Mostra quem ficaria travado com a regra no ar:
//  - turmas ativas sem professorId (ninguém, exceto admin/secretaria, lança nota);
//  - contas de professor (users) sem professorId (o "Vincular contas" não ligou);
//  - professorId de conta que não existe em `professores`;
//  - notas/provas sem turmaId (a regra recusa alterar).
// Não imprime e-mail nem CPF: só nomes de turma e de professor.
//
// Uso: node scripts/conferir-vinculos-notas.mjs
import admin from 'firebase-admin';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const SERVICE_ACCOUNT_PATH = process.env.GOOGLE_APPLICATION_CREDENTIALS
  || 'C:\\xampp\\htdocs\\lms-speakup\\config\\speakup-system-2c79e080ef8a.json';

const EMULADOR = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
admin.initializeApp(EMULADOR ? { projectId: 'demo-speakup' } : { credential: admin.credential.cert(require(SERVICE_ACCOUNT_PATH)) });
const db = admin.firestore();
const ler = async (c) => (await db.collection(c).get()).docs.map((d) => ({ id: d.id, ...d.data() }));

const [turmas, users, professores, grades, avaliacoes] = await Promise.all(
  ['turmas', 'users', 'professores', 'grades', 'avaliacoes'].map(ler),
);
const idsProfessores = new Set(professores.map((p) => p.id));
const nomeProf = new Map(professores.map((p) => [p.id, p.nome || p.name || p.id]));

const ativa = (t) => t.ativa !== false && t.status !== 'inativa' && t.status !== 'arquivada';
const turmasSemProf = turmas.filter((t) => ativa(t) && !t.professorId);
const turmasProfInexistente = turmas.filter((t) => ativa(t) && t.professorId && !idsProfessores.has(t.professorId));
const contasProf = users.filter((u) => u.role === 'professor');
const contasSemVinculo = contasProf.filter((u) => !u.professorId);
const contasVinculoQuebrado = contasProf.filter((u) => u.professorId && !idsProfessores.has(u.professorId));
const profsComTurma = new Set(turmas.filter(ativa).map((t) => t.professorId).filter(Boolean));
const profsComConta = new Set(contasProf.map((u) => u.professorId).filter(Boolean));
const profsComTurmaSemConta = [...profsComTurma].filter((id) => !profsComConta.has(id));

console.log(`Turmas: ${turmas.length} (${turmas.filter(ativa).length} ativas) · contas de professor: ${contasProf.length} · professores cadastrados: ${professores.length}`);
console.log(`Notas: ${grades.length} · provas: ${avaliacoes.length}\n`);

const lista = (titulo, itens, fmt) => {
  console.log(`${itens.length ? '⚠' : 'ok'} ${titulo}: ${itens.length}`);
  itens.slice(0, 30).forEach((i) => console.log(`    - ${fmt(i)}`));
};
lista('turmas ativas SEM professor', turmasSemProf, (t) => t.nome || t.id);
lista('turmas ativas com professor que não existe no cadastro', turmasProfInexistente, (t) => `${t.nome || t.id} (professorId ${t.professorId})`);
lista('contas de professor SEM vínculo (Vincular contas)', contasSemVinculo, (u) => u.nome || u.slug || u.id);
lista('contas de professor com vínculo para cadastro inexistente', contasVinculoQuebrado, (u) => u.nome || u.id);
lista('professores com turma ativa mas SEM conta vinculada', profsComTurmaSemConta, (id) => nomeProf.get(id) || id);
lista('notas sem turmaId', grades.filter((g) => !g.turmaId), (g) => g.id);
lista('provas sem turmaId', avaliacoes.filter((a) => !a.turmaId), (a) => a.id);
process.exit(0);
