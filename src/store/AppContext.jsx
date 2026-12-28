import { createContext, useContext, useEffect, useMemo, useReducer, useState, useCallback, useRef } from 'react';
import { createSeed } from '../lib/seed';
import { addDays, todayISO, uid } from '../lib/utils';
import { procById, CONDITIONS, PROCEDURES } from '../lib/dental';
import { useAuth } from './AuthContext';
import { createClinicRepository } from '../lib/clinicSync';
import { ClinicSyncController } from '../lib/clinicSyncState';
import { fetchEvaOsPricingContexts } from '../services/evaOsPricing';
import { ensureAgendaState, normalizeAppointment } from '../lib/agenda/model';
import { agendaReducer } from '../lib/agenda/reducer';
import { crmReducer } from '../lib/crm/reducer';
import { ensureCrmState } from '../lib/crm/model';
import { playIncomingSound, showDesktopNotification } from '../lib/crm/notify';
import {
  fetchRecentWhatsAppMessages,
  subscribeWhatsAppRealtime,
} from '../services/whatsapp';

// Constrói o catálogo ativo de tratamentos/procedimentos combinando:
// 1) Contexto ativo de precificação puxado do Eva OS (se selecionado)
// 2) Procedimentos personalizados cadastrados na clínica
// 3) Tabela padrão (quando mergeWithDefault !== false ou nenhum contexto Eva OS ativo)
export function getCatalogProcedures(state) {
  const cfg = state?.pricingConfig || {};
  const custom = Array.isArray(cfg.customProcedures) ? cfg.customProcedures : [];
  const overrides = cfg.priceOverrides || {};
  const activeCtx = (cfg.evaContexts || []).find((c) => c.id === cfg.activeContextId);

  let base = [];
  if (activeCtx && Array.isArray(activeCtx.items) && activeCtx.items.length > 0) {
    base = [...activeCtx.items];
    if (cfg.mergeWithDefault !== false) {
      const existingNames = new Set(base.map((p) => p.name.toLowerCase()));
      PROCEDURES.forEach((p) => {
        if (!existingNames.has(p.name.toLowerCase())) base.push(p);
      });
    }
  } else {
    base = [...PROCEDURES];
  }

  return [...custom, ...base].map((p) =>
    overrides[p.id] !== undefined ? { ...p, price: Number(overrides[p.id]) || 0 } : p
  );
}

// Garante as estruturas da Agenda (v3), CRM e Precificação Eva OS em qualquer estado carregado.
function ensureState(s) {
  const next = ensureCrmState(ensureAgendaState(s));
  if (!next) return next;
  if (!next.pricingConfig) {
    return {
      ...next,
      pricingConfig: {
        activeContextId: null,
        activeContextName: '',
        mergeWithDefault: true,
        lastSyncedAt: null,
        evaContexts: [],
        customProcedures: [],
        priceOverrides: {},
        customContextTable: '',
        customItemTable: '',
      },
    };
  }
  return next;
}

const AppCtx = globalThis.__EVA_APP_CTX__ || (globalThis.__EVA_APP_CTX__ = createContext(null));

export function createCleanState(user) {
  const userName = user?.name || 'Dr(a). Cirurgião-Dentista';
  const shortName = userName.split(' ')[0] || 'Dentista';
  const userCro = user?.cro || 'CRO-SP 00.000';
  const clinicTitle = user?.clinicName || 'Minha Clínica Odontológica';

  return ensureState({
    clinicName: clinicTitle,
    patients: [],
    appointments: [],
    odontogram: {},
    plans: [],
    transactions: [],
    inventory: [
      { id: 'i_anest', name: 'Anestésico Lidocaína 2% (tubete)', category: 'Anestésicos', qty: 0, min: 20, unit: 'tubete', cost: 3.5, supplier: 'Dental Cremer' },
      { id: 'i_resina', name: 'Resina Composta A2 (seringa)', category: 'Dentística', qty: 0, min: 5, unit: 'seringa', cost: 70, supplier: 'Dental Speed' },
      { id: 'i_luva', name: 'Luva de Procedimento (caixa)', category: 'Descartáveis', qty: 0, min: 10, unit: 'caixa', cost: 35, supplier: 'Dental Cremer' },
      { id: 'i_masc', name: 'Máscara Cirúrgica Tripla (caixa)', category: 'Descartáveis', qty: 0, min: 5, unit: 'caixa', cost: 18, supplier: 'Dental Cremer' },
    ],
    professionals: [
      {
        id: 'pr_main',
        name: userName,
        short: shortName,
        specialty: 'Responsável Técnico / Cirurgião-Dentista',
        cro: userCro,
        color: '#2ee6c5',
        commission: 0.5,
      },
    ],
    evolutions: [],
    documents: [],
    surgicalGuides: [],
    leads: [],
  });
}

export function isDemoSeedData(data) {
  if (!data) return false;
  const hasSeedPatients = Array.isArray(data.patients) && data.patients.some((p) => p.id === 'p1' || p.name === 'Ana Beatriz Carvalho');
  const hasSeedProfs = Array.isArray(data.professionals) && data.professionals.some((pr) => pr.id === 'pr1' || pr.name === 'Dra. Eva Martins');
  return Boolean(hasSeedPatients || hasSeedProfs);
}

function loadUserData(user) {
  const isDemo = !user || user.isDemo || user.id === 'usr_admin';
  if (isDemo) {
    try {
      const raw = localStorage.getItem('eva-clinic-demo-v2');
      if (raw) return ensureState(JSON.parse(raw));
    } catch {
      /* ignore */
    }
    return ensureState(createSeed());
  }

  // Usuário real com conta própria (ou membro convidado compartilhando o workspace do dono da clínica)
  const workspaceId = user.clinicOwnerId || user.id;
  const userKey = `eva-clinic-user-${workspaceId}`;
  try {
    const raw = localStorage.getItem(userKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Se houver dados de demonstração contaminando a conta real, purga e restaura a clínica limpa original
      if (isDemoSeedData(parsed)) {
        const clean = createCleanState(user);
        try {
          localStorage.setItem(userKey, JSON.stringify(clean));
        } catch {
          /* ignore */
        }
        return clean;
      }
      return ensureState(parsed);
    }
  } catch {
    /* ignore */
  }
  return createCleanState(user);
}

const planTotal = (p) => p.items.reduce((s, i) => s + i.price, 0) * (1 - (p.discount || 0) / 100);

function reducer(state, a) {
  const agendaNext = agendaReducer(state, a);
  if (agendaNext !== undefined) return agendaNext;
  const crmNext = crmReducer(state, a);
  if (crmNext !== undefined) return crmNext;

  switch (a.type) {
    case 'SET_STATE':
      return ensureState(a.payload);

    case 'RESET_TO_CLEAN':
      return createCleanState(a.user);

    case 'LOAD_DEMO_SEED':
      // Demonstração é exclusivamente para quem NÃO tem conta (isDemo ou visitante)
      if (a.user && !a.user.isDemo && a.user.id !== 'usr_admin') {
        return state;
      }
      return ensureState(createSeed());

    case 'RESET':
      return !a.user || a.user.isDemo || a.user.id === 'usr_admin' ? ensureState(createSeed()) : createCleanState(a.user);

    case 'ADD_PATIENT':
      return { ...state, patients: [a.patient, ...state.patients] };
    case 'UPDATE_PATIENT':
      return { ...state, patients: state.patients.map((p) => (p.id === a.id ? { ...p, ...a.patch } : p)) };

    case 'ADD_APPT':
      return { ...state, appointments: [...state.appointments, normalizeAppointment(a.appt, state.chairs || [])] };
    case 'UPDATE_APPT':
      return { ...state, appointments: state.appointments.map((x) => (x.id === a.id ? normalizeAppointment({ ...x, ...a.patch }, state.chairs || []) : x)) };
    case 'DELETE_APPT':
      return { ...state, appointments: state.appointments.filter((x) => x.id !== a.id) };

    case 'ODONTO_ADD': {
      const pt = state.odontogram[a.patientId] || {};
      return {
        ...state,
        odontogram: { ...state.odontogram, [a.patientId]: { ...pt, [a.tooth]: [...(pt[a.tooth] || []), a.entry] } },
      };
    }
    case 'ODONTO_REMOVE': {
      const pt = state.odontogram[a.patientId] || {};
      return {
        ...state,
        odontogram: { ...state.odontogram, [a.patientId]: { ...pt, [a.tooth]: (pt[a.tooth] || []).filter((e) => e.id !== a.entryId) } },
      };
    }

    case 'ADD_TO_PLAN': {
      let plan = state.plans.find((p) => p.patientId === a.patientId && p.status === 'rascunho');
      const catalog = getCatalogProcedures(state);
      const proc = procById(a.procedureId, catalog) || a.procedure || { id: a.procedureId, name: 'Procedimento', price: 0 };
      const newItem = { id: uid('it'), procedureId: proc.id, name: proc.name, tooth: a.tooth ?? null, faces: a.faces || [], price: proc.price, status: 'pendente', doneAt: null };
      let plans;
      if (plan) {
        plans = state.plans.map((p) => (p.id === plan.id ? { ...p, items: [...p.items, newItem] } : p));
      } else {
        plan = {
          id: uid('tp'), patientId: a.patientId, professionalId: a.professionalId || 'pr1', title: 'Novo plano de tratamento', status: 'rascunho',
          createdAt: todayISO(), discount: 0, installments: 1, method: 'Pix', items: [newItem],
        };
        plans = [plan, ...state.plans];
      }
      // marca no odontograma como planejado
      let odontogram = state.odontogram;
      if (proc.condition && a.tooth) {
        const pt = odontogram[a.patientId] || {};
        const entry = { id: uid('od'), condition: proc.condition, faces: a.faces || [], status: 'planejado', date: todayISO(), itemId: newItem.id };
        odontogram = { ...odontogram, [a.patientId]: { ...pt, [a.tooth]: [...(pt[a.tooth] || []), entry] } };
      }
      return { ...state, plans, odontogram };
    }

    case 'PLAN_UPDATE':
      return { ...state, plans: state.plans.map((p) => (p.id === a.id ? { ...p, ...a.patch } : p)) };

    case 'PLAN_REMOVE_ITEM': {
      const plan = state.plans.find((p) => p.id === a.planId);
      const it = plan?.items?.find((i) => i.id === a.itemId);
      const plans = state.plans.map((p) => (p.id === a.planId ? { ...p, items: p.items.filter((i) => i.id !== a.itemId) } : p));
      let odontogram = state.odontogram;
      if (it?.tooth) {
        const pt = odontogram[plan.patientId] || {};
        odontogram = { ...odontogram, [plan.patientId]: { ...pt, [it.tooth]: (pt[it.tooth] || []).filter((e) => e.itemId !== it.id) } };
      }
      return { ...state, plans, odontogram };
    }

    case 'PLAN_APPROVE': {
      const plan = state.plans.find((p) => p.id === a.id);
      if (!plan) return state;
      const total = planTotal(plan);
      const installments = plan.installments || 1;
      const per = Math.round((total / installments) * 100) / 100;
      const today = todayISO();
      const txs = Array.from({ length: installments }, (_, k) => {
        const due = addDays(today, 30 * k);
        return {
          id: uid('tx'), type: 'receita', description: `${plan.title} — parcela ${k + 1}/${installments}`, category: 'Planos de tratamento',
          amount: per, date: due, dueDate: due, status: 'pendente', method: plan.method || 'Pix', patientId: plan.patientId, planId: plan.id,
        };
      });
      return {
        ...state,
        plans: state.plans.map((p) => (p.id === a.id ? { ...p, status: 'aprovado', approvedAt: today } : p)),
        transactions: [...txs, ...state.transactions],
      };
    }

    case 'ITEM_DONE': {
      const plan = state.plans.find((p) => p.id === a.planId);
      const it = plan?.items?.find((i) => i.id === a.itemId);
      if (!it) return state;
      const proc = procById(it.procedureId, getCatalogProcedures(state));
      const today = todayISO();
      const items = plan.items.map((i) => (i.id === it.id ? { ...i, status: 'realizado', doneAt: today } : i));
      const allDone = items.every((i) => i.status === 'realizado');
      const plans = state.plans.map((p) => (p.id === plan.id ? { ...p, items, status: allDone ? 'concluido' : 'andamento' } : p));

      let odontogram = state.odontogram;
      if (it.tooth && proc?.condition) {
        const pt = odontogram[plan.patientId] || {};
        let list = pt[it.tooth] || [];
        const match = list.find((e) => e.itemId === it.id) || list.find((e) => e.condition === proc.condition && e.status === 'planejado');
        if (proc.condition === 'extracao') {
          list = list.filter((e) => e !== match);
          list = [...list, { id: uid('od'), condition: 'ausente', faces: [], status: 'realizado', date: today }];
        } else if (match) {
          list = list.map((e) => (e === match ? { ...e, status: 'realizado', date: today } : e));
          if (proc.condition === 'restauracao') list = list.filter((e) => !(e.condition === 'carie' && e.faces.some((f) => it.faces.includes(f))));
        } else {
          list = [...list, { id: uid('od'), condition: proc.condition, faces: it.faces, status: 'realizado', date: today }];
        }
        odontogram = { ...odontogram, [plan.patientId]: { ...pt, [it.tooth]: list } };
      }

      const inventory = state.inventory.map((inv) => {
        const m = (proc?.materials || []).find((x) => x.item === inv.id);
        return m ? { ...inv, qty: Math.max(0, inv.qty - m.qty) } : inv;
      });

      const evo = {
        id: uid('ev'), patientId: plan.patientId, professionalId: plan.professionalId, date: today, auto: true,
        text: `${proc?.name || 'Procedimento'}${it.tooth ? ` no dente ${it.tooth}` : ''}${it.faces?.length ? ` (faces ${it.faces.join(', ')})` : ''} realizado(a). Registro gerado a partir do plano "${plan.title}".`,
      };
      return { ...state, plans, odontogram, inventory, evolutions: [evo, ...state.evolutions] };
    }

    case 'ADD_TX':
      return { ...state, transactions: [a.tx, ...state.transactions] };
    case 'PAY_TX':
      return { ...state, transactions: state.transactions.map((t) => (t.id === a.id ? { ...t, status: 'pago', date: todayISO() } : t)) };

    case 'INV_ADJUST':
      return { ...state, inventory: state.inventory.map((i) => (i.id === a.id ? { ...i, qty: Math.max(0, i.qty + a.delta) } : i)) };
    case 'INV_ADD':
      return { ...state, inventory: [a.item, ...state.inventory] };

    case 'ADD_EVOLUTION':
      return { ...state, evolutions: [a.evo, ...state.evolutions] };
    case 'ADD_DOCUMENT':
      return { ...state, documents: [a.doc, ...state.documents] };

    case 'ADD_LEAD':
      return { ...state, leads: [a.lead, ...(state.leads || [])] };
    case 'UPDATE_LEAD':
      return { ...state, leads: (state.leads || []).map((l) => (l.id === a.id ? { ...l, ...a.patch } : l)) };
    case 'DELETE_LEAD':
      return { ...state, leads: (state.leads || []).filter((l) => l.id !== a.id) };
    case 'MOVE_LEAD': {
      // a.leads: lista completa já reordenada
      return { ...state, leads: a.leads };
    }
    case 'CONVERT_LEAD': {
      const lead = (state.leads || []).find((l) => l.id === a.id);
      if (!lead || !a.patient) return state;
      return {
        ...state,
        patients: [a.patient, ...state.patients],
        leads: state.leads.map((l) => (l.id === a.id ? { ...l, stage: 'ganho', patientId: a.patient.id, stageChangedAt: todayISO() } : l)),
      };
    }

    case 'PRICING_SET_CONFIG':
      return {
        ...state,
        pricingConfig: {
          ...(state.pricingConfig || {}),
          ...a.patch,
        },
      };

    case 'SAVE_SURGICAL_GUIDE': {
      const list = state.surgicalGuides || [];
      const existing = list.find((g) => g.patientId === a.guide.patientId && g.toothNumber === a.guide.toothNumber);
      const today = todayISO();
      let updated;
      if (existing) {
        updated = list.map((g) => (g.id === existing.id ? { ...g, ...a.guide, updatedAt: today } : g));
      } else {
        updated = [{ id: uid('sg'), ...a.guide, createdAt: today, updatedAt: today }, ...list];
      }
      return { ...state, surgicalGuides: updated };
    }

    default:
      return state;
  }
}

export function AppProvider({ children }) {
  const { currentUser } = useAuth();
  const [state, dispatch] = useReducer(reducer, currentUser, loadUserData);
  const [toasts, setToasts] = useState([]);
  const [theme, setTheme] = useState(() => localStorage.getItem('eva-theme') || 'light');

  const controllerRef = useRef(null);
  const [loadedUserId, setLoadedUserId] = useState(null);
  const [syncStatus, setSyncStatus] = useState({ phase: 'local', message: '' });
  const retrySync = useCallback(() => controllerRef.current?.refresh(), []);

  useEffect(() => {
    if (!currentUser) {
      setLoadedUserId(null);
      setSyncStatus({ phase: 'local', message: '' });
      return;
    }
    const user = currentUser;
    const local = loadUserData(user);
    dispatch({ type: 'SET_STATE', payload: local });
    setLoadedUserId(user.id);
    if (user.isDemo || user.id === 'usr_admin') {
      setSyncStatus({ phase: 'demo', message: 'Demonstração: dados somente nesta máquina.' });
      return;
    }
    const workspaceId = user.clinicOwnerId || user.id;
    const cacheKey = `eva-clinic-user-${workspaceId}`;
    const checkpointKey = `eva-clinic-sync-${workspaceId}`;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(checkpointKey) || '{}'); } catch { /* recover cache */ }
    const untrackedCache = !localStorage.getItem(checkpointKey) && Boolean(localStorage.getItem(cacheKey));
    if (untrackedCache) {
      // Preserve the original machine's data before the first migration.
      try { localStorage.setItem(`${cacheKey}-before-cloud-sync`, JSON.stringify(local)); } catch { /* storage full */ }
    }
    const repo = createClinicRepository(user);
    const controller = new ClinicSyncController({
      ...repo,
      apply: (next) => {
        if (controller.stopped) return;
        const normalized = ensureState(next);
        dispatch({ type: 'SET_STATE', payload: normalized });
        try { localStorage.setItem(cacheKey, JSON.stringify(normalized)); } catch { /* storage full */ }
      },
      status: (phase, message = '') => {
        if (!controller.stopped) setSyncStatus({ phase, message });
      },
      checkpoint: (base, pending) => {
        try { localStorage.setItem(checkpointKey, JSON.stringify({ base, pending })); } catch { /* storage full */ }
      },
    });
    controllerRef.current = controller;
    controller.start(local, saved.base, saved.pending, repo.legacy, untrackedCache).then(() => {
      if (!controller.ready || controller.stopped || !user.accessToken) return;
      fetchEvaOsPricingContexts(user).then((result) => {
        if (controller.stopped || !result?.ok || !result.contexts?.length) return;
        const activeId = controller.local?.pricingConfig?.activeContextId;
        const selected = result.contexts.find((ctx) => ctx.id === activeId) ||
          (result.contexts.length === 1 ? result.contexts[0] : null);
        dispatch({ type: 'PRICING_SET_CONFIG', patch: { evaContexts: result.contexts,
          ...(selected ? { activeContextId: selected.id, activeContextName: selected.name } : {}) } });
      });
    });
    const refresh = () => { if (!document.hidden) controller.refresh(); };
    const interval = setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.stop();
      if (controllerRef.current === controller) controllerRef.current = null;
      clearInterval(interval);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [currentUser?.id, currentUser?.clinicOwnerId]);

  // Never save a previous user's state or overwrite cloud data before hydration.
  useEffect(() => {
    if (!currentUser || loadedUserId !== currentUser.id) return;
    const isDemo = currentUser.isDemo || currentUser.id === 'usr_admin';
    const workspaceId = currentUser.clinicOwnerId || currentUser.id;
    const key = isDemo ? 'eva-clinic-demo-v2' : `eva-clinic-user-${workspaceId}`;
    try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* storage full */ }
    if (!isDemo) controllerRef.current?.setLocal(state);
  }, [state, loadedUserId, currentUser?.id, currentUser?.clinicOwnerId]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('eva-theme', theme);
  }, [theme]);

  const toast = useCallback((msg) => {
    const id = uid('t');
    setToasts((t) => [...t, { id, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const crmSettingsRef = useRef(state.crmSettings);
  useEffect(() => {
    crmSettingsRef.current = state.crmSettings;
  }, [state.crmSettings]);

  // Recebimento em tempo real + sincronização inicial/fallback de mensagens do WhatsApp Oficial (Meta Cloud API)
  useEffect(() => {
    if (!currentUser || currentUser.isDemo || currentUser.id === 'usr_admin') return;
    const workspaceId = currentUser.clinicOwnerId || currentUser.id;
    if (!workspaceId) return;

    let cancelled = false;
    const syncRecent = async () => {
      const rows = await fetchRecentWhatsAppMessages(workspaceId, 120);
      if (cancelled || !rows.length) return;
      rows.forEach((row) => {
        if (row.direction === 'in') {
          dispatch({
            type: 'CRM_RECEIVE_MESSAGE',
            messageId: row.wa_message_id || row.id,
            waMessageId: row.wa_message_id || null,
            phone: row.contact_phone || '',
            name: row.contact_name || row.contact_phone || 'Novo contato',
            text: row.body || '',
            at: row.created_at || new Date().toISOString(),
          });
        } else if (row.status) {
          dispatch({
            type: 'CRM_MESSAGE_STATUS',
            messageId: row.wa_message_id || row.id,
            waMessageId: row.wa_message_id || null,
            status: row.status,
          });
        }
      });
    };

    syncRecent();
    const poll = setInterval(() => {
      if (!document.hidden) syncRecent();
    }, 20000);

    const unsub = subscribeWhatsAppRealtime(workspaceId, {
      onIncoming: (incoming) => {
        dispatch({ type: 'CRM_RECEIVE_MESSAGE', ...incoming });
        const settings = crmSettingsRef.current;
        if (settings?.soundEnabled !== false) {
          playIncomingSound();
        }
        toast(`💬 WhatsApp de ${incoming.name}: "${String(incoming.text || '').slice(0, 52)}"`);
        if (settings?.desktopNotifications) {
          showDesktopNotification(`WhatsApp — ${incoming.name}`, incoming.text || '');
        }
      },
      onStatus: ({ messageId, waMessageId, status }) => {
        dispatch({ type: 'CRM_MESSAGE_STATUS', messageId, waMessageId, status });
      },
    });

    return () => {
      cancelled = true;
      clearInterval(poll);
      unsub?.();
    };
  }, [currentUser?.id, currentUser?.clinicOwnerId, toast]);

  const catalogProcedures = useMemo(() => getCatalogProcedures(state), [state]);

  const helpers = useMemo(
    () => ({
      patient: (id) => state.patients.find((p) => p.id === id),
      professional: (id) => state.professionals.find((p) => p.id === id) || state.professionals[0],
      planTotal,
      catalogProcedures,
    }),
    [state.patients, state.professionals, catalogProcedures]
  );

  const value = useMemo(
    () => ({
      state,
      dispatch,
      toast,
      toasts,
      theme,
      setTheme,
      syncStatus,
      retrySync,
      isCleanSpace: Boolean(currentUser && !currentUser.isDemo && state.patients.length === 0),
      isDemoSeed: isDemoSeedData(state),
      ...helpers,
    }),
    [state, toast, toasts, theme, helpers, currentUser, syncStatus, retrySync]
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export const useApp = () => useContext(AppCtx);
export { planTotal, CONDITIONS };
