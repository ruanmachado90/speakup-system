import { doc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { APP_ID } from './constants';

const refAluno = (id) => doc(db, 'artifacts', APP_ID, 'public', 'data', 'students', id);

/**
 * Grava o vínculo de família ([{ id, familiaId }] de familia.js) num lote só:
 * ou todos os irmãos mudam, ou nenhum.
 */
export async function gravarFamilia(mudancas = []) {
  if (!mudancas.length) return 0;
  const batch = writeBatch(db);
  mudancas.forEach(({ id, familiaId }) => batch.update(refAluno(id), { familiaId: familiaId || null }));
  await batch.commit();
  return mudancas.length;
}
