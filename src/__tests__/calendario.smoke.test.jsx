import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { CALENDARIO_2027 } from '../utils/calendario2027';

jest.mock('../firebase', () => ({ db: {}, auth: {} }));
const mockSalvar = jest.fn().mockResolvedValue();
let mockDados = null;
jest.mock('../hooks/useCalendarioLetivo', () => ({
  useCalendarioLetivo: () => ({ dados: mockDados, loading: false, salvarCalendario: mockSalvar }),
}));

import Calendar from '../pages/Calendar';

describe('página Calendário (montagem)', () => {
  beforeEach(() => { jest.useFakeTimers().setSystemTime(new Date('2026-12-31T10:00:00')); });
  afterEach(() => { jest.useRealTimers(); mockSalvar.mockClear(); });

  it('sem 2027 gravado, oferece gravar o calendário aprovado', () => {
    mockDados = null;
    render(<Calendar />);
    fireEvent.click(screen.getByText('Gravar calendário 2027'));
    expect(mockSalvar).toHaveBeenCalledWith(CALENDARIO_2027);
  });

  it('com 2027 gravado, mostra janeiro com a agenda embaixo, e não mostra contagem de dias', () => {
    mockDados = CALENDARIO_2027;
    render(<Calendar />);
    expect(screen.queryByText('Gravar calendário 2027')).toBeNull();
    expect(screen.getAllByText('Inauguração da nova sede').length).toBeGreaterThan(0);
    expect(screen.getByText('6 atividades programadas')).toBeTruthy();
    expect(screen.queryByText(/dias com aula/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Dez' }));
    expect(screen.getAllByText('Encerramento do ano letivo').length).toBeGreaterThan(0);
  });

  it('troca para o ano inteiro e volta para um mês', () => {
    mockDados = CALENDARIO_2027;
    render(<Calendar />);
    fireEvent.click(screen.getByRole('button', { name: 'Ano inteiro' }));
    expect(screen.getByText('2027 inteiro')).toBeTruthy();
    expect(screen.getAllByText('Ver mês ›')).toHaveLength(12);
    expect(screen.getByText('Recesso de Carnaval')).toBeTruthy();
    fireEvent.click(screen.getAllByText('Ver mês ›')[6]);
    expect(screen.getByText('Julho')).toBeTruthy();
    expect(screen.getAllByText('Férias escolares de julho').length).toBeGreaterThan(0);
  });
});
