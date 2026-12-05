import React, { useCallback, useEffect, useState } from 'react';
import {
  X,
  RefreshCw,
  CheckCircle2,
  Layers,
  Sparkles,
  Lock,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useAuth } from '../store/AuthContext';
import { BRL } from '../lib/utils';
import { fetchEvaOsPricingContexts } from '../services/evaOsPricing';

export default function EvaOsPricingModal({ onClose }) {
  const { state, dispatch, toast } = useApp();
  const { currentUser, loginEva } = useAuth();
  const cfg = state.pricingConfig || {};

  const [loading, setLoading] = useState(false);
  const [contexts, setContexts] = useState(() => cfg.evaContexts || []);
  const [selectedId, setSelectedId] = useState(() => cfg.activeContextId || '');
  const [mergeWithDefault, setMergeWithDefault] = useState(cfg.mergeWithDefault !== false);
  const [requiresEvaLogin, setRequiresEvaLogin] = useState(false);
  const [isDemoContexts, setIsDemoContexts] = useState(Boolean(currentUser?.isDemo));
  const [discoveredTables, setDiscoveredTables] = useState([]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [customContextTable, setCustomContextTable] = useState(cfg.customContextTable || '');
  const [customItemTable, setCustomItemTable] = useState(cfg.customItemTable || '');

  // Re-autenticação rápida no Eva OS caso o usuário esteja sem token ativo do Eva OS
  const [evaEmail, setEvaEmail] = useState(currentUser?.email || '');
  const [evaPassword, setEvaPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const syncFromEvaOs = useCallback(
    async (userOverride = null) => {
      const targetUser = userOverride || currentUser;
      setLoading(true);
      try {
        const res = await fetchEvaOsPricingContexts(targetUser, {
          contextTable: customContextTable,
          itemTable: customItemTable,
        });
        setContexts(res.contexts || []);
        setRequiresEvaLogin(Boolean(res.requiresEvaLogin));
        setIsDemoContexts(Boolean(res.isDemo));
        setDiscoveredTables(res.discoveredTables || []);
        if (res.contexts?.length > 0) {
          setSelectedId((prev) =>
            prev && res.contexts.some((c) => c.id === prev) ? prev : res.contexts[0].id
          );
        }
      } catch {
        toast('Não foi possível consultar os contextos de precificação no Eva OS.');
      } finally {
        setLoading(false);
      }
    },
    [currentUser, customContextTable, customItemTable, toast]
  );

  useEffect(() => {
    syncFromEvaOs();
  }, [syncFromEvaOs]);

  const handleEvaLogin = async (e) => {
    e.preventDefault();
    if (!evaEmail.trim() || !evaPassword.trim()) return;
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await loginEva(evaEmail.trim(), evaPassword);
      if (!res?.success) {
        setAuthError(res?.error || 'Credenciais inválidas no Eva OS.');
        return;
      }
      toast('Conta Eva OS conectada! Buscando seus contextos de precificação...');
      setEvaPassword('');
      await syncFromEvaOs(res.user);
    } finally {
      setAuthLoading(false);
    }
  };

  const selectedContext = contexts.find((c) => c.id === selectedId) || null;

  const handleApply = () => {
    if (!selectedContext) {
      toast('Selecione um contexto de precificação primeiro.');
      return;
    }
    dispatch({
      type: 'PRICING_SET_CONFIG',
      patch: {
        activeContextId: selectedContext.id,
        activeContextName: selectedContext.name,
        mergeWithDefault,
        evaContexts: contexts,
        lastSyncedAt: new Date().toISOString(),
        customContextTable: customContextTable.trim(),
        customItemTable: customItemTable.trim(),
      },
    });
    toast(
      `Precificação "${selectedContext.name}" aplicada! Odontograma e Orçamentos atualizados.`
    );
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal wide"
        style={{ maxWidth: 820, maxHeight: '92vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="var(--brand)" />
              Puxar Precificação do Eva OS
            </h3>
            <span className="small faint">
              Escolha de qual contexto de precificação do Eva OS ({currentUser?.email || 'usuário logado'}) deseja sincronizar os valores para o Odontograma e Orçamentos.
            </span>
          </div>
          <button type="button" className="btn btn-ghost btn-xs" onClick={onClose} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body col" style={{ gap: 14 }}>
          {/* Barra de status + botão sincronizar agora */}
          <div className="row between wrap" style={{ gap: 10 }}>
            <div className="small">
              <b>Usuário conectado:</b> {currentUser?.name || 'Usuário'} ({currentUser?.email || 'Demo'})
              {isDemoContexts && (
                <span className="badge b-warn small" style={{ marginLeft: 8 }}>
                  Contextos de Demonstração
                </span>
              )}
            </div>
            <button
              type="button"
              className="btn btn-xs"
              disabled={loading}
              onClick={() => syncFromEvaOs()}
            >
              <RefreshCw size={13} className={loading ? 'spin' : ''} />{' '}
              {loading ? 'Buscando no Eva OS...' : 'Atualizar do Eva OS'}
            </button>
          </div>

          {/* Caso precise autenticar no Eva OS para obter JWT de leitura */}
          {requiresEvaLogin && (
            <form
              className="card col"
              style={{
                gap: 10,
                padding: 14,
                borderColor: 'rgba(245, 158, 11, 0.45)',
                background: 'rgba(245, 158, 11, 0.08)',
              }}
              onSubmit={handleEvaLogin}
            >
              <div className="row" style={{ gap: 8 }}>
                <Lock size={16} color="#f59e0b" />
                <b style={{ fontSize: 13 }}>
                  Autentique sua conta Eva OS para puxar os contextos reais de precificação
                </b>
              </div>
              <div className="grid g-2">
                <input
                  type="email"
                  className="input"
                  placeholder="E-mail do Eva OS"
                  value={evaEmail}
                  onChange={(e) => setEvaEmail(e.target.value)}
                  required
                />
                <input
                  type="password"
                  className="input"
                  placeholder="Senha do Eva OS"
                  value={evaPassword}
                  onChange={(e) => setEvaPassword(e.target.value)}
                  required
                />
              </div>
              {authError && <div className="small" style={{ color: 'var(--danger)' }}>{authError}</div>}
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-xs" disabled={authLoading}>
                  {authLoading ? 'Conectando...' : 'Conectar Eva OS e Buscar Contextos'}
                </button>
              </div>
            </form>
          )}

          {/* Lista de Contextos de Precificação Encontrados */}
          {loading ? (
            <div className="empty" style={{ padding: 32 }}>
              Consultando contextos de precificação do usuário no Eva OS...
            </div>
          ) : contexts.length === 0 ? (
            <div
              className="card col"
              style={{
                padding: 18,
                gap: 8,
                borderColor: 'rgba(59, 130, 246, 0.35)',
                background: 'rgba(59, 130, 246, 0.06)',
              }}
            >
              <div className="row" style={{ gap: 8 }}>
                <AlertCircle size={17} color="#3b82f6" />
                <b>Nenhum contexto de precificação encontrado automaticamente para este usuário no Eva OS.</b>
              </div>
              <p className="small faint">
                Verifique se já existem contextos/procedimentos precificados na sua conta do Eva OS ou informe abaixo o nome exato da tabela em <b>Opções avançadas</b>.
              </p>
            </div>
          ) : (
            <div className="col" style={{ gap: 10 }}>
              <div className="small" style={{ fontWeight: 700, color: 'var(--text-2)' }}>
                Qual contexto de precificação do Eva OS você deseja puxar? ({contexts.length} encontrado{contexts.length > 1 ? 's' : ''})
              </div>
              <div className="grid g-2">
                {contexts.map((ctx) => {
                  const active = selectedId === ctx.id;
                  const avg =
                    ctx.items.length > 0
                      ? ctx.items.reduce((s, i) => s + (Number(i.price) || 0), 0) / ctx.items.length
                      : 0;
                  return (
                    <button
                      key={ctx.id}
                      type="button"
                      onClick={() => setSelectedId(ctx.id)}
                      className="card"
                      style={{
                        textAlign: 'left',
                        cursor: 'pointer',
                        padding: 14,
                        borderWidth: active ? 2 : 1,
                        borderColor: active ? '#14b8a6' : 'var(--border)',
                        background: active ? 'rgba(20, 184, 166, 0.08)' : 'var(--surface)',
                      }}
                    >
                      <div className="row between" style={{ marginBottom: 4 }}>
                        <b style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Layers size={15} color={active ? '#14b8a6' : 'var(--text-3)'} />
                          {ctx.name}
                        </b>
                        {active && <CheckCircle2 size={16} color="#14b8a6" />}
                      </div>
                      {ctx.description && (
                        <div className="small faint" style={{ marginBottom: 6 }}>
                          {ctx.description}
                        </div>
                      )}
                      <div className="row between small" style={{ color: 'var(--text-2)' }}>
                        <span><b>{ctx.items.length}</b> tratamentos</span>
                        {avg > 0 && <span>Ticket médio: <b>{BRL(avg)}</b></span>}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Prévia dos tratamentos do contexto selecionado */}
              {selectedContext && selectedContext.items.length > 0 && (
                <div className="card" style={{ padding: 12, background: 'var(--surface-2)' }}>
                  <div className="row between" style={{ marginBottom: 8 }}>
                    <b style={{ fontSize: 12.5 }}>
                      Prévia dos valores — {selectedContext.name}
                    </b>
                    <span className="small faint">
                      Mostrando {Math.min(6, selectedContext.items.length)} de {selectedContext.items.length}
                    </span>
                  </div>
                  <div className="grid g-2" style={{ gap: 6 }}>
                    {selectedContext.items.slice(0, 6).map((it) => (
                      <div
                        key={it.id}
                        className="row between small"
                        style={{
                          padding: '5px 8px',
                          borderRadius: 8,
                          background: 'var(--surface-solid)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {it.name}
                        </span>
                        <b style={{ color: '#0d9488', flexShrink: 0, marginLeft: 8 }}>
                          {BRL(it.price)}
                        </b>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <label className="crm-switch" style={{ marginTop: 4 }}>
                <input
                  type="checkbox"
                  checked={mergeWithDefault}
                  onChange={(e) => setMergeWithDefault(e.target.checked)}
                />
                <span>
                  Manter tratamentos padrão extras que não existirem neste contexto do Eva OS
                </span>
              </label>
            </div>
          )}

          {/* Opções avançadas (mapeamento manual de tabela, se necessário) */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
            <button
              type="button"
              className="btn btn-xs btn-ghost"
              onClick={() => setShowAdvanced((v) => !v)}
            >
              {showAdvanced ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              Opções avançadas de tabelas do Eva OS
            </button>

            {showAdvanced && (
              <div className="grid g-2" style={{ marginTop: 10 }}>
                <div className="field">
                  <label>Tabela de Contextos no Eva OS (opcional)</label>
                  <input
                    className="input"
                    placeholder="Ex.: pricing_contexts"
                    value={customContextTable}
                    onChange={(e) => setCustomContextTable(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Tabela de Procedimentos/Preços no Eva OS (opcional)</label>
                  <input
                    className="input"
                    placeholder="Ex.: pricing_procedures"
                    value={customItemTable}
                    onChange={(e) => setCustomItemTable(e.target.value)}
                  />
                </div>
                {discoveredTables.length > 0 && (
                  <div className="small faint" style={{ gridColumn: '1 / -1' }}>
                    Tabelas detectadas no Eva OS: {discoveredTables.slice(0, 15).join(', ')}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="modal-foot" style={{ justifyContent: 'space-between', gap: 8 }}>
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!selectedContext}
            onClick={handleApply}
            id="btn-apply-eva-pricing-context"
          >
            <CheckCircle2 size={15} /> Aplicar Contexto Selecionado
          </button>
        </div>
      </div>
    </div>
  );
}
