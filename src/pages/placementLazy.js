import { lazy } from 'react';

// Placement tests: aba do painel (admin/secretaria) e página pública dos testes.
export const PlacementTests = lazy(() => import('./PlacementTests'));
export const PlacementPublic = lazy(() => import('./PlacementPublic'));
