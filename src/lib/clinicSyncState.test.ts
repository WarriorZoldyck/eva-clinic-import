import { describe, it, expect, vi } from 'vitest';
import { ClinicSyncController, mergeClinicChanges, recoverLegacyClinic } from './clinicSyncState';
const clinic = (patients = []) => ({ patients, appointments: [], leads: [], surgicalGuides: [] });
function harness(initial) {
  let cloud = structuredClone(initial);
  let revision = cloud ? 'v1' : null;
  const read = vi.fn(async () => ({ data: structuredClone(cloud), revision }));
  const write = vi.fn(async (next, expected) => {
    if (expected !== revision) return { conflict: true };
    cloud = structuredClone(next);
    revision = `${revision || 'new'}+`;
    return { revision };
  });
  const controller = new ClinicSyncController({ read, write, apply: vi.fn(), status: vi.fn(), checkpoint: vi.fn() });
  return { controller, read, write, value: () => cloud, remote: (next) => { cloud = structuredClone(next); revision += '+'; } };
}
describe('sincronização da clínica', () => {
  it('não grava um cache vazio antes de concluir o carregamento', async () => {
    const cloud = clinic([{ id: 'patient', name: 'Paciente salvo' }]);
    const h = harness(cloud);
    await h.controller.start(clinic(), null, false);
    expect(h.write).not.toHaveBeenCalled();
    expect(h.controller.local.patients).toEqual(cloud.patients);
    h.controller.stop();
  });
  it('preserva CRM, agenda e planejamento no segundo dispositivo', async () => {
    const h = harness(null);
    const original = { ...clinic([{ id: 'p', name: 'Paciente' }]),
      leads: [{ id: 'l', stage: 'novo' }], chairs: [{ id: 'c', name: 'Cadeira 2' }],
      surgicalGuides: [{ id: 'g', patientId: 'p', toothNumber: 'planner', implants: [{ id: 'i' }] }] };
    await h.controller.start(original, null, false);
    const second = harness(h.value());
    await second.controller.start(clinic(), null, false);
    expect(second.controller.local).toEqual(original);
    h.controller.stop(); second.controller.stop();
  });
  it('preserva exclusões locais e alterações remotas em outros registros', () => {
    const base = clinic([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]);
    const local = clinic([{ id: 'b', name: 'B' }]);
    const remote = clinic([{ id: 'a', name: 'A' }, { id: 'b', name: 'B atualizado' }]);
    expect(mergeClinicChanges(base, local, remote).patients).toEqual([{ id: 'b', name: 'B atualizado' }]);
  });
  it('não ressuscita registros excluídos na outra máquina', () => {
    const base = clinic([{ id: 'a', name: 'A' }]);
    const local = { ...base, leads: [{ id: 'l' }] };
    expect(mergeClinicChanges(base, local, clinic()).patients).toEqual([]);
  });
  it('mescla campos distintos do mesmo paciente', () => {
    const base = clinic([{ id: 'a', name: 'A', phone: '1' }]);
    expect(mergeClinicChanges(base, clinic([{ id: 'a', name: 'A', phone: '2' }]),
      clinic([{ id: 'a', name: 'Novo', phone: '1' }])).patients).toEqual([{ id: 'a', name: 'Novo', phone: '2' }]);
  });
  it('uma falha de leitura não autoriza gravar dados vazios', async () => {
    const h = harness(clinic([{ id: 'a' }]));
    h.read.mockRejectedValueOnce(new Error('Sem internet'));
    await h.controller.start(clinic(), null, false);
    expect(h.write).not.toHaveBeenCalled();
    expect(h.controller.status).toHaveBeenLastCalledWith('error', 'Sem internet');
    await h.controller.refresh();
    expect(h.controller.local.patients).toEqual([{ id: 'a' }]);
    h.controller.stop();
  });
  it('reaplica alterações offline ao voltar, sem apagar as da outra máquina', async () => {
    const base = clinic([{ id: 'a', name: 'A' }]);
    const h = harness({ ...base, leads: [{ id: 'remote' }] });
    await h.controller.start(clinic([{ id: 'a', name: 'A corrigido' }]), base, true);
    expect(h.value()).toEqual({ ...clinic([{ id: 'a', name: 'A corrigido' }]), leads: [{ id: 'remote' }] });
    h.controller.stop();
  });
  it('recupera registros antigos sem perder registros locais ainda não enviados', () => {
    const local = clinic([{ id: 'local', name: 'Local' }]);
    const legacy = clinic([{ id: 'remote', name: 'Nuvem' }]);
    expect(recoverLegacyClinic(local, legacy).patients.map(p => p.id)).toEqual(['remote', 'local']);
  });
  it('recupera o cache antigo da primeira máquina mesmo se a segunda já criou a cópia na nuvem', async () => {
    const h = harness(clinic([{ id: 'remote', name: 'Atualizado' }]));
    await h.controller.start(clinic([{ id: 'local', name: 'Antigo local' }, { id: 'remote', name: 'Desatualizado' }]),
      null, false, null, true);
    expect(h.value().patients).toEqual([{ id: 'local', name: 'Antigo local' }, { id: 'remote', name: 'Atualizado' }]);
    h.controller.stop();
  });
  it('resolve corrida de gravação usando a nova versão sem apagar novos registros', async () => {
    const h = harness(clinic());
    await h.controller.start(clinic(), null, false);
    h.controller.setLocal(clinic([{ id: 'local' }]));
    h.write.mockImplementationOnce(async () => {
      h.remote(clinic([{ id: 'remote' }]));
      return { conflict: true };
    });
    await h.controller.refresh();
    expect(h.value().patients.map(p => p.id)).toEqual(['local', 'remote']);
    h.controller.stop();
  });
});
