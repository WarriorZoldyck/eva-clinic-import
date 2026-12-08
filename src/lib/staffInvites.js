// Gestão de Convites de Equipe (Recepção, Dentistas e Gestores) por Código da Clínica
// + Permissões Individuais por Membro.
// Usa RPCs SECURITY DEFINER (lookup_clinic_invite / accept_clinic_invite) no Supabase compartilhado
// com fallback para REST autenticado (owner JWT) e cache local.

import { EVA_OS_URL, EVA_OS_ANON, evaOsSupabase } from './supabase';

const LOCAL_INVITES_KEY = 'eva_clinic_staff_invites_v1';

export const TEAM_ROLE_LABELS = {
  reception: 'Recepção',
  dentist: 'Dentista',
  admin: 'Gestor(a) / Admin',
};

export const MEMBER_PERMISSIONS_CATALOG = [
  { key: 'agenda_view', label: 'Ver Agenda da Clínica' },
  { key: 'agenda_edit', label: 'Agendar, reagendar e cancelar' },
  { key: 'agenda_overbook', label: 'Autorizar encaixes' },
  { key: 'patients', label: 'Pacientes & Prontuários' },
  { key: 'crm_chat', label: 'CRM (Kanban) & Chat WhatsApp' },
  { key: 'plans', label: 'Planos & Orçamentos' },
  { key: 'financial', label: 'Financeiro' },
  { key: 'inventory', label: 'Estoque de Materiais' },
  { key: 'indica_mais', label: 'Indica+' },
  { key: 'settings', label: 'Configurações da Clínica' },
];

export function defaultPermissionsForRole(roleKey) {
  if (roleKey === 'admin') {
    return Object.fromEntries(MEMBER_PERMISSIONS_CATALOG.map((p) => [p.key, true]));
  }
  if (roleKey === 'dentist') {
    return {
      agenda_view: true,
      agenda_edit: true,
      agenda_overbook: false,
      patients: true,
      crm_chat: false,
      plans: true,
      financial: false,
      inventory: false,
      indica_mais: true,
      settings: false,
    };
  }
  // reception (padrão)
  return {
    agenda_view: true,
    agenda_edit: true,
    agenda_overbook: true,
    patients: true,
    crm_chat: true,
    plans: true,
    financial: false,
    inventory: false,
    indica_mais: true,
    settings: false,
  };
}

export function formatRoleForDb(roleKey) {
  if (roleKey === 'reception') return 'Recepção (Equipe)';
  if (roleKey === 'dentist') return 'Dentista (Equipe)';
  return 'Gestor / Admin (Equipe)';
}

export function parseAgendaRole(roleStr = '') {
  const s = String(roleStr).toLowerCase();
  if (s.includes('recep')) return 'reception';
  if (s.includes('dentist') && s.includes('equipe')) return 'dentist';
  if (s.includes('gestor') || s.includes('admin') || s.includes('responsável')) return 'admin';
  return 'admin';
}

function readLocalInvites() {
  try {
    const raw = localStorage.getItem(LOCAL_INVITES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalInvites(list) {
  try {
    localStorage.setItem(LOCAL_INVITES_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

function makeUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return '00000000-0000-4000-8000-' + Date.now().toString(16).padStart(12, '0');
}

function authHeaders(token) {
  return {
    apikey: EVA_OS_ANON,
    Authorization: `Bearer ${token || EVA_OS_ANON}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  };
}

/**
 * Publica o convite gerado pelo gestor na nuvem (clinic_team_invites + clinic_users usando JWT do dono)
 * e no cache local, salvando o Código da Clínica, cargo e permissões individuais.
 */
export async function publishStaffInvite({ member, ownerUser, clinicName }) {
  const emailClean = String(member.email || '').trim().toLowerCase();
  const codeClean = String(member.inviteCode || '').trim().toUpperCase();
  if (!emailClean || !codeClean) return { ok: false };

  const ownerClinicId = ownerUser?.clinicOwnerId || ownerUser?.id || 'usr_admin';
  const roleKey = member.role || 'reception';
  const roleLabel = TEAM_ROLE_LABELS[roleKey] || 'Recepção';
  const permissions = member.permissions || defaultPermissionsForRole(roleKey);
  const resolvedClinic = clinicName || ownerUser?.clinicName || 'Clínica Odontológica';
  const avatar =
    (member.name || emailClean)
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'EQ';

  // 1. Índice local (funciona imediatamente no mesmo navegador/demo)
  const local = readLocalInvites().filter((x) => x.email !== emailClean && x.inviteCode !== codeClean);
  local.push({
    id: makeUuid(),
    ownerClinicId,
    clinicName: resolvedClinic,
    name: member.name,
    email: emailClean,
    phone: member.phone || '',
    roleKey,
    roleLabel,
    permissions,
    inviteCode: codeClean,
    status: 'convidado',
    createdAt: new Date().toISOString(),
  });
  writeLocalInvites(local);

  // 2. Persiste na nuvem usando o JWT autenticado do gestor (evita bloqueio de RLS!)
  if (ownerUser && !ownerUser.isDemo && ownerClinicId !== 'usr_admin') {
    const h = authHeaders(ownerUser.accessToken);
    let synced = false;

    // 2a. Tabela dedicada clinic_team_invites (suporta permissões individuais + RPC lookup)
    try {
      const res = await fetch(`${EVA_OS_URL}/rest/v1/clinic_team_invites`, {
        method: 'POST',
        headers: h,
        body: JSON.stringify({
          owner_user_id: ownerClinicId,
          clinic_name: resolvedClinic,
          invite_code: codeClean,
          member_name: member.name,
          member_email: emailClean,
          member_phone: member.phone || '',
          role_key: roleKey,
          role_label: roleLabel,
          permissions,
          status: 'pending',
        }),
      });
      if (res.ok) {
        synced = true;
        console.info('[EvaClinic Invite] Convite publicado em clinic_team_invites:', codeClean);
      } else {
        console.warn('[EvaClinic Invite] clinic_team_invites HTTP', res.status);
      }
    } catch (err) {
      console.warn('[EvaClinic Invite] Falha ao gravar clinic_team_invites:', err);
    }

    // 2b. Espelha em clinic_users (compatibilidade com ambientes antes da migration 003)
    try {
      const checkRes = await fetch(
        `${EVA_OS_URL}/rest/v1/clinic_users?select=id,password_hash&email=ilike.${encodeURIComponent(emailClean)}`,
        { headers: h }
      );
      const existingRows = checkRes.ok ? await checkRes.json() : [];
      const existing = existingRows[0];

      if (existing) {
        if (!existing.password_hash || String(existing.password_hash).startsWith('INVITE:')) {
          const upd = await fetch(`${EVA_OS_URL}/rest/v1/clinic_users?id=eq.${encodeURIComponent(existing.id)}`, {
            method: 'PATCH',
            headers: h,
            body: JSON.stringify({
              eva_user_id: ownerClinicId,
              name: member.name,
              clinic_name: resolvedClinic,
              phone: member.phone || '',
              role: formatRoleForDb(roleKey),
              avatar,
              password_hash: `INVITE:${codeClean}`,
              is_active: false,
              updated_at: new Date().toISOString(),
            }),
          });
          if (upd.ok) synced = true;
        }
      } else {
        const ins = await fetch(`${EVA_OS_URL}/rest/v1/clinic_users`, {
          method: 'POST',
          headers: h,
          body: JSON.stringify({
            id: makeUuid(),
            eva_user_id: ownerClinicId,
            email: emailClean,
            password_hash: `INVITE:${codeClean}`,
            name: member.name,
            clinic_name: resolvedClinic,
            cro: '',
            phone: member.phone || '',
            role: formatRoleForDb(roleKey),
            avatar,
            is_active: false,
          }),
        });
        if (ins.ok) synced = true;
      }
    } catch (err) {
      console.warn('[EvaClinic Invite] Falha ao espelhar em clinic_users:', err);
    }

    return { ok: true, synced };
  }

  return { ok: true, synced: false };
}

/**
 * Busca um convite pelo Código da Clínica e/ou E-mail.
 * Funciona mesmo informando APENAS o Código da Clínica (ex.: EVA-7K9P2M)!
 */
export async function lookupStaffInvite({ email = '', inviteCode = '' }) {
  const emailClean = String(email || '').trim().toLowerCase();
  const codeClean = String(inviteCode || '').trim().toUpperCase();
  if (!emailClean && !codeClean) return { found: false };

  let invite = null;

  // 1. Tenta RPC SECURITY DEFINER `lookup_clinic_invite` (funciona em qualquer máquina mesmo com RLS)
  try {
    const { data, error } = await evaOsSupabase.rpc('lookup_clinic_invite', {
      p_code: codeClean || null,
      p_email: emailClean || null,
    });
    if (!error && data?.found) {
      invite = {
        id: data.id,
        ownerClinicId: data.owner_user_id,
        clinicName: data.clinic_name || 'Clínica Odontológica',
        name: data.member_name || '',
        email: data.member_email || '',
        phone: data.member_phone || '',
        roleKey: data.role_key || 'reception',
        roleLabel: data.role_label || TEAM_ROLE_LABELS[data.role_key] || 'Recepção',
        permissions: data.permissions || defaultPermissionsForRole(data.role_key || 'reception'),
        inviteCode: String(data.invite_code || '').toUpperCase(),
        fromRpc: true,
        fromCloud: true,
      };
      console.info('[EvaClinic Invite] Encontrado via RPC lookup_clinic_invite:', invite.inviteCode);
    }
  } catch (err) {
    console.info('[EvaClinic Invite] RPC lookup_clinic_invite indisponível, usando fallback:', err?.message);
  }

  // 2. Fallback REST direto em clinic_users (caso RLS permita leitura ou código esteja lá)
  if (!invite) {
    try {
      let query = evaOsSupabase.from('clinic_users').select('*');
      if (codeClean) {
        query = query.eq('password_hash', `INVITE:${codeClean}`);
      } else {
        query = query.ilike('email', emailClean);
      }
      const { data: row } = await query.maybeSingle();
      if (row && String(row.password_hash || '').startsWith('INVITE:')) {
        const expectedCode = String(row.password_hash).replace(/^INVITE:/, '').trim().toUpperCase();
        const roleKey = parseAgendaRole(row.role);
        invite = {
          id: row.id,
          ownerClinicId: row.eva_user_id || row.id,
          clinicName: row.clinic_name || 'Clínica Odontológica',
          name: row.name || '',
          email: row.email,
          phone: row.phone || '',
          roleKey,
          roleLabel: TEAM_ROLE_LABELS[roleKey] || row.role || 'Equipe',
          permissions: defaultPermissionsForRole(roleKey),
          inviteCode: expectedCode,
          fromCloud: true,
        };
      }
    } catch {
      /* segue para fallback local */
    }
  }

  // 3. Fallback local (mesmo navegador / modo demo)
  if (!invite) {
    const locals = readLocalInvites().filter((x) => x.status !== 'ativo');
    const match = codeClean
      ? locals.find((x) => x.inviteCode === codeClean)
      : locals.find((x) => x.email === emailClean);
    if (match) {
      invite = {
        ...match,
        permissions: match.permissions || defaultPermissionsForRole(match.roleKey || 'reception'),
        fromCloud: false,
      };
    }
  }

  if (!invite) {
    return {
      found: false,
      error: codeClean
        ? `Código da clínica "${codeClean}" não encontrado. Confira se o código foi digitado corretamente ou peça ao gestor para reenviar o convite.`
        : 'Nenhum convite pendente encontrado para este e-mail.',
    };
  }

  if (codeClean && invite.inviteCode !== codeClean) {
    return {
      found: false,
      wrongCode: true,
      hasPendingInvite: true,
      clinicName: invite.clinicName,
      roleKey: invite.roleKey,
      roleLabel: invite.roleLabel,
      error: 'Código da clínica incorreto para este e-mail. Confira o código enviado pelo gestor.',
    };
  }

  if (emailClean && invite.email && invite.email.toLowerCase() !== emailClean) {
    return {
      found: false,
      wrongEmail: true,
      hasPendingInvite: true,
      clinicName: invite.clinicName,
      roleKey: invite.roleKey,
      roleLabel: invite.roleLabel,
      error: `Este Código da Clínica pertence ao e-mail ${invite.email}.`,
    };
  }

  return {
    found: true,
    hasPendingInvite: true,
    codeMatched: Boolean(codeClean && invite.inviteCode === codeClean),
    invite,
  };
}

/**
 * Conclui a ativação da conta de um membro da equipe usando Código da Clínica + E-mail.
 */
export async function acceptStaffInvite({ email, inviteCode, name, phone, cro, password }) {
  const emailClean = String(email || '').trim().toLowerCase();
  const codeClean = String(inviteCode || '').trim().toUpperCase();

  if (!codeClean) {
    return { success: false, error: 'Informe o Código da Clínica enviado pelo gestor.' };
  }

  const check = await lookupStaffInvite({ email: emailClean, inviteCode: codeClean });
  if (!check.found || !check.codeMatched) {
    return { success: false, error: check.error || 'Código da clínica inválido.' };
  }

  const inv = check.invite;
  const resolvedEmail = emailClean || inv.email.toLowerCase();
  const finalName = (name || inv.name || resolvedEmail.split('@')[0]).trim();
  const finalPhone = (phone || inv.phone || '').trim();
  const finalCro = inv.roleKey === 'dentist' ? (cro || '').trim() : '';
  const permissions = inv.permissions || defaultPermissionsForRole(inv.roleKey);
  const avatar =
    finalName
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'EQ';

  let finalUserId = inv.id;

  // 1. Tenta ativação via RPC SECURITY DEFINER (funciona sob RLS!)
  if (inv.fromRpc) {
    try {
      const { data: rpcRes, error: rpcErr } = await evaOsSupabase.rpc('accept_clinic_invite', {
        p_code: codeClean,
        p_email: resolvedEmail,
        p_name: finalName,
        p_phone: finalPhone,
        p_cro: finalCro,
        p_password: password,
      });
      if (!rpcErr && rpcRes?.success) {
        finalUserId = rpcRes.user_id || finalUserId;
      } else if (rpcRes?.error) {
        return { success: false, error: rpcRes.error };
      }
    } catch (err) {
      console.warn('[EvaClinic Invite] Erro RPC accept_clinic_invite:', err);
    }
  } else if (inv.fromCloud) {
    try {
      await evaOsSupabase
        .from('clinic_users')
        .update({
          name: finalName,
          phone: finalPhone,
          cro: finalCro,
          password_hash: password,
          avatar,
          is_active: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', inv.id);
    } catch (err) {
      console.warn('[EvaClinic Invite] Aviso ao ativar conta em clinic_users:', err);
    }
  }

  // Atualiza status no cache local
  const nextLocal = readLocalInvites().map((x) =>
    x.inviteCode === codeClean || x.email === resolvedEmail ? { ...x, status: 'ativo', name: finalName } : x
  );
  writeLocalInvites(nextLocal);

  const memberUser = {
    id: finalUserId,
    clinicOwnerId: inv.ownerClinicId,
    isTeamMember: true,
    agendaRole: inv.roleKey,
    permissions,
    name: finalName,
    username: resolvedEmail.split('@')[0],
    email: resolvedEmail,
    clinicName: inv.clinicName,
    cro: finalCro,
    phone: finalPhone,
    role: inv.roleLabel,
    avatar,
    isEvaSubscriber: true,
    isEvaSynced: inv.fromCloud,
    isDemo: false,
    createdAt: new Date().toISOString(),
  };

  return { success: true, user: memberUser };
}
