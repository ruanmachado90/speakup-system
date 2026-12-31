import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  collection, addDoc, getDocs, deleteDoc,
  doc, setDoc, Timestamp, query, where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { buscarAlunosPorIds } from '../utils/buscarAlunos';

/**
 * Alunos com nota nesta turma/semestre que já não estão nela (trocaram de
 * turma ou cancelaram). A nota nunca é apagada ao sair, mas a tela listava só
 * a turma atual e ela sumia. Devolve [{ ...aluno, saiu: true }].
 */
export function useExAlunosComNotas(atuais = [], gradesMap = {}) {
  const ids = Object.keys(gradesMap).filter((id) => !atuais.some((a) => a.id === id)).sort();
  const chave = ids.join(',');
  const [achados, setAchados] = useState({ chave: '', alunos: [] });
  useEffect(() => {
    if (!chave) return undefined;
    let vivo = true;
    const lista = chave.split(',');
    buscarAlunosPorIds(lista)
      .then((docs) => {
        if (!vivo) return;
        const porId = new Map(docs.map((a) => [a.id, a]));
        setAchados({ chave, alunos: lista.map((id) => ({ ...(porId.get(id) || { id, name: 'Aluno removido' }), saiu: true })) });
      })
      .catch((err) => console.error('[useExAlunosComNotas] Erro ao buscar ex-alunos:', err));
    return () => { vivo = false; };
  }, [chave]);
  return chave && achados.chave === chave ? achados.alunos : [];
}

// ── 3 categorias fixas ────────────────────────────────────────────────────────
// Reading & Use of English = 50pts, Listening = 30pts, Speaking = 20pts → total 100pts
// ("Written" até 31/12/2026: o Ruan trocou porque é formato de prova e a prova não tem Writing;
//  o tipo continua 'written' e o prefixo W, para as provas e notas já lançadas não mudarem.)
export const CATEGORIAS = [
  { tipo: 'written',   label: 'Reading & Use of English', labelPt: 'Leitura e Gramática', max: 50, prefix: 'W', bg: '#0e48fe', bgMedia: '#0b3ad4' },
  { tipo: 'listening', label: 'Listening', labelPt: 'Áudio',   max: 30, prefix: 'L', bg: '#0284c7', bgMedia: '#0369a1' },
  { tipo: 'speaking',  label: 'Speaking',  labelPt: 'Oral',    max: 20, prefix: 'S', bg: '#6366f1', bgMedia: '#4f46e5' },
];

// ── Conceito ──────────────────────────────────────────────────────────────────
export function calcularConceito(total) {
  if (total >= 95) return 'A+';
  if (total >= 90) return 'A';
  if (total >= 85) return 'B+';
  if (total >= 80) return 'B';
  if (total >= 75) return 'C+';
  if (total >= 70) return 'C';
  if (total >= 60) return 'C-';
  if (total >= 50) return 'D';
  return 'F';
}

export function conceitoCor(c) {
  if (['A+', 'A'].includes(c)) return '#059669';
  if (['B+', 'B'].includes(c)) return '#2563eb';
  if (['C+', 'C'].includes(c)) return '#d97706';
  if (c === 'C-') return '#ea580c';
  return '#dc2626';
}

/**
 * Calcula a media da categoria para um aluno.
 * Formula: media das porcentagens de cada prova * max da categoria
 * Retorna null se nenhuma prova foi lancada.
 */
export function calcularMediaCategoria(avsCategoria, scores, categoriaMax) {
  // Só conta prova com pontuação válida (> 0) e nota numérica lançada — nota
  // em branco ("") não vira zero, e prova sem `pontos` não vira Infinity/NaN.
  const scored = avsCategoria.filter(av => {
    const nota = scores?.[av.id];
    return Number(av.pontos) > 0 && nota != null && nota !== '' && Number.isFinite(Number(nota));
  });
  if (scored.length === 0) return null;
  // Nota acima do máximo da prova (erro de digitação) conta como 100%, nunca mais.
  const pct = (av) => Math.min(1, Math.max(0, Number(scores[av.id]) / Number(av.pontos)));
  const avgPct = scored.reduce((s, av) => s + pct(av), 0) / scored.length;
  return parseFloat((avgPct * categoriaMax).toFixed(2));
}

// ── Hook principal ────────────────────────────────────────────────────────────
export function useGrades({ professorSlug, turmaId, semestre }) {
  const [avaliacoes, setAvaliacoes] = useState([]);
  const [gradesDocs, setGradesDocs] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchAll = useCallback(async () => {
    if (!professorSlug || !turmaId || !semestre) {
      setAvaliacoes([]);
      setGradesDocs([]);
      return;
    }
    setLoading(true);
    try {
      const [avSnap, gSnap] = await Promise.all([
        getDocs(query(
          collection(db, 'avaliacoes'),
          where('turmaId', '==', turmaId),
          where('semestre', '==', semestre),
        )),
        getDocs(query(
          collection(db, 'grades'),
          where('turmaId', '==', turmaId),
          where('semestre', '==', semestre),
        )),
      ]);
      setAvaliacoes(
        avSnap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)),
      );
      setGradesDocs(gSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      console.error('useGrades fetch error:', e);
      setAvaliacoes([]);
      setGradesDocs([]);
    } finally {
      setLoading(false);
    }
  }, [professorSlug, turmaId, semestre]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const gradesMapRef = useRef({});

  const gradesMap = useMemo(() => {
    const map = {};
    for (const g of gradesDocs) {
      map[g.studentId] = { scores: g.scores || {}, faltas: g.faltas ?? 0 };
    }
    gradesMapRef.current = map;
    return map;
  }, [gradesDocs]);

  const addAvaliacao = useCallback(async ({ tipo, pontos }) => {
    const cat = CATEGORIAS.find(c => c.tipo === tipo);
    const existingOfType = avaliacoes.filter(a => a.tipo === tipo).length;
    const label = `${cat.prefix}${existingOfType + 1}`;
    const ordem = avaliacoes.length;
    const data = {
      turmaId, professorSlug, semestre,
      tipo, pontos, label, ordem,
      createdAt: Timestamp.now(),
    };
    const ref = await addDoc(collection(db, 'avaliacoes'), data);
    setAvaliacoes(prev => [...prev, { id: ref.id, ...data }]);
  }, [turmaId, professorSlug, semestre, avaliacoes]);

  const deleteAvaliacao = useCallback(async (avId) => {
    await deleteDoc(doc(db, 'avaliacoes', avId));
    setAvaliacoes(prev => prev.filter(a => a.id !== avId));
    setGradesDocs(prev => prev.map(g => {
      const scores = { ...g.scores };
      delete scores[avId];
      return { ...g, scores };
    }));
  }, []);

  const upsertGrade = useCallback(async (studentId, updates) => {
    const gradeId = `${turmaId}_${semestre}_${studentId}`;
    const existingData = gradesMapRef.current[studentId];
    const merged = {
      studentId, turmaId, professorSlug, semestre,
      scores: {}, faltas: 0,
      ...(existingData ? { scores: existingData.scores, faltas: existingData.faltas } : {}),
      ...updates,
      updatedAt: Timestamp.now(),
    };
    await setDoc(doc(db, 'grades', gradeId), merged);
    gradesMapRef.current = {
      ...gradesMapRef.current,
      [studentId]: { scores: merged.scores, faltas: merged.faltas },
    };
    setGradesDocs(prev => {
      const idx = prev.findIndex(g => g.studentId === studentId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { id: gradeId, ...merged };
        return next;
      }
      return [...prev, { id: gradeId, ...merged }];
    });
  }, [turmaId, semestre, professorSlug]);

  const setScore = useCallback(async (studentId, avaliacaoId, score) => {
    const existing = gradesMapRef.current[studentId];
    const scores = { ...(existing?.scores || {}), [avaliacaoId]: score };
    await upsertGrade(studentId, { scores });
  }, [upsertGrade]);

  const setFaltas = useCallback(async (studentId, faltas) => {
    await upsertGrade(studentId, { faltas: parseInt(faltas) || 0 });
  }, [upsertGrade]);

  return {
    avaliacoes, gradesMap, loading,
    addAvaliacao, deleteAvaliacao,
    setScore, setFaltas,
  };
}
