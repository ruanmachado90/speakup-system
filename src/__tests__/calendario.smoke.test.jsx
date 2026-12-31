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

  it('com 2027 gravado, mostra janeiro e a agenda do mês, e filtra por segmento', () => {
    mockDados = CALENDARIO_2027;
    render(<Calendar />);
    expect(screen.queryByText('Gravar calendário 2027')).toBeNull();
    expect(screen.getAllByText('Inauguração da nova sede').length).toBeGreaterThan(0);
    expect(screen.getByText('6 atividades programadas')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Adults' }));
    expect(screen.queryByText('Início do ano letivo · Kids e Teens')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Dez' }));
    expect(screen.getAllByText('Encerramento do ano letivo').length).toBeGreaterThan(0);
  });
});
