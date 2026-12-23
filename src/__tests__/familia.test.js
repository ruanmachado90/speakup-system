import {
  motivoIrmao, sugestoesDeIrmaos, irmaosVinculados, vincular, desvincular,
  diaDoVencimento, vencimentosDaFamilia, dadosParaIrmao, copiaParaIrmaos, novoFamiliaId,
} from '../utils/familia';
import { irmaosPorResponsavel } from '../utils/renovacao';

const hoje = new Date(2026, 11, 23); // 23/12/2026
const gerarId = () => 'fam_novo';
const resp = { responsibleName: 'Marina Ferreira', responsibleCpf: '123.456.789-00', responsibleContact: '(32) 99999-1234' };
const alice = { id: 'a', name: 'Alice Ferreira', status: 'ativo', ...resp, cep: '36770-000', address: 'Rua Xavier, 10' };
const bento = { id: 'b', name: 'Bento Ferreira', status: 'ativo', ...resp };
const outro = { id: 'c', name: 'Caio Souza', status: 'ativo', responsibleName: 'João Souza', responsibleContact: '(32) 98888-0000' };

describe('quem parece irmão', () => {
  it('CPF, telefone ou nome completo do responsável', () => {
    expect(motivoIrmao(alice, bento)).toBe('mesmo CPF do responsável');
    expect(motivoIrmao({ ...alice, responsibleCpf: '' }, { ...bento, responsibleCpf: '' })).toBe('mesmo telefone do responsável');
    expect(motivoIrmao({ responsibleName: 'Marina  Férreira' }, { responsibleName: 'MARINA FERREIRA' })).toBe('mesmo nome do responsável');
    expect(motivoIrmao(alice, outro)).toBeNull();
  });

  it('adultos sem responsável com o mesmo telefone não viram irmãos', () => {
    expect(motivoIrmao({ contact: '32999991234' }, { contact: '32999991234' })).toBeNull();
  });

  it('sugere só ativos ainda não vinculados', () => {
    const cancelado = { ...bento, id: 'x', status: 'cancelado' };
    expect(sugestoesDeIrmaos(alice, [alice, bento, outro, cancelado]).map((s) => s.aluno.id)).toEqual(['b']);
    const ligados = [{ ...alice, familiaId: 'f1' }, { ...bento, familiaId: 'f1' }];
    expect(sugestoesDeIrmaos(ligados[0], ligados)).toEqual([]);
    expect(irmaosVinculados(ligados[0], ligados).map((s) => s.id)).toEqual(['b']);
  });
});

describe('vincular e desvincular', () => {
  it('cria a família quando ninguém tem', () => {
    expect(vincular(alice, bento, [alice, bento], gerarId)).toEqual([{ id: 'a', familiaId: 'fam_novo' }, { id: 'b', familiaId: 'fam_novo' }]);
  });

  it('entra na família que já existe', () => {
    const a = { ...alice, familiaId: 'f1' };
    expect(vincular(bento, a, [a, bento], gerarId)).toEqual([{ id: 'b', familiaId: 'f1' }]);
  });

  it('duas famílias diferentes viram uma só', () => {
    const lista = [{ ...alice, familiaId: 'f1' }, { ...bento, familiaId: 'f2' }, { ...outro, familiaId: 'f2' }];
    expect(vincular(lista[0], lista[1], lista, gerarId)).toEqual([{ id: 'b', familiaId: 'f1' }, { id: 'c', familiaId: 'f1' }]);
  });

  it('tirar da família: se sobra um, ele também sai', () => {
    const dois = [{ ...alice, familiaId: 'f1' }, { ...bento, familiaId: 'f1' }];
    expect(desvincular(dois[0], dois)).toEqual([{ id: 'a', familiaId: null }, { id: 'b', familiaId: null }]);
    const tres = [...dois, { ...outro, familiaId: 'f1' }];
    expect(desvincular(tres[0], tres)).toEqual([{ id: 'a', familiaId: null }]);
  });

  it('id da família', () => {
    expect(novoFamiliaId(() => new Uint8Array(12))).toBe('fam_aaaaaaaaaaaa');
  });
});

describe('vencimentos e matrícula de irmão', () => {
  const parcelas = [
    { studentId: 'a', dueDate: '2026-12-05T00:00:00', status: 'Pago' },
    { studentId: 'a', dueDate: '2027-01-10T00:00:00', status: 'Pendente' },
    { studentId: 'b', dueDate: '2027-01-05T00:00:00', status: 'Pendente' },
    { studentId: 'b', dueDate: '2027-02-05T00:00:00', status: 'cancelada' },
  ];

  it('dia do próximo vencimento em aberto', () => {
    expect(diaDoVencimento('a', parcelas, hoje)).toBe(10);
    expect(diaDoVencimento('b', parcelas, hoje)).toBe(5);
    expect(diaDoVencimento('z', parcelas, hoje)).toBeNull();
  });

  it('avisa quando os irmãos vencem em dias diferentes', () => {
    expect(vencimentosDaFamilia([alice, bento], parcelas, hoje).diferentes).toBe(true);
    expect(vencimentosDaFamilia([alice], parcelas, hoje).diferentes).toBe(false);
  });

  it('matrícula de irmão: responsável, endereço, família e mesmo dia de vencimento', () => {
    const d = dadosParaIrmao(alice, parcelas, hoje, gerarId);
    expect(d).toMatchObject({ ...resp, cep: '36770-000', address: 'Rua Xavier, 10', familiaId: 'fam_novo', vencimentoSugerido: '2027-01-10' });
    expect(d.irmaoDe).toEqual({ id: 'a', name: 'Alice Ferreira', temFamilia: false });
    expect(d.name).toBeUndefined();
    expect(dadosParaIrmao({ ...alice, familiaId: 'f1' }, [], hoje, gerarId)).toMatchObject({ familiaId: 'f1', irmaoDe: { temFamilia: true } });
    expect(dadosParaIrmao(alice, [], hoje, gerarId).vencimentoSugerido).toBeUndefined();
    // sem parcela em aberto: dia do contrato do irmão
    expect(dadosParaIrmao({ ...alice, dueDate: '2026-02-15' }, [], hoje, gerarId).vencimentoSugerido).toBe('2027-01-15');
  });

  it('copiar para os irmãos: só o que mudou, e campo em branco não apaga', () => {
    const cadastro = { ...resp, responsibleContact: '(32) 97777-0000', responsibleEmail: '', name: 'Alice' };
    expect(copiaParaIrmaos(cadastro, [bento])).toEqual([{ id: 'b', dados: { responsibleContact: '(32) 97777-0000' } }]);
    expect(copiaParaIrmaos(resp, [bento])).toEqual([]);
  });
});

describe('renovação reconhece a família vinculada', () => {
  it('familiaId liga mesmo sem dados do responsável em comum', () => {
    const r = irmaosPorResponsavel([
      { id: 'a', familiaId: 'f1', responsibleName: 'Marina' },
      { id: 'b', familiaId: 'f1' },
      { id: 'c', responsibleName: 'Outra Pessoa' },
    ]);
    expect(r).toEqual({ a: ['b'], b: ['a'] });
  });
});
