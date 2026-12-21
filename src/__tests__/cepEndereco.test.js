import {
  classificar, lerEndereco, escolherCep, nomeDaRua, cepDigitos, chaveDeBusca, urlViaCep,
} from '../utils/cepEndereco';

const r = (cep, logradouro, bairro, complemento = '') => ({ cep, logradouro, bairro, complemento, localidade: 'Cataguases', uf: 'MG' });

describe('classificar', () => {
  test('as quatro situações', () => {
    expect(classificar({ cep: '36770-028', address: 'Rua X, Centro, Cataguases - MG' })).toBe('completo');
    expect(classificar({ cep: '', address: 'Rua X, Centro' })).toBe('sem_cep');
    expect(classificar({ cep: '36770', address: 'Rua X' })).toBe('cep_invalido');
    expect(classificar({ cep: '', address: '  ' })).toBe('sem_endereco');
    expect(classificar({ cep: '36770-028' })).toBe('sem_endereco');
    expect(classificar({ endereco: 'Rua X', cep: '' })).toBe('sem_cep'); // pré-cadastro
  });
  test('cepDigitos', () => {
    expect(cepDigitos('36.770-028')).toBe('36770028');
    expect(cepDigitos('3677002')).toBe('');
  });
});

describe('lerEndereco', () => {
  test('formato do formulário público', () => {
    expect(lerEndereco('Rua Coronel Vieira, Centro, Cataguases - MG')).toEqual({
      logradouro: 'Rua Coronel Vieira', numero: '', bairro: 'Centro', cidade: 'Cataguases', uf: 'MG', cidadePresumida: false,
    });
  });
  test('com número, complemento e variações de cidade/UF', () => {
    expect(lerEndereco('Rua João Pessoa, 45, apto 201, Vila Tereza, Cataguases/MG'))
      .toMatchObject({ logradouro: 'Rua João Pessoa', numero: '45', bairro: 'Vila Tereza', cidade: 'Cataguases', uf: 'MG' });
    expect(lerEndereco('Av. Astolfo Dutra 1200 - Centro - Cataguases MG'))
      .toMatchObject({ logradouro: 'Av. Astolfo Dutra', numero: '1200', bairro: 'Centro', cidade: 'Cataguases', uf: 'MG' });
    expect(lerEndereco('Rua Xavier nº 12, Bairro Paraíso, Ubá - MG, CEP 36500-000'))
      .toMatchObject({ logradouro: 'Rua Xavier', numero: '12', bairro: 'Paraíso', cidade: 'Ubá', uf: 'MG' });
    expect(lerEndereco('Rua Alferes Tiradentes, s/n, Centro, Cataguases'))
      .toMatchObject({ numero: 's/n', bairro: 'Centro', cidade: 'Cataguases', cidadePresumida: false });
  });
  test('sem cidade: presume Cataguases, marcado', () => {
    expect(lerEndereco('Rua das Flores, 10, Jardim')).toMatchObject({ cidade: 'Cataguases', uf: 'MG', cidadePresumida: true, bairro: 'Jardim' });
  });
  test('sem rua identificável → null', () => {
    expect(lerEndereco('')).toBeNull();
    expect(lerEndereco('Rua 15')).toBeNull();
  });
});

describe('nome da rua', () => {
  test('tira o tipo e abre abreviações', () => {
    expect(nomeDaRua('R. Cel. Vieira')).toBe(nomeDaRua('Rua Coronel Vieira'));
    expect(nomeDaRua('Praça Gov. Valadares')).toBe('governador valadares');
    expect(urlViaCep(lerEndereco('Rua Cel. Vieira, Centro, Cataguases - MG'))).toBe('https://viacep.com.br/ws/MG/Cataguases/coronel%20vieira/json/');
    expect(chaveDeBusca(lerEndereco('R. Cel Vieira, Centro, Cataguases-MG'))).toBe(chaveDeBusca(lerEndereco('Rua Coronel Vieira, Centro, Cataguases - MG')));
  });
});

describe('escolherCep: na dúvida não grava', () => {
  const end = (texto) => lerEndereco(texto);

  test('resultado único da rua exata', () => {
    const e = escolherCep(end('Rua Coronel Vieira, Centro, Cataguases - MG'), [r('36770-028', 'Rua Coronel Vieira', 'Centro')]);
    expect(e).toMatchObject({ cep: '36770-028', fonte: 'viacep: resultado único' });
  });

  test('ignora ruas parecidas que o ViaCEP devolve (busca por "contém")', () => {
    const e = escolherCep(end('Rua João Pessoa, Vila Tereza, Cataguases - MG'), [
      r('36772-020', 'Rua João Pessoa', 'Vila Tereza'),
      r('36771-000', 'Rua Presidente João Pessoa', 'Centro'),
    ]);
    expect(e.cep).toBe('36772-020');
  });

  test('vários CEPs: o bairro decide', () => {
    const lista = [r('36770-100', 'Rua Santa Rita', 'Centro'), r('36773-200', 'Rua Santa Rita', 'Taquara Preta')];
    expect(escolherCep(end('Rua Santa Rita, 30, Taquara Preta, Cataguases - MG'), lista)).toMatchObject({ cep: '36773-200', fonte: 'viacep: bairro confere' });
    const semBairro = escolherCep(end('Rua Santa Rita, 30, Cataguases - MG'), lista);
    expect(semBairro.cep).toBeNull();
    expect(semBairro.candidatos).toHaveLength(2);
  });

  test('faixa de número no mesmo bairro → revisar', () => {
    const e = escolherCep(end('Av. Astolfo Dutra, 900, Centro, Cataguases - MG'), [
      r('36770-001', 'Avenida Astolfo Dutra', 'Centro', 'até 799/800'),
      r('36770-002', 'Avenida Astolfo Dutra', 'Centro', 'de 801/802 ao fim'),
    ]);
    expect(e.cep).toBeNull();
    expect(e.motivo).toMatch(/faixa/);
  });

  test('cidade presumida exige bairro que confere', () => {
    const lista = [r('36770-028', 'Rua Coronel Vieira', 'Centro')];
    expect(escolherCep(end('Rua Coronel Vieira, 10, Centro'), lista).cep).toBe('36770-028');
    expect(escolherCep(end('Rua Coronel Vieira, 10'), lista).cep).toBeNull();
    expect(escolherCep(end('Rua Coronel Vieira, 10, Granjaria'), lista).cep).toBeNull();
  });

  test('nenhum resultado ou só nome parecido → revisar', () => {
    expect(escolherCep(end('Rua Inexistente, Centro, Cataguases - MG'), []).motivo).toMatch(/nenhum resultado/);
    const e = escolherCep(end('Rua José Silva, Centro, Cataguases - MG'), [r('36770-500', 'Rua José da Silva', 'Centro')]);
    expect(e.cep).toBeNull();
    expect(e.candidatos[0].cep).toBe('36770-500');
  });
});

describe('formulários', () => {
  test('endereço a partir do ViaCEP (inclusive CEP geral da cidade)', () => {
    const { enderecoDoViaCep } = require('../utils/cepEndereco');
    expect(enderecoDoViaCep({ logradouro: 'Rua Coronel Vieira', bairro: 'Centro', localidade: 'Cataguases', uf: 'MG' })).toBe('Rua Coronel Vieira, Centro, Cataguases - MG');
    expect(enderecoDoViaCep({ logradouro: '', bairro: '', localidade: 'Astolfo Dutra', uf: 'MG' })).toBe('Astolfo Dutra - MG');
    expect(enderecoDoViaCep({ erro: true })).toBe('');
  });
  test('validação de CEP e endereço', () => {
    const { validarCepEndereco } = require('../utils/cepEndereco');
    expect(validarCepEndereco({ cep: '36770-028', endereco: 'Rua Coronel Vieira, 45, Centro, Cataguases - MG' })).toEqual({});
    expect(validarCepEndereco({ cep: '36770-028', endereco: 'Rua Coronel Vieira, s/n, Centro' })).toEqual({});
    expect(validarCepEndereco({ cep: '3677', endereco: '' })).toEqual({ cep: expect.any(String), endereco: 'Informe o endereço.' });
    expect(validarCepEndereco({ cep: '36770028', endereco: 'Rua Coronel Vieira, Centro, Cataguases - MG' }).endereco).toMatch(/número/);
  });
});
