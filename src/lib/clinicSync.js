import { evaOsSupabase, clinicSupabase } from './supabase';
import { createCleanState } from '../store/AppContext';
import { PROCEDURES } from './dental';
import { colorFor } from './utils';

/**
 * clinicSync.js
 * Sincronização em nuvem das tabelas clínicas com o Supabase Central (evaOsSupabase).
 * Garante que pacientes, agenda, tratamentos, odontograma, finanças e estoque
 * persistam e sejam idênticos em qualquer máquina ou navegador.
 */

async function readAll(table, userId) {
  const rows = [];
  for (;;) {
    const result = await evaOsSupabase.from(table).select('*').eq('clinic_user_id', userId)
      .order('id').range(rows.length, rows.length + 499);
    if (result.error) return result;
    if (!result.data.length) return { data: rows, error: null };
    rows.push(...result.data);
  }
}

/**
 * Busca todos os dados da clínica do usuário na nuvem
 * @param {string} userId UUID do usuário em clinic_users
 * @returns {Promise<object|null>} Estado completo da clínica ou null se for usuário novo sem registros
 */
async function fetchLegacyClinicData(userId, user) {
  if (!userId || userId === 'usr_admin') return null;

  try {
    const [
      patientsRes,
      apptsRes,
      plansRes,
      odontoRes,
      txRes,
      invRes,
      evoRes,
      docRes,
      userRes,
    ] = await Promise.all([
      readAll('clinic_patients', userId),
      readAll('clinic_appointments', userId),
      readAll('clinic_treatment_plans', userId),
      readAll('clinic_odontograms', userId),
      readAll('clinic_transactions', userId),
      readAll('clinic_inventory', userId),
      readAll('clinic_evolutions', userId),
      readAll('clinic_documents', userId),
      evaOsSupabase.from('clinic_users').select('*').eq('id', userId).maybeSingle(),
    ]);

    const failed = [patientsRes, apptsRes, plansRes, odontoRes, txRes, invRes, evoRes, docRes, userRes].find((res) => res.error);
    if (failed) throw new Error('Não foi possível recuperar os registros anteriores do Eva OS. Tente novamente.');

    // Verifica se há ao menos pacientes ou registros salvos na nuvem
    const hasData =
      (patientsRes.data && patientsRes.data.length > 0) ||
      (apptsRes.data && apptsRes.data.length > 0) ||
      (plansRes.data && plansRes.data.length > 0) ||
      (odontoRes.data && odontoRes.data.length > 0) ||
      (txRes.data && txRes.data.length > 0) ||
      (invRes.data && invRes.data.length > 0) ||
      (evoRes.data && evoRes.data.length > 0) ||
      (docRes.data && docRes.data.length > 0);

    const clinicUser = userRes.data || {};
    const baseClean = createCleanState({
      ...user,
      name: clinicUser.name || user?.name,
      clinicName: clinicUser.clinic_name || user?.clinicName,
      cro: clinicUser.cro || user?.cro,
    });

    if (!hasData) {
      // Usuário ainda não tem dados na nuvem, retorna base limpa
      return null;
    }

    // Recompõe o odontograma agrupado por patientId e tooth
    const odontogram = {};
    (odontoRes.data || []).forEach((row) => {
      if (!odontogram[row.patient_id]) odontogram[row.patient_id] = {};
      if (!odontogram[row.patient_id][row.tooth]) odontogram[row.patient_id][row.tooth] = [];
      odontogram[row.patient_id][row.tooth].push({
        id: row.id,
        condition: row.condition,
        faces: row.faces || [],
        status: row.status,
        date: row.date,
        itemId: row.item_id,
        notes: row.notes,
      });
    });

    // Mapeia pacientes (garantindo que address nunca seja objeto {} no JSX e que color/anamnesis existam)
    const patients = (patientsRes.data || []).map((p) => {
      const addrStr =
        typeof p.address === 'string'
          ? p.address
          : p.address && typeof p.address === 'object'
          ? p.address.full || p.address.street || ''
          : '';
      const allergyStr = Array.isArray(p.allergies)
        ? p.allergies.join(', ') || 'Nenhuma'
        : p.allergies || 'Nenhuma';
      const condStr = Array.isArray(p.conditions)
        ? p.conditions.join(', ') || 'Nenhuma'
        : p.conditions || 'Nenhuma';
      return {
        id: p.id,
        name: p.name || 'Paciente',
        gender: p.gender || 'F',
        birth: p.birth_date || p.birth || '',
        birthDate: p.birth_date || p.birth || '',
        cpf: p.cpf || '',
        phone: p.phone || '',
        email: p.email || '',
        insurance: p.insurance || 'Particular',
        address: addrStr,
        notes: p.notes || '',
        tags: Array.isArray(p.tags) ? p.tags : [],
        color: colorFor(p.name || 'Paciente'),
        createdAt: p.created_at,
        anamnesis: {
          allergies: allergyStr,
          conditions: condStr,
          medications: 'Nenhum',
          smoker: false,
          pregnant: false,
          bleeding: false,
          complaint: p.notes || '',
        },
      };
    });

    // Mapeia agendamentos
    const appointments = (apptsRes.data || []).map((a) => {
      const matchedProc = PROCEDURES.find((pr) => pr.id === a.procedure_id);
      return {
        id: a.id,
        patientId: a.patient_id,
        professionalId: a.professional_id,
        chair: a.chair || 'Cadeira 1',
        date: a.date,
        start: a.time || a.start || '08:00',
        time: a.time || a.start || '08:00',
        duration: a.duration || 30,
        procedureId: a.procedure_id,
        procedure: a.procedure || matchedProc?.name || 'Avaliação e diagnóstico',
        status: a.status || 'agendado',
        confirmed: Boolean(a.confirmed),
        notes: a.notes || '',
      };
    });

    // Mapeia planos de tratamento
    const plans = (plansRes.data || []).map((pl) => ({
      id: pl.id,
      patientId: pl.patient_id,
      professionalId: pl.professional_id,
      title: pl.title,
      status: pl.status || 'rascunho',
      discount: Number(pl.discount) || 0,
      installments: pl.installments || 1,
      method: pl.method || 'Pix',
      items: pl.items || [],
      approvedAt: pl.approved_at || null,
      createdAt: pl.created_at,
    }));

    // Mapeia transações
    const transactions = (txRes.data || []).map((t) => ({
      id: t.id,
      type: t.type,
      description: t.description,
      category: t.category,
      amount: Number(t.amount) || 0,
      date: t.date,
      dueDate: t.due_date,
      status: t.status,
      method: t.method || 'Pix',
      patientId: t.patient_id,
      planId: t.plan_id,
    }));

    // Mapeia estoque
    const inventory = (invRes.data && invRes.data.length > 0)
      ? invRes.data.map((i) => ({
          id: i.id,
          name: i.name,
          category: i.category,
          qty: i.qty ?? 0,
          min: i.min ?? 5,
          unit: i.unit || 'unidade',
          cost: Number(i.cost) || 0,
          supplier: i.supplier || '',
        }))
      : baseClean.inventory;

    // Mapeia evoluções
    const evolutions = (evoRes.data || []).map((e) => ({
      id: e.id,
      patientId: e.patient_id,
      professionalId: e.professional_id,
      date: e.date,
      text: e.text,
      auto: Boolean(e.auto),
    }));

    // Mapeia documentos
    const documents = (docRes.data || []).map((d) => ({
      id: d.id,
      patientId: d.patient_id,
      type: d.type,
      title: d.title,
      date: d.date,
      content: d.content,
    }));

    return {
      clinicName: clinicUser.clinic_name || baseClean.clinicName,
      patients,
      appointments,
      plans,
      odontogram,
      transactions,
      inventory,
      professionals: baseClean.professionals,
      evolutions,
      documents,
      surgicalGuides: [],
    };
  } catch (err) {
    throw err;
  }
}

// All new writes use one private Cloud snapshot, not lossy table projections.
export function createClinicRepository(user) {
  async function request(operation, data, revision) {
    const source = user.accessToken ? 'eva' : 'clinic';
    const client = source === 'eva' ? evaOsSupabase : clinicSupabase;
    let { data: auth } = await client.auth.getSession();
    if (!auth.session && source === 'eva' && user.refreshToken) {
      const restored = await client.auth.setSession({ access_token: user.accessToken, refresh_token: user.refreshToken });
      auth = restored.data;
    }
    const session = auth.session;
    if (!session || session.user.id !== user.id) {
      throw new Error('Entre novamente com sua conta Eva OS ou Eva Clinic para sincronizar.');
    }
    const { data: result, error } = await clinicSupabase.functions.invoke('clinic-sync', {
      body: { operation, source, token: session.access_token, workspaceId: user.clinicOwnerId || user.id,
        ...(operation === 'write' ? { data, revision } : {}) },
      signal: AbortSignal.timeout(20000),
    });
    if (error) {
      let detail;
      try { detail = await error.context?.json(); } catch { /* network failure */ }
      throw new Error(detail?.error || 'Não foi possível conectar. Seus dados permanecem nesta máquina.');
    }
    if (result?.error) throw new Error(result.error);
    return result;
  }
  return {
    read: () => request('read'),
    write: (data, revision) => request('write', data, revision),
    legacy: user.accessToken ? () => fetchLegacyClinicData(user.clinicOwnerId || user.id, user) : null,
  };
}
