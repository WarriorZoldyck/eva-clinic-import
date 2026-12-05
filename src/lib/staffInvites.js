// Gestão de Convites de Equipe (Recepção, Dentistas e Gestores) vinculados por Código da Clínica.
// Persiste na tabela central clinic_users (evaOsSupabase) com fallback local para funcionar entre máquinas.

import { evaOsSupabase } from './supabase';

const LOCAL_INVITES_KEY = 'eva_clinic_staff_invites_v1';

export const TEAM_ROLE_LABELS = {
  reception: 'Recepção',
  dentist: 'Dentista',
  admin: 'Gestor(a) / Admin',
};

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

/**
 * Publica o convite gerado pelo gestor na nuvem (clinic_users) + cache local,
 * associando o e-mail convidado ao Código da Clínica e ao cargo (Recepção / Dentista / Gestor).
 */
export async function publishStaffInvite({ member, ownerUser, clinicName }) {
  const emailClean = String(member.email || '').trim().toLowerCase();
  const codeClean = String(member.inviteCode || '').trim().toUpperCase();
  if (!emailClean || !codeClean) return { ok: false };

  const ownerClinicId = ownerUser?.clinicOwnerId || ownerUser?.id || 'usr_admin';
  const roleDb = formatRoleForDb(member.role);
  const avatar =
    (member.name || emailClean)
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'EQ';

  // 1. Salva no índice local
  const local = readLocalInvites().filter((x) => x.email !== emailClean);
  local.push({
    id: makeUuid(),
    ownerClinicId,
    clinicName: clinicName || ownerUser?.clinicName || 'Clínica Odontológica',
    name: member.name,
    email: emailClean,
    phone: member.phone || '',
    roleKey: member.role,
    roleLabel: TEAM_ROLE_LABELS[member.role] || 'Recepção',
    inviteCode: codeClean,
    status: 'convidado',
    createdAt: new Date().toISOString(),
  });
  writeLocalInvites(local);

  // 2. Persiste na nuvem (clinic_users) para que o membro acesse de qualquer computador/celular
  if (ownerUser && !ownerUser.isDemo && ownerClinicId !== 'usr_admin') {
    try {
      const { data: existing } = await evaOsSupabase
        .from('clinic_users')
        .select('id, password_hash')
        .ilike('email', emailClean)
        .maybeSingle();

      if (existing) {
        // Atualiza o convite pendente (ou reenvia código sem apagar conta já ativa de outro dono)
        if (!existing.password_hash || String(existing.password_hash).startsWith('INVITE:')) {
          await evaOsSupabase
            .from('clinic_users')
            .update({
              eva_user_id: ownerClinicId,
              name: member.name,
              clinic_name: clinicName || ownerUser.clinicName || 'Clínica Odontológica',
              phone: member.phone || '',
              role: roleDb,
              avatar,
              password_hash: `INVITE:${codeClean}`,
              is_active: false,
              updated_at: new Date().toISOString(),
            })
            .eq('id', existing.id);
        }
      } else {
        await evaOsSupabase.from('clinic_users').insert({
          id: makeUuid(),
          eva_user_id: ownerClinicId,
          email: emailClean,
          password_hash: `INVITE:${codeClean}`,
          name: member.name,
          clinic_name: clinicName || ownerUser.clinicName || 'Clínica Odontológica',
          cro: '',
          phone: member.phone || '',
          role: roleDb,
          avatar,
          is_active: false,
        });
      }
      return { ok: true, synced: true };
    } catch (err) {
      console.warn('Aviso ao publicar convite de equipe na nuvem:', err);
    }
  }

  return { ok: true, synced: false };
}

/**
 * Verifica se existe um convite de equipe para o e-mail informado.
 * Se `inviteCode` for fornecido, valida se o Código da Clínica bate exatamente.
 */
export async function lookupStaffInvite({ email, inviteCode = '' }) {
  const emailClean = String(email || '').trim().toLowerCase();
  const codeClean = String(inviteCode || '').trim().toUpperCase();
  if (!emailClean) return { found: false };

  let invite = null;

  // 1. Consulta primeiro na nuvem (funciona em qualquer dispositivo)
  try {
    const { data: row } = await evaOsSupabase
      .from('clinic_users')
      .select('*')
      .ilike('email', emailClean)
      .maybeSingle();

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
        inviteCode: expectedCode,
        fromCloud: true,
      };
    }
  } catch {
    /* fallback local */
  }

  // 2. Fallback local (mesmo navegador / modo demo)
  if (!invite) {
    const local = readLocalInvites().find((x) => x.email === emailClean && x.status !== 'ativo');
    if (local) {
      invite = { ...local, fromCloud: false };
    }
  }

  if (!invite) {
    return {
      found: false,
      error: 'Nenhum convite pendente encontrado para este e-mail. Peça ao gestor da clínica para gerar seu convite em Agenda → Equipe.',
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

  return {
    found: true,
    hasPendingInvite: true,
    codeMatched: Boolean(codeClean && invite.inviteCode === codeClean),
    invite,
  };
}

/**
 * Conclui a ativação da conta de um membro da equipe usando E-mail + Código da Clínica.
 */
export async function acceptStaffInvite({ email, inviteCode, name, phone, cro, password }) {
  const emailClean = String(email || '').trim().toLowerCase();
  const codeClean = String(inviteCode || '').trim().toUpperCase();

  if (!codeClean) {
    return { success: false, error: 'Informe o Código da Clínica enviado pelo gestor.' };
  }

  const check = await lookupStaffInvite({ email: emailClean, inviteCode: codeClean });
  if (!check.found || !check.codeMatched) {
    return { success: false, error: check.error || 'Código da clínica inválido para este e-mail.' };
  }

  const inv = check.invite;
  const finalName = (name || inv.name || emailClean.split('@')[0]).trim();
  const finalPhone = (phone || inv.phone || '').trim();
  const finalCro = inv.roleKey === 'dentist' ? (cro || '').trim() : '';
  const avatar =
    finalName
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'EQ';

  // Atualiza registro na nuvem
  if (inv.fromCloud) {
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
      console.warn('Aviso ao ativar conta de equipe na nuvem:', err);
    }
  }

  // Atualiza status no cache local
  const nextLocal = readLocalInvites().map((x) =>
    x.email === emailClean ? { ...x, status: 'ativo', name: finalName } : x
  );
  writeLocalInvites(nextLocal);

  const memberUser = {
    id: inv.id,
    clinicOwnerId: inv.ownerClinicId,
    isTeamMember: true,
    agendaRole: inv.roleKey, // 'reception' | 'dentist' | 'admin'
    name: finalName,
    username: emailClean.split('@')[0],
    email: emailClean,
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
