// Serviço de integração inteligente de Tratamentos & Precificação do Eva OS.
// Cruza automaticamente os contextos de precificação do usuário logado no Eva OS (evaOsSupabase).

import { EVA_OS_URL, EVA_OS_ANON, evaOsSupabase } from '../lib/supabase';
import { PROCEDURES } from '../lib/dental';

const CONTEXT_TABLE_CANDIDATES = [
  'companies',
  'workspaces',
  'pricing_contexts',
  'precificacao_contextos',
  'pricing_scenarios',
  'cenarios_precificacao',
  'pricing_tables',
  'tabelas_preco',
  'price_tables',
  'contexts',
  'contextos',
  'clinic_contexts',
];

const ITEM_TABLE_CANDIDATES = [
  'pricing_procedures',
  'precificacao_procedimentos',
  'pricing_items',
  'precificacao_itens',
  'precificacao',
  'procedures',
  'procedimentos',
  'treatments',
  'tratamentos',
  'services',
  'servicos',
  'service_prices',
];

const CONTEXT_REGEX = /(workspace|pric.*(context|scen|tab)|precif.*(context|cenar|tab)|context|cenar|tabela.*prec|price.*table)/i;
const ITEM_REGEX = /(pric.*(proc|item)|precif|proced|tratam|treatm|servic|catalog)/i;

function num(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const clean = v.replace(/[R$\s.]/g, '').replace(',', '.');
    const n = Number(clean);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function pickStr(obj, keys, fallback = '') {
  for (const k of keys) {
    if (obj && obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== '') {
      return String(obj[k]).trim();
    }
  }
  return fallback;
}

function pickNum(obj, keys, fallback = 0) {
  for (const k of keys) {
    if (obj && obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
      const n = num(obj[k]);
      if (n > 0) return n;
    }
  }
  return fallback;
}

function normalizeProcedure(raw, contextId, contextName, idx) {
  const name = pickStr(raw, ['name', 'nome', 'title', 'titulo', 'procedure_name', 'treatment_name', 'descricao', 'description']);
  if (!name) return null;

  const price = pickNum(raw, [
    'desired_price', 'price', 'preco', 'valor', 'sale_price', 'preco_venda', 'suggested_price',
    'preco_sugerido', 'final_price', 'valor_final', 'total_price', 'valor_cobrado',
  ]);
  const cost = pickNum(raw, ['cost', 'custo', 'total_cost', 'custo_total', 'material_cost']);
  const duration = pickNum(raw, ['execution_time', 'duration', 'duracao', 'duration_minutes', 'tempo_minutos', 'minutes', 'tempo'], 40);
  const category = pickStr(raw, ['category', 'categoria', 'specialty', 'especialidade', 'group', 'grupo'], 'Clínica Geral');
  const rawId = raw.id || raw.uuid || raw.code || `${contextId}_${idx}`;

  return {
    id: `eva_${String(rawId).replace(/[^a-zA-Z0-9_-]/g, '_')}`,
    externalId: String(rawId),
    name,
    category,
    price,
    cost,
    duration,
    tooth: raw.tooth !== false,
    condition: raw.condition || 'tratamento',
    contextId,
    contextName,
    source: 'eva_os',
  };
}

/** Tenta descobrir tabelas de precificação no OpenAPI do PostgREST do Eva OS usando o JWT do usuário. */
async function discoverTables(headers) {
  try {
    const res = await fetch(`${EVA_OS_URL}/rest/v1/`, {
      headers: { ...headers, Accept: 'application/openapi+json' },
    });
    if (!res.ok) return { contextTables: [], itemTables: [], allDiscovered: [] };
    const spec = await res.json();
    const defs = Object.keys(spec.definitions || {}).filter((t) => !t.startsWith('clinic_'));
    const contextTables = defs.filter((t) => CONTEXT_REGEX.test(t));
    const itemTables = defs.filter((t) => ITEM_REGEX.test(t) && !contextTables.includes(t));
    return { contextTables, itemTables, allDiscovered: defs };
  } catch {
    return { contextTables: [], itemTables: [], allDiscovered: [] };
  }
}

/** Consulta uma tabela no Eva OS filtrando pelo usuário logado (ou via RLS quando autenticado). */
async function queryTableForUser(table, headers, user) {
  const userFilters = [];
  if (user?.id && user.id !== 'usr_admin') {
    const uid = encodeURIComponent(user.id);
    userFilters.push(`user_id=eq.${uid}`);
    userFilters.push(`owner_id=eq.${uid}`);
  }
  if (user?.email) {
    userFilters.push(`email=ilike.${encodeURIComponent(user.email)}`);
  }

  // 1. Tenta consulta direta (quando RLS já filtra pelo JWT do usuário autenticado)
  try {
    const directRes = await fetch(`${EVA_OS_URL}/rest/v1/${encodeURIComponent(table)}?select=*&limit=500`, { headers });
    if (directRes.ok) {
      const rows = await directRes.json();
      if (Array.isArray(rows)) {
        // Se vierem registros de vários usuários (sem RLS estrita), cruza pelo usuário logado
        const uid = user?.id;
        const email = (user?.email || '').toLowerCase();
        const scoped = rows.filter((r) => {
          const rUid = r.user_id || r.owner_id || r.profile_id || r.dentist_id || r.created_by;
          const rEmail = String(r.email || r.user_email || '').toLowerCase();
          if (rUid && uid && String(rUid) !== String(uid)) return false;
          if (!rUid && rEmail && email && rEmail !== email) return false;
          return true;
        });
        return { ok: true, table, rows: scoped };
      }
    }
  } catch {
    /* ignore */
  }

  // 2. Fallback tentando filtros explícitos caso o endpoint exija parâmetro
  for (const flt of userFilters) {
    try {
      const r = await fetch(`${EVA_OS_URL}/rest/v1/${encodeURIComponent(table)}?select=*&${flt}&limit=500`, { headers });
      if (r.ok) {
        const rows = await r.json();
        if (Array.isArray(rows)) return { ok: true, table, rows };
      }
    } catch {
      /* ignore */
    }
  }
  return { ok: false, table, rows: [] };
}

/** Contextos de demonstração (usados exclusivamente no Modo Demo para testar o seletor). */
export function buildDemoEvaOsContexts() {
  const mk = (id, name, desc, mult) => ({
    id,
    name,
    description: desc,
    sourceTable: 'eva_os_demo',
    updatedAt: new Date().toISOString(),
    items: PROCEDURES.map((p, idx) => ({
      ...p,
      id: `eva_${id}_${p.id}`,
      externalId: p.id,
      price: Math.round((p.price * mult) / 10) * 10,
      cost: Math.round(p.price * 0.32),
      contextId: id,
      contextName: name,
      source: 'eva_os',
      _order: idx,
    })),
  });

  return [
    mk('ctx_particular', 'Particular — Consultório Padrão', 'Precificação base calculada no Eva OS (margem alvo 45%)', 1.0),
    mk('ctx_premium', 'Estética & Reabilitação Premium', 'Contexto para alto padrão, lentes e reabilitações complexas (+35%)', 1.35),
    mk('ctx_convenio', 'Parcerias & Tabela Popular', 'Contexto competitivo para convênios e campanhas de captação (-20%)', 0.8),
  ];
}

/**
 * Busca todos os contextos de precificação do usuário logado no Eva OS.
 * @param {object} currentUser - usuário autenticado do AuthContext
 * @param {{ contextTable?: string, itemTable?: string }} options - mapeamento manual opcional
 */
export async function fetchEvaOsPricingContexts(currentUser, options = {}) {
  if (!currentUser || currentUser.isDemo || currentUser.id === 'usr_admin') {
    return {
      ok: true,
      isDemo: true,
      requiresEvaLogin: false,
      contexts: buildDemoEvaOsContexts(),
      discoveredTables: [],
    };
  }

  const emailClean = String(currentUser.email || '').trim().toLowerCase();

  // 0. PRIORIDADE MÁXIMA: RPC SECURITY DEFINER no Supabase compartilhado buscando direto pelo e-mail do usuário logado!
  //    Funciona mesmo sem JWT fresco (ex.: login por Conta Clinic ou Membro da Equipe).
  if (emailClean) {
    try {
      const { data: rpcData, error: rpcErr } = await evaOsSupabase.rpc('get_eva_pricing_by_email', {
        _email: emailClean,
      });
      if (!rpcErr && rpcData?.found) {
        const companyList = Array.isArray(rpcData.companies) ? rpcData.companies : [];
        const wsList = Array.isArray(rpcData.workspaces) ? rpcData.workspaces : [];
        const procList = Array.isArray(rpcData.procedures) ? rpcData.procedures : [];
        const catList = Array.isArray(rpcData.categories) ? rpcData.categories : [];

        const catMap = new Map();
        catList.forEach((c) => {
          if (c?.id) catMap.set(String(c.id), pickStr(c, ['name', 'nome', 'title', 'label'], 'Clínica Geral'));
        });

        const ctxMap = new Map();
        companyList.forEach((co, idx) => {
          const id = String(co.id || `co_${idx}`);
          const name = pickStr(co, ['name', 'nome', 'trade_name', 'razao_social', 'title'], `Empresa ${idx + 1}`);
          ctxMap.set(id, {
            id,
            name,
            description: pickStr(co, ['description', 'descricao', 'segment', 'cnpj']),
            sourceTable: 'companies',
            updatedAt: co.updated_at || co.created_at || new Date().toISOString(),
            items: [],
          });
        });

        wsList.forEach((w, idx) => {
          const id = String(w.id || `ws_${idx}`);
          if (ctxMap.has(id)) return;
          const name = pickStr(w, ['name', 'nome', 'title', 'titulo'], `Workspace ${idx + 1}`);
          ctxMap.set(id, {
            id,
            name,
            description: pickStr(w, ['description', 'descricao', 'type', 'tipo']),
            sourceTable: 'workspaces',
            updatedAt: w.updated_at || w.created_at || new Date().toISOString(),
            items: [],
          });
        });

        procList.forEach((row, idx) => {
          const explicitCtxId = pickStr(row, ['company_id', 'workspace_id', 'context_id', 'pricing_context_id']);
          const ctxId = explicitCtxId || 'eva_user_pricing';
          if (!ctxMap.has(ctxId)) {
            ctxMap.set(ctxId, {
              id: ctxId,
              name: explicitCtxId ? 'Precificação Eva OS' : 'Tabela de Precificação Eva OS (Conta)',
              description: 'Procedimentos precificados vinculados diretamente à sua conta Eva OS',
              sourceTable: 'pricing_procedures',
              updatedAt: row.updated_at || row.created_at || new Date().toISOString(),
              items: [],
            });
          }
          const enriched =
            row.category_id && !row.category && catMap.has(String(row.category_id))
              ? { ...row, category: catMap.get(String(row.category_id)) }
              : row;
          const proc = normalizeProcedure(enriched, ctxId, ctxMap.get(ctxId).name, idx);
          if (proc) ctxMap.get(ctxId).items.push(proc);
        });

        // Mostra contextos que têm procedimentos (ou todas as empresas/workspaces se ainda não tiver procedimentos)
        const allCtxs = [...ctxMap.values()];
        const withItems = allCtxs.filter((c) => c.items.length > 0);
        const rpcContexts = withItems.length > 0 ? withItems : allCtxs;
        if (rpcContexts.length > 0) {
          return {
            ok: true,
            isDemo: false,
            requiresEvaLogin: false,
            contexts: rpcContexts,
            discoveredTables: ['companies', 'workspaces', 'pricing_procedures', 'categories'],
          };
        }
      }
    } catch (err) {
      console.info('[EvaOS Pricing] RPC get_eva_pricing_by_email ainda não ativa, usando REST JWT:', err?.message);
    }
  }

  let token = currentUser.accessToken;
  // Tenta renovar o token do Eva OS automaticamente se houver refreshToken
  if (!token && currentUser.refreshToken) {
    try {
      const refRes = await fetch(`${EVA_OS_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { apikey: EVA_OS_ANON, 'content-type': 'application/json' },
        body: JSON.stringify({ refresh_token: currentUser.refreshToken }),
      });
      if (refRes.ok) {
        const refData = await refRes.json();
        if (refData?.access_token) token = refData.access_token;
      }
    } catch {
      /* ignore */
    }
  }

  const headers = {
    apikey: EVA_OS_ANON,
    Authorization: `Bearer ${token || EVA_OS_ANON}`,
  };

  const discovered = await discoverTables(headers);

  const contextTables = [
    ...(options.contextTable ? [options.contextTable.trim()] : []),
    ...discovered.contextTables,
    ...CONTEXT_TABLE_CANDIDATES,
  ].filter((v, i, arr) => v && arr.indexOf(v) === i);

  const itemTables = [
    ...(options.itemTable ? [options.itemTable.trim()] : []),
    ...discovered.itemTables,
    ...ITEM_TABLE_CANDIDATES,
  ].filter((v, i, arr) => v && arr.indexOf(v) === i);

  // Também busca tabela `categories` do Eva OS para resolver category_id -> nome da especialidade
  const [ctxResults, itemResults, catResult] = await Promise.all([
    Promise.all(contextTables.map((t) => queryTableForUser(t, headers, currentUser))),
    Promise.all(itemTables.map((t) => queryTableForUser(t, headers, currentUser))),
    queryTableForUser('categories', headers, currentUser),
  ]);

  const categoryNameById = new Map();
  if (catResult.ok) {
    catResult.rows.forEach((c) => {
      if (c.id) categoryNameById.set(String(c.id), pickStr(c, ['name', 'nome', 'title', 'label'], 'Clínica Geral'));
    });
  }

  const rawContexts = [];
  ctxResults.forEach((r) => {
    if (r.ok && r.rows.length > 0) {
      r.rows.forEach((row) => rawContexts.push({ ...row, _table: r.table }));
    }
  });

  const rawItems = [];
  itemResults.forEach((r) => {
    if (r.ok && r.rows.length > 0) {
      r.rows.forEach((row) => rawItems.push({ ...row, _table: r.table }));
    }
  });

  const contextsMap = new Map();

  // 1. Monta contextos encontrados em tabelas de contexto
  rawContexts.forEach((row, idx) => {
    const id = String(row.id || row.uuid || `ctx_${idx}`);
    const name = pickStr(row, ['name', 'nome', 'title', 'titulo', 'context_name', 'contexto', 'label'], `Contexto ${idx + 1}`);
    const description = pickStr(row, ['description', 'descricao', 'notes', 'observacoes', 'subtitle']);
    const embeddedArr =
      (Array.isArray(row.procedures) && row.procedures) ||
      (Array.isArray(row.procedimentos) && row.procedimentos) ||
      (Array.isArray(row.treatments) && row.treatments) ||
      (Array.isArray(row.tratamentos) && row.tratamentos) ||
      (Array.isArray(row.items) && row.items) ||
      (Array.isArray(row.services) && row.services) ||
      [];

    const items = embeddedArr
      .map((it, i) => normalizeProcedure(it, id, name, i))
      .filter(Boolean);

    contextsMap.set(id, {
      id,
      name,
      description,
      sourceTable: row._table,
      updatedAt: row.updated_at || row.created_at || new Date().toISOString(),
      items,
    });
  });

  // 2. Agrupa itens das tabelas de procedimentos/precificação por contexto (workspace_id / context_id / etc.)
  rawItems.forEach((row, idx) => {
    const ctxRefId = pickStr(row, [
      'workspace_id', 'context_id', 'pricing_context_id', 'contexto_id', 'scenario_id', 'cenario_id',
      'table_id', 'price_table_id', 'clinic_id', 'contexto', 'context_name', 'cenario',
    ]);
    const ctxId = ctxRefId || `tbl_${row._table}`;
    const existing = contextsMap.get(ctxId);
    const ctxName =
      existing?.name ||
      pickStr(row, ['workspace_name', 'context_name', 'contexto', 'cenario', 'table_name'], `Precificação Eva OS (${row._table})`);

    if (!contextsMap.has(ctxId)) {
      contextsMap.set(ctxId, {
        id: ctxId,
        name: ctxName,
        description: `Sincronizado da tabela "${row._table}" do Eva OS`,
        sourceTable: row._table,
        updatedAt: row.updated_at || row.created_at || new Date().toISOString(),
        items: [],
      });
    }

    const enrichedRow =
      row.category_id && !row.category && categoryNameById.has(String(row.category_id))
        ? { ...row, category: categoryNameById.get(String(row.category_id)) }
        : row;
    const proc = normalizeProcedure(enrichedRow, ctxId, ctxName, idx);
    if (proc) {
      contextsMap.get(ctxId).items.push(proc);
    }
  });

  const contexts = [...contextsMap.values()].filter((c) => c.items.length > 0 || rawContexts.length > 0);

  return {
    ok: true,
    isDemo: false,
    requiresEvaLogin: !token && contexts.length === 0,
    contexts,
    discoveredTables: discovered.allDiscovered,
  };
}
