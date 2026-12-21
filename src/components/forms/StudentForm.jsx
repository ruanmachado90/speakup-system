import React, { useState, useContext, useMemo } from 'react';
import { Form } from '../ui';
import { useUI } from '../../context/UIContext';
import { useLoading } from '../../context/LoadingContext';
import { DataContext } from '../../context/DataContext';
import { CursoBookSelect, TeacherSelect, ContratoFinanceiroFields, AvisoCpfExistente } from '../students/MatriculaFields';
import MudancaMensalidade from '../students/MudancaMensalidade';
import HistoricoMensalidade from '../students/HistoricoMensalidade';
import BolsaFields from '../students/BolsaFields';
import { alunosComMesmoCpf } from '../../utils/matricula';

const formatCPF = (value) => {
  const numbers = value.replace(/\D/g, '');
  if (numbers.length <= 11) {
    return numbers
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return value;
};

const formatPhone = (value) => {
  const numbers = value.replace(/\D/g, '');
  if (numbers.length <= 11) {
    return numbers
      .replace(/(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{5})(\d)/, '$1-$2');
  }
  return value;
};

const formatCEP = (value) => value.replace(/\D/g, '').slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2');

const MaskedInput = ({ label, name, defaultValue, mask, required, onValueChange }) => {
  const [value, setValue] = useState(defaultValue || '');

  const handleChange = (e) => {
    const rawValue = e.target.value;
    const formatted = mask === 'cpf' ? formatCPF(rawValue) : mask === 'phone' ? formatPhone(rawValue) : mask === 'cep' ? formatCEP(rawValue) : rawValue;
    setValue(formatted);
    onValueChange?.(formatted);
  };

  return (
    <div className="flex flex-col">
      <label htmlFor={name} className="text-sm font-bold text-slate-600 mb-1">{label}</label>
      <input
        id={name}
        type="text"
        name={name}
        value={value}
        onChange={handleChange}
        required={required}
        className="border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent"
      />
    </div>
  );
};

/**
 * Novo aluno (matrícula de balcão) e edição de cadastro.
 *
 * Novo: mesmos campos da confirmação de pré-cadastro — curso/book/professor e
 * contrato financeiro com a data de cada parcela.
 * Edição: dados cadastrais, curso/professor e mensalidade. Vencimentos e nº de
 * parcelas ficam no Financeiro (editar aqui recalculava todas as parcelas).
 */
export const StudentForm = ({ onSubmit }) => {
  const { modal, closeModal } = useUI();
  const { saving } = useLoading();
  const students = useContext(DataContext)?.students;
  const aluno = modal.data || {};
  const editando = Boolean(aluno.id);
  const [cpf, setCpf] = useState(aluno.cpf || '');

  // Mensalidade é controlada: mudá-la abre o passo que decide se a mudança
  // vale só daqui pra frente (plano) ou retroage (correção de cadastro).
  const feeAnterior = Number(aluno.fee) || 0;
  const [fee, setFee] = useState(aluno.fee ?? '');
  const feeNum = Number(fee);
  const feeMudou = editando && feeNum > 0 && feeNum !== feeAnterior;

  const payments = useContext(DataContext)?.payments;
  const parcelasDoAluno = useMemo(
    () => (aluno.id ? (payments || []).filter((p) => p.studentId === aluno.id) : []),
    [payments, aluno.id]
  );

  // Na matrícula nova, CPF já cadastrado: ativo bloqueia, inativo sugere reativar.
  const duplicados = useMemo(
    () => (editando ? [] : alunosComMesmoCpf(students || [], cpf)),
    [editando, students, cpf]
  );
  const bloqueado = duplicados.some((s) => s.status !== 'cancelado');

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <h3 className="text-2xl font-black text-[#0a2540]">
        {editando ? "Editar Aluno" : "Nova Matrícula"}
      </h3>

      <div className="grid grid-cols-2 gap-4">
        <Form label="Nome do aluno" name="name" defaultValue={aluno.name} required />
        <MaskedInput label="CPF do aluno" name="cpf" defaultValue={aluno.cpf} mask="cpf" required onValueChange={setCpf} />
        <MaskedInput label="Contato do aluno" name="contact" defaultValue={aluno.contact} mask="phone" required />
        <Form label="E-mail do aluno" name="email" type="email" defaultValue={aluno.email} />
        <Form label="Data de Nascimento" name="dataNascimento" type="date" defaultValue={aluno.dataNascimento} />
      </div>

      <AvisoCpfExistente duplicados={duplicados} />

      <div className="bg-slate-50 p-4 rounded-xl space-y-3">
        <p className="text-xs font-bold text-slate-500">Responsável financeiro (obrigatório para menor de idade — sai no contrato)</p>
        <div className="grid grid-cols-2 gap-4">
          <Form label="Nome" name="responsibleName" defaultValue={aluno.responsibleName} />
          <MaskedInput label="CPF" name="responsibleCpf" defaultValue={aluno.responsibleCpf} mask="cpf" />
          <MaskedInput label="Contato" name="responsibleContact" defaultValue={aluno.responsibleContact} mask="phone" />
          <Form label="E-mail" name="responsibleEmail" type="email" defaultValue={aluno.responsibleEmail} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <MaskedInput label="CEP" name="cep" defaultValue={aluno.cep} mask="cep" />
        <div className="col-span-2">
          <Form label="Endereço" name="address" defaultValue={aluno.address} placeholder="Rua, número, bairro, cidade - UF" />
        </div>
      </div>

      <CursoBookSelect defaultCurso={aluno.course} defaultBook={aluno.book} />
      <TeacherSelect defaultValue={aluno.teacher} defaultProfessorId={aluno.professorId} required />

      {editando ? (
        <div className="space-y-3">
          <div className="flex flex-col">
            <label htmlFor="fee" className="text-sm font-bold text-slate-600 mb-1">
              Mensalidade (R$) <span className="text-rose-500">*</span>
            </label>
            <input
              id="fee"
              name="fee"
              type="number"
              min="0.01"
              step="0.01"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              required
              className="border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          {feeMudou ? (
            <MudancaMensalidade fee={Number(fee)} feeAnterior={feeAnterior} parcelas={parcelasDoAluno} />
          ) : (
            <p className="text-xs text-slate-500">
              Para mudar a data de uma parcela, use o Financeiro.
            </p>
          )}

          <HistoricoMensalidade historico={aluno.historicoMensalidade} />
        </div>
      ) : (
        <ContratoFinanceiroFields />
      )}

      <BolsaFields aluno={aluno} onUsarComoMensalidade={editando ? (v) => setFee(String(v)) : undefined} />

      <div className="grid grid-cols-2 gap-4">
        <button
          type="button"
          onClick={closeModal}
          className="w-full py-3 rounded-xl font-bold bg-slate-100 text-slate-700"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={saving || bloqueado}
          className={`w-full py-3 rounded-xl font-bold ${saving || bloqueado ? "bg-slate-300 text-slate-600" : "bg-accent text-white"}`}
        >
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </form>
  );
};
