import { useContext } from 'react';
import { DataContext } from '../context/DataContext';
import { precoDoCurso } from '../utils/precoCurso';

/**
 * Preço do curso na tabela de Configurações (null se não houver). Lê o
 * contexto sem exigir o provider: fora dele (testes) só não há preço.
 */
export function usePrecoDoCurso(curso) {
  const precos = useContext(DataContext)?.parametros?.precoPorCurso;
  return precoDoCurso(precos, curso);
}
