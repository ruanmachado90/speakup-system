// Turmas em andamento que servem para o resultado de um placement test.
// A turma guarda `nivel` (CEFR, obrigatório) e, nas criadas pelo formulário
// novo, `curso` e `book`. Nas antigas o curso só aparece no nome.

const norm = (s) => String(s || '').normalize('NFD').replace(/\p{Mn}/gu, '').toUpperCase().trim();

/** kids | teens | reforco | adulto (General English, Business, VIP, Cambridge…). */
export function grupoDaTurma(t) {
  const c = norm(`${t?.curso || ''} ${t?.nome || ''}`);
  if (c.includes('KIDS')) return 'kids';
  if (c.includes('TEENS')) return 'teens';
  if (c.includes('REFORC')) return 'reforco';
  return 'adulto';
}

const lotacao = (t) => {
  const alunos = Number(t.alunosCount) || (Array.isArray(t.alunosIds) ? t.alunosIds.length : 0);
  const max = Math.max(1, Number(t.maxAlunos) || 15);
  return { alunos, max, vagas: Math.max(0, max - alunos) };
};

/**
 * Turmas que batem com a regra da faixa: mesmo grupo e (book ou nível).
 * Com book e nível na regra, vale qualquer um dos dois (turma antiga sem book
 * entra pelo nível). Ordena pelas que têm mais vagas.
 */
export function turmasParaFaixa(turmas = [], regra) {
  if (!regra) return [];
  return turmas
    .filter((t) => grupoDaTurma(t) === regra.grupo)
    .filter((t) => {
      const porBook = regra.books && Number(t.book) > 0 && regra.books.includes(Number(t.book));
      const porNivel = regra.niveis && regra.niveis.includes(String(t.nivel || '').trim().toUpperCase());
      if (!regra.books && !regra.niveis) return true;
      if (regra.books && !regra.niveis && !(Number(t.book) > 0)) return true;   // sem book e sem regra de nível: não dá para excluir
      return porBook || porNivel;
    })
    .map((t) => ({ ...t, ...lotacao(t) }))
    .sort((a, b) => b.vagas - a.vagas || String(a.nome).localeCompare(String(b.nome)));
}
