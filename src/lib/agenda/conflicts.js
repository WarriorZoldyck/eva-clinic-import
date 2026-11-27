// Validação de conflitos da agenda (dentista x cadeira x expediente x bloqueios).
import { INACTIVE_STATUSES } from './constants';
import { apptRange, minToTime, timeToMin, weekday } from './time';
import { resolveChairId } from './model';

// Intervalo meio-aberto: [s1,e1) x [s2,e2)
export const overlaps = (s1, e1, s2, e2) => s1 < e2 && s2 < e1;

export function blockRange(block) {
  return block.allDay ? [0, 24 * 60] : [timeToMin(block.start), timeToMin(block.end)];
}

export function blockAppliesOn(block, date) {
  if (block.date === date) return true;
  return block.recurring === 'weekly' && date >= block.date && weekday(block.date) === weekday(date) && (!block.until || date <= block.until);
}

export const blocksOnDate = (blocks, date) => (blocks || []).filter((b) => blockAppliesOn(b, date));

/**
 * Retorna as ocorrências de conflito para um agendamento candidato.
 * Cada ocorrência: { type, overridable, message, refId? }
 *  - dentist / chair / hours: podem virar "encaixe" (com motivo) se o perfil permitir
 *  - block: só o admin pode ignorar
 *  - chair_inactive / invalid: nunca
 */
export function validateAppointment(candidate, { appointments, blocks, professionals, chairs, patients }) {
  const issues = [];
  if (!candidate.professionalId || !candidate.chairId || !candidate.date || !candidate.start) {
    return [{ type: 'invalid', overridable: false, message: 'Preencha dentista, cadeira, data e horário.' }];
  }
  const s = timeToMin(candidate.start);
  const e = s + (Number(candidate.duration) || 30);
  const prof = professionals.find((p) => p.id === candidate.professionalId);
  const chair = chairs.find((c) => c.id === candidate.chairId);
  const profName = prof?.short || prof?.name || 'Dentista';
  const patientName = (id) => patients?.find((p) => p.id === id)?.name?.split(' ')[0] || 'outro paciente';

  if (chair && chair.active === false) {
    issues.push({ type: 'chair_inactive', overridable: false, message: `${chair.name} está desativada.` });
  }

  appointments.forEach((a) => {
    if (a.id === candidate.id || a.date !== candidate.date || INACTIVE_STATUSES.has(a.status)) return;
    const [as, ae] = apptRange(a);
    if (!overlaps(s, e, as, ae)) return;
    if (a.professionalId === candidate.professionalId) {
      issues.push({
        type: 'dentist',
        overridable: true,
        refId: a.id,
        message: `${profName} já atende ${patientName(a.patientId)} das ${a.start} às ${minToTime(ae)}.`,
      });
    }
    if (resolveChairId(a, chairs) === candidate.chairId) {
      issues.push({
        type: 'chair',
        overridable: true,
        refId: a.id,
        message: `${chair?.name || 'Cadeira'} ocupada das ${a.start} às ${minToTime(ae)} (${patientName(a.patientId)}).`,
      });
    }
  });

  blocksOnDate(blocks, candidate.date).forEach((b) => {
    const [bs, be] = blockRange(b);
    if (!overlaps(s, e, bs, be)) return;
    const hits =
      b.scope === 'clinic' ||
      (b.scope === 'dentist' && b.professionalId === candidate.professionalId) ||
      (b.scope === 'chair' && b.chairId === candidate.chairId);
    if (!hits) return;
    const where = b.scope === 'clinic' ? 'Clínica' : b.scope === 'dentist' ? profName : chair?.name || 'Cadeira';
    issues.push({
      type: 'block',
      overridable: false,
      refId: b.id,
      message: `${where}: ${b.reason || 'bloqueio'} ${b.allDay ? '(dia inteiro)' : `(${b.start}–${b.end})`}.`,
    });
  });

  if (prof) {
    const wh = prof.workHours?.[weekday(candidate.date)];
    if (!wh) {
      issues.push({ type: 'hours', overridable: true, message: `${profName} não atende neste dia da semana.` });
    } else if (s < timeToMin(wh.start) || e > timeToMin(wh.end)) {
      issues.push({ type: 'hours', overridable: true, message: `Fora do expediente de ${profName} (${wh.start}–${wh.end}).` });
    } else if (prof.lunch && overlaps(s, e, timeToMin(prof.lunch.start), timeToMin(prof.lunch.end))) {
      issues.push({ type: 'hours', overridable: true, message: `Conflita com o intervalo de ${profName} (${prof.lunch.start}–${prof.lunch.end}).` });
    }
  }

  return issues;
}

/**
 * Avalia se o perfil pode salvar com as ocorrências encontradas.
 * @returns {{clean:boolean, needsOverride:boolean, blocking:Array}}
 */
export function evaluateIssues(issues, access) {
  const blocking = issues.filter((i) => {
    if (i.type === 'block') return !access.canOverrideBlocks;
    return !(i.overridable && access.canOverbook);
  });
  return { clean: issues.length === 0, needsOverride: issues.length > 0 && blocking.length === 0, blocking };
}

/** Lista horários livres (sem nenhuma ocorrência) para um dentista em uma data. */
export function findFreeSlots({ date, professionalId, duration = 30, preferredChairId, step = 15, ctx, limit = 12, notBefore = null }) {
  const prof = ctx.professionals.find((p) => p.id === professionalId);
  const wh = prof?.workHours?.[weekday(date)];
  if (!prof || !wh) return [];
  const chairOrder = [
    preferredChairId || prof.defaultChairId,
    ...ctx.chairs.filter((c) => c.active !== false).map((c) => c.id),
  ].filter((id, i, arr) => id && arr.indexOf(id) === i);

  const out = [];
  const startMin = Math.max(timeToMin(wh.start), notBefore ?? 0);
  for (let m = Math.ceil(startMin / step) * step; m + duration <= timeToMin(wh.end); m += step) {
    const start = minToTime(m);
    const chairId = chairOrder.find(
      (cid) => validateAppointment({ id: '__probe__', date, start, duration, professionalId, chairId: cid }, ctx).length === 0
    );
    if (chairId) out.push({ start, chairId });
    if (out.length >= limit) break;
  }
  return out;
}
