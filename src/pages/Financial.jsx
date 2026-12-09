import React, { useState, useMemo } from 'react';
import { useApp } from '../store/AppContext';
import { BRL, fmtDate, todayISO, uid } from '../lib/utils';
import {
  downloadFinancialCsv,
  downloadFinancialXlsx,
  formatPaymentMethod,
  isCardMethod,
} from '../lib/exportFinancial';
import {
  DollarSign,
  Plus,
  UserCheck,
  X,
  Download,
  FileSpreadsheet,
  Calendar,
} from 'lucide-react';

const BANK_ACCOUNTS = [
  'Itaú',
  'Banco do Brasil',
  'Bradesco',
  'Santander',
  'Nubank PJ',
  'Banco Inter',
  'Sicoob',
  'Sicredi',
  'Caixa da Clínica',
];

const CARD_TERMINALS = [
  'Stone',
  'Cielo',
  'Rede',
  'PagBank / PagSeguro',
  'Getnet',
  'Mercado Pago',
  'SumUp',
  'Outra maquininha',
];

function firstDayOfMonthISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

function daysAgoISO(days) {
  const d = new Date(Date.now() - days * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function Financial() {
  const { state, dispatch, toast } = useApp();
  const [activeTab, setActiveTab] = useState('transactions'); // 'transactions' | 'commissions'
  const [filterType, setFilterType] = useState('all'); // 'all' | 'receita' | 'despesa'
  const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'pago' | 'pendente'
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [newTxModal, setNewTxModal] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Form de nova transação
  const [txType, setTxType] = useState('receita');
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('Procedimentos');
  const [txAccount, setTxAccount] = useState('Itaú');
  const [txMethod, setTxMethod] = useState('Pix');
  const [txCardName, setTxCardName] = useState('');
  const [txTerminal, setTxTerminal] = useState('Stone');
  const [txFeePercent, setTxFeePercent] = useState('');
  const [txDate, setTxDate] = useState(todayISO());

  const showCardDetails = isCardMethod(txMethod);
  const showTerminalAndFee = txType === 'receita' && showCardDetails;

  // Transações filtradas por tipo, status e período
  const filteredTx = useMemo(() => {
    return state.transactions.filter((t) => {
      if (filterType !== 'all' && t.type !== filterType) return false;
      if (filterStatus !== 'all' && t.status !== filterStatus) return false;
      const txIso = String(t.date || t.dueDate || '').slice(0, 10);
      if (dateFrom && txIso && txIso < dateFrom) return false;
      if (dateTo && txIso && txIso > dateTo) return false;
      return true;
    });
  }, [state.transactions, filterType, filterStatus, dateFrom, dateTo]);

  // Cálculos consolidados (respeitando o período filtrado)
  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let pendingIncome = 0;
    let pendingExpense = 0;

    filteredTx.forEach((t) => {
      if (t.type === 'receita') {
        if (t.status === 'pago') income += t.amount;
        else pendingIncome += t.amount;
      } else {
        if (t.status === 'pago') expense += t.amount;
        else pendingExpense += t.amount;
      }
    });

    return {
      income,
      expense,
      balance: income - expense,
      pendingIncome,
      pendingExpense,
    };
  }, [filteredTx]);

  // Cálculo de Comissões por Dentista
  const commissions = useMemo(() => {
    return state.professionals.map((prof) => {
      let gross = 0;
      state.plans
        .filter((p) => p.professionalId === prof.id)
        .forEach((plan) => {
          plan.items
            .filter((i) => i.status === 'realizado')
            .forEach((it) => {
              gross += it.price * (1 - (plan.discount || 0) / 100);
            });
        });

      const netCommission = gross * prof.commission;
      return {
        ...prof,
        gross,
        netCommission,
      };
    });
  }, [state.professionals, state.plans]);

  const handleCreateTx = (e) => {
    e.preventDefault();
    if (!txDesc.trim() || !txAmount) {
      toast('Preencha a descrição e o valor.');
      return;
    }

    const amountNum = parseFloat(txAmount) || 0;
    const feePct = showTerminalAndFee ? parseFloat(String(txFeePercent).replace(',', '.')) || 0 : 0;
    const feeAmt = feePct > 0 ? Math.round(amountNum * (feePct / 100) * 100) / 100 : 0;

    const tx = {
      id: uid('tx'),
      type: txType,
      description: txDesc.trim(),
      category: txCategory,
      bankAccount: txAccount,
      amount: amountNum,
      date: txDate,
      dueDate: txDate,
      status: 'pago',
      method: txMethod,
      cardName: showCardDetails ? txCardName.trim() : '',
      terminal: showTerminalAndFee ? txTerminal : '',
      feePercent: feePct,
      feeAmount: feeAmt,
    };

    dispatch({ type: 'ADD_TX', tx });
    setNewTxModal(false);
    setTxDesc('');
    setTxAmount('');
    setTxCardName('');
    setTxFeePercent('');
    toast('Lançamento financeiro registrado com sucesso!');
  };

  const handlePay = (txId) => {
    dispatch({ type: 'PAY_TX', id: txId });
    toast('Baixa efetuada com sucesso!');
  };

  const handleExportXlsx = async () => {
    if (filteredTx.length === 0) {
      toast('Nenhum lançamento encontrado no período selecionado para exportar.');
      return;
    }
    setExporting(true);
    try {
      await downloadFinancialXlsx(filteredTx, {
        clinicName: state.clinicName,
        dateFrom,
        dateTo,
      });
      toast(`Excel (.xlsx) exportado com ${filteredTx.length} lançamentos!`);
      setExportModalOpen(false);
    } catch {
      toast('Erro ao gerar o arquivo Excel (.xlsx).');
    } finally {
      setExporting(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredTx.length === 0) {
      toast('Nenhum lançamento encontrado no período selecionado para exportar.');
      return;
    }
    downloadFinancialCsv(filteredTx, {
      clinicName: state.clinicName,
      dateFrom,
      dateTo,
    });
    toast(`CSV exportado com ${filteredTx.length} lançamentos!`);
    setExportModalOpen(false);
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Gestão Financeira & Comissões</h1>
          <p>
            Controle de fluxo de caixa, conciliação de parcelas, taxas de maquininha e exportação em Excel (.xlsx).
          </p>
        </div>

        <div className="actions row wrap" style={{ gap: 8 }}>
          <button
            className="btn"
            onClick={() => setExportModalOpen(true)}
            id="btn-open-export-financial"
          >
            <Download size={15} /> Exportar Lançamentos (.xlsx / .csv)
          </button>
          <button className="btn btn-primary" onClick={() => setNewTxModal(true)} id="btn-new-tx">
            <Plus size={16} /> Novo Lançamento
          </button>
        </div>
      </div>

      {/* Cards de Resumo Financeiro */}
      <div className="grid g-4 mb">
        <div className="card kpi" style={{ '--glow': '#2ee6c5' }}>
          <span className="small faint" style={{ fontWeight: 700, textTransform: 'uppercase' }}>
            Receitas Pagas
          </span>
          <div className="kpi-value" style={{ color: 'var(--brand)' }}>
            {BRL(totals.income)}
          </div>
          <span className="small faint mt display-block">
            A receber previsto: {BRL(totals.pendingIncome)}
          </span>
        </div>

        <div className="card kpi" style={{ '--glow': '#fb7185' }}>
          <span className="small faint" style={{ fontWeight: 700, textTransform: 'uppercase' }}>
            Despesas Pagas
          </span>
          <div className="kpi-value" style={{ color: 'var(--danger)' }}>
            {BRL(totals.expense)}
          </div>
          <span className="small faint mt display-block">
            Contas a pagar: {BRL(totals.pendingExpense)}
          </span>
        </div>

        <div className="card kpi" style={{ '--glow': '#34d399' }}>
          <span className="small faint" style={{ fontWeight: 700, textTransform: 'uppercase' }}>
            Saldo Operacional Líquido
          </span>
          <div className="kpi-value">{BRL(totals.balance)}</div>
          <span className="badge b-ok small mt">
            {dateFrom || dateTo ? 'Período filtrado' : 'Fluxo Geral'}
          </span>
        </div>

        <div className="card kpi" style={{ '--glow': '#7c5cff' }}>
          <span className="small faint" style={{ fontWeight: 700, textTransform: 'uppercase' }}>
            Comissões Previstas
          </span>
          <div className="kpi-value">
            {BRL(commissions.reduce((s, c) => s + c.netCommission, 0))}
          </div>
          <span className="small faint mt display-block">
            {state.professionals.length} cirurgiões-dentistas
          </span>
        </div>
      </div>

      {/* Abas: Lançamentos vs Comissões */}
      <div className="tabs mb">
        <button
          className={`tab ${activeTab === 'transactions' ? 'active' : ''}`}
          onClick={() => setActiveTab('transactions')}
        >
          <DollarSign size={16} /> Extrato de Lançamentos
        </button>
        <button
          className={`tab ${activeTab === 'commissions' ? 'active' : ''}`}
          onClick={() => setActiveTab('commissions')}
        >
          <UserCheck size={16} /> Fechamento de Comissões dos Dentistas
        </button>
      </div>

      {/* Aba 1: Lançamentos */}
      {activeTab === 'transactions' && (
        <div className="card">
          <div className="card-head" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div className="row wrap" style={{ gap: 8 }}>
              <div className="seg">
                <button className={filterType === 'all' ? 'on' : ''} onClick={() => setFilterType('all')}>
                  Todos
                </button>
                <button className={filterType === 'receita' ? 'on' : ''} onClick={() => setFilterType('receita')}>
                  Receitas
                </button>
                <button className={filterType === 'despesa' ? 'on' : ''} onClick={() => setFilterType('despesa')}>
                  Despesas
                </button>
              </div>

              <div className="seg">
                <button className={filterStatus === 'all' ? 'on' : ''} onClick={() => setFilterStatus('all')}>
                  Todos Status
                </button>
                <button className={filterStatus === 'pago' ? 'on' : ''} onClick={() => setFilterStatus('pago')}>
                  Quitados
                </button>
                <button className={filterStatus === 'pendente' ? 'on' : ''} onClick={() => setFilterStatus('pendente')}>
                  Pendentes
                </button>
              </div>

              {/* Filtro de período */}
              <div className="row" style={{ gap: 6 }}>
                <Calendar size={14} color="var(--text-3)" />
                <input
                  type="date"
                  className="input"
                  style={{ padding: '5px 8px', width: 138 }}
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  title="Data inicial"
                />
                <span className="small faint">até</span>
                <input
                  type="date"
                  className="input"
                  style={{ padding: '5px 8px', width: 138 }}
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  title="Data final"
                />
                {(dateFrom || dateTo) && (
                  <button
                    type="button"
                    className="btn btn-xs btn-ghost"
                    onClick={() => {
                      setDateFrom('');
                      setDateTo('');
                    }}
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>

            <div className="row" style={{ gap: 8 }}>
              <span className="small muted">
                <b>{filteredTx.length}</b> lançamentos
              </span>
              <button
                type="button"
                className="btn btn-xs btn-primary"
                onClick={handleExportXlsx}
                disabled={exporting}
                title="Exportar exatamente o período filtrado em Excel (.xlsx)"
              >
                <FileSpreadsheet size={13} /> Excel (.xlsx)
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Descrição</th>
                  <th>Categoria</th>
                  <th>Conta / Banco</th>
                  <th>Método</th>
                  <th>Maquininha / Taxa</th>
                  <th>Data</th>
                  <th>Valor</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Ação</th>
                </tr>
              </thead>
              <tbody>
                {filteredTx.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="empty">
                      Nenhum lançamento encontrado neste período/filtro.
                    </td>
                  </tr>
                ) : (
                  filteredTx.slice(0, 60).map((tx) => {
                    const isRecCard = tx.type === 'receita' && isCardMethod(tx.method);
                    return (
                      <tr key={tx.id}>
                        <td>
                          <span
                            className={`badge small ${tx.type === 'receita' ? 'b-ok' : 'b-danger'}`}
                          >
                            {tx.type === 'receita' ? '+ Receita' : '- Despesa'}
                          </span>
                        </td>
                        <td>
                          <b>{tx.description}</b>
                        </td>
                        <td className="small faint">{tx.category}</td>
                        <td className="small">{tx.bankAccount || tx.account || 'Conta Principal'}</td>
                        <td className="small">
                          <b>{formatPaymentMethod(tx)}</b>
                        </td>
                        <td className="small faint">
                          {isRecCard && (tx.terminal || tx.feePercent > 0) ? (
                            <>
                              {tx.terminal || 'Cartão'}
                              {tx.feePercent > 0 ? ` · ${tx.feePercent}% (${BRL(tx.feeAmount || 0)})` : ''}
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="small mono">{fmtDate(tx.date || tx.dueDate)}</td>
                        <td>
                          <b
                            style={{
                              color: tx.type === 'receita' ? 'var(--brand)' : 'var(--danger)',
                            }}
                          >
                            {BRL(tx.amount)}
                          </b>
                        </td>
                        <td>
                          <span className={`badge small ${tx.status === 'pago' ? 'b-ok' : 'b-warn'}`}>
                            {tx.status === 'pago' ? 'Quitado' : 'Pendente'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {tx.status !== 'pago' ? (
                            <button className="btn btn-ok btn-xs" onClick={() => handlePay(tx.id)}>
                              Dar Baixa
                            </button>
                          ) : (
                            <span className="small faint">Confirmado</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Aba 2: Comissões */}
      {activeTab === 'commissions' && (
        <div className="card">
          <div className="card-head">
            <div>
              <h3>
                <UserCheck size={18} color="var(--brand)" />
                Comissões & Repasses Odontológicos
              </h3>
              <span className="sub">
                Calculado com base na execução dos procedimentos dos planos de tratamento de cada profissional
              </span>
            </div>
            <button
              className="btn btn-sm"
              onClick={() => toast('Relatório de repasse exportado em PDF para os profissionais.')}
            >
              Exportar Relatório
            </button>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Cirurgião-Dentista</th>
                  <th>Especialidade</th>
                  <th>CRO</th>
                  <th>% Contratual</th>
                  <th>Produção Clínica Realizada</th>
                  <th>Repasse Líquido</th>
                  <th style={{ textAlign: 'right' }}>Ação</th>
                </tr>
              </thead>
              <tbody>
                {commissions.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="row">
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            background: c.color,
                          }}
                        />
                        <b>{c.name}</b>
                      </div>
                    </td>
                    <td className="small">{c.specialty}</td>
                    <td className="small mono">{c.cro}</td>
                    <td>
                      <b>{(c.commission * 100).toFixed(0)}%</b>
                    </td>
                    <td>
                      <b>{BRL(c.gross)}</b>
                    </td>
                    <td>
                      <b style={{ color: 'var(--brand)', fontSize: 15 }}>
                        {BRL(c.netCommission)}
                      </b>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="btn btn-primary btn-xs"
                        onClick={() =>
                          toast(`Comprovante de pagamento de repasse gerado para ${c.name}.`)
                        }
                      >
                        Pagar Repasse
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de Exportação de Lançamentos (.xlsx / .csv) */}
      {exportModalOpen && (
        <div className="modal-backdrop" onClick={() => setExportModalOpen(false)}>
          <div className="modal" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FileSpreadsheet size={18} color="var(--brand)" />
                  Exportar Extrato de Lançamentos
                </h3>
                <span className="small faint">
                  Exporta exatamente os lançamentos do período filtrado com Conta/Banco, Método (Cartão), Maquininha e Taxa.
                </span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => setExportModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="modal-body col" style={{ gap: 14 }}>
              <div className="row wrap" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => {
                    setDateFrom(firstDayOfMonthISO());
                    setDateTo(todayISO());
                  }}
                >
                  Este mês
                </button>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => {
                    setDateFrom(daysAgoISO(30));
                    setDateTo(todayISO());
                  }}
                >
                  Últimos 30 dias
                </button>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => {
                    setDateFrom('');
                    setDateTo('');
                  }}
                >
                  Todo o período
                </button>
              </div>

              <div className="grid g-2">
                <div className="field">
                  <label>Data Inicial</label>
                  <input
                    type="date"
                    className="input"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Data Final</label>
                  <input
                    type="date"
                    className="input"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                  />
                </div>
              </div>

              <div
                className="card"
                style={{ padding: 12, background: 'var(--surface-2)', fontSize: 12.5 }}
              >
                <div>
                  <b>{filteredTx.length}</b> lançamento(s) encontrado(s) no período selecionado.
                </div>
                <div className="small faint" style={{ marginTop: 4 }}>
                  Colunas incluídas: <b>Data</b>, <b>Tipo</b>, <b>Descrição</b>, <b>Categoria</b>,{' '}
                  <b>Conta / Banco</b>, <b>Método (Pagamento / Recebimento + Cartão)</b>,{' '}
                  <b>Maquininha</b>, <b>Taxa (%)</b>, <b>Taxa (R$)</b>, <b>Valor Bruto</b>,{' '}
                  <b>Valor Líquido</b> e <b>Status</b>.
                </div>
              </div>
            </div>

            <div className="modal-foot" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setExportModalOpen(false)}>
                Cancelar
              </button>
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn" onClick={handleExportCsv}>
                  <Download size={14} /> CSV (.csv)
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleExportXlsx}
                  disabled={exporting}
                  id="btn-confirm-export-xlsx"
                >
                  <FileSpreadsheet size={15} /> {exporting ? 'Gerando...' : 'Exportar Excel (.xlsx)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Nova Transação */}
      {newTxModal && (
        <div className="modal-backdrop" onClick={() => setNewTxModal(false)}>
          <div className="modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <form onSubmit={handleCreateTx}>
              <div className="modal-head">
                <h3>Novo Lançamento Financeiro</h3>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => setNewTxModal(false)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="modal-body col" style={{ gap: 12 }}>
                <div className="field">
                  <label>Tipo de Movimentação:</label>
                  <div className="seg" style={{ width: '100%' }}>
                    <button
                      type="button"
                      style={{ flex: 1 }}
                      className={txType === 'receita' ? 'on' : ''}
                      onClick={() => setTxType('receita')}
                    >
                      + Receita (Entrada)
                    </button>
                    <button
                      type="button"
                      style={{ flex: 1 }}
                      className={txType === 'despesa' ? 'on' : ''}
                      onClick={() => setTxType('despesa')}
                    >
                      - Despesa (Saída)
                    </button>
                  </div>
                </div>

                <div className="field">
                  <label>Descrição do Lançamento:</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Ex: Pagamento de Prótese - Lab Arte Oral"
                    value={txDesc}
                    onChange={(e) => setTxDesc(e.target.value)}
                    required
                  />
                </div>

                <div className="grid g-2">
                  <div className="field">
                    <label>Valor (R$):</label>
                    <input
                      type="number"
                      step="0.01"
                      className="input"
                      placeholder="0,00"
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Data:</label>
                    <input
                      type="date"
                      className="input"
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid g-2">
                  <div className="field">
                    <label>Conta / Banco:</label>
                    <select
                      className="select"
                      value={txAccount}
                      onChange={(e) => setTxAccount(e.target.value)}
                    >
                      {BANK_ACCOUNTS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label>Método (Pagamento / Recebimento):</label>
                    <select
                      className="select"
                      value={txMethod}
                      onChange={(e) => setTxMethod(e.target.value)}
                    >
                      <option value="Pix">Pix</option>
                      <option value="Cartão de crédito">Cartão de Crédito</option>
                      <option value="Cartão de débito">Cartão de Débito</option>
                      <option value="Boleto">Boleto Bancário</option>
                      <option value="Dinheiro">Dinheiro</option>
                      <option value="Transferência">Transferência (TED/DOC)</option>
                    </select>
                  </div>
                </div>

                {/* Qual cartão (exibido apenas quando método é Cartão de Crédito ou Débito) */}
                {showCardDetails && (
                  <div className="field">
                    <label>Qual Cartão (Bandeira / Nome):</label>
                    <input
                      type="text"
                      className="input"
                      placeholder={
                        txType === 'receita'
                          ? 'Ex.: Visa Crédito 3x, Mastercard Débito...'
                          : 'Ex.: Nubank PJ, Itaú Corp Final 4821...'
                      }
                      value={txCardName}
                      onChange={(e) => setTxCardName(e.target.value)}
                    />
                  </div>
                )}

                {/* Maquininha e Taxa (exibidos SOMENTE para Recebimento em Cartão) */}
                {showTerminalAndFee && (
                  <div className="grid g-2">
                    <div className="field">
                      <label>Maquininha de Recebimento:</label>
                      <select
                        className="select"
                        value={txTerminal}
                        onChange={(e) => setTxTerminal(e.target.value)}
                      >
                        {CARD_TERMINALS.map((term) => (
                          <option key={term} value={term}>
                            {term}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>Taxa da Maquininha (%):</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="30"
                        className="input"
                        placeholder="Ex.: 2.99"
                        value={txFeePercent}
                        onChange={(e) => setTxFeePercent(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="field">
                  <label>Categoria:</label>
                  <select
                    className="select"
                    value={txCategory}
                    onChange={(e) => setTxCategory(e.target.value)}
                  >
                    <option value="Procedimentos">Procedimentos Odontológicos</option>
                    <option value="Materiais">Materiais e Insumos</option>
                    <option value="Laboratório">Laboratório de Prótese</option>
                    <option value="Infraestrutura">Infraestrutura e Aluguel</option>
                    <option value="Pessoal">Pessoal / Folha</option>
                    <option value="Tecnologia">Software & Licenças</option>
                  </select>
                </div>
              </div>

              <div className="modal-foot">
                <button type="button" className="btn" onClick={() => setNewTxModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirmar Lançamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
