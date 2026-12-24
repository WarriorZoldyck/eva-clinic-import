const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const records = (v) => Array.isArray(v) && v.every((item) => object(item) && typeof item.id === 'string');

// Apply only local changes since the last acknowledged cloud version.
// Unchanged fields inherit remote edits, including remote deletions.
export function mergeClinicChanges(base, local, remote) {
  if (equal(base, local)) return remote;
  if (equal(base, remote)) return local;
  if (records(base) && records(local) && records(remote)) {
    const b = new Map(base.map((v) => [v.id, v]));
    const l = new Map(local.map((v) => [v.id, v]));
    const r = new Map(remote.map((v) => [v.id, v]));
    const ids = [...new Set([...local.map((v) => v.id), ...remote.map((v) => v.id)])];
    return ids.flatMap((id) => {
      if (b.has(id) && !l.has(id)) return []; // local deletion
      if (b.has(id) && !r.has(id) && equal(b.get(id), l.get(id))) return []; // remote deletion
      const value = mergeClinicChanges(b.get(id), l.get(id), r.get(id));
      return value === undefined ? [] : [value];
    });
  }
  if (object(local) && object(remote) && (object(base) || base === undefined)) {
    const result = {};
    for (const key of new Set([...Object.keys(base || {}), ...Object.keys(local), ...Object.keys(remote)])) {
      const value = mergeClinicChanges(base?.[key], local[key], remote[key]);
      if (value !== undefined) result[key] = value;
    }
    return result;
  }
  return local;
}

// Initial recovery only: preserve existing local records alongside legacy cloud rows.
export function recoverLegacyClinic(local, legacy) {
  if (!legacy) return local;
  const result = { ...legacy, ...local };
  for (const key of Object.keys(legacy)) {
    if (records(legacy[key]) && records(local[key])) {
      const byId = new Map(legacy[key].map((v) => [v.id, v]));
      local[key].forEach((v) => byId.set(v.id, { ...byId.get(v.id), ...v }));
      result[key] = [...byId.values()];
    }
  }
  result.odontogram = mergeClinicChanges({}, local.odontogram || {}, legacy.odontogram || {});
  return result;
}

export class ClinicSyncController {
  constructor({ read, write, apply, status, checkpoint }) {
    Object.assign(this, { read, write, apply, status, checkpoint });
    this.base = null;
    this.revision = null;
    this.local = null;
    this.ready = false;
    this.stopped = false;
    this.running = false;
  }
  async start(local, savedBase, pending, legacy, untrackedCache = false) {
    this.local = local;
    this.base = pending ? savedBase : null;
    this.pendingRecovery = pending;
    this.legacy = legacy;
    this.untrackedCache = untrackedCache;
    return this.refresh();
  }
  setLocal(local) {
    this.local = local;
    if (!this.ready || this.stopped) return;
    this.checkpoint(this.base, !equal(this.base, local));
    if (!equal(this.base, local)) {
      this.status('saving');
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.refresh(), 700);
    }
  }
  async refresh() {
    if (this.stopped || this.running) return;
    this.running = true;
    try {
      this.status(this.ready ? 'saving' : 'loading');
      let latest = await this.read();
      if (this.stopped) return;
      if (!this.ready) {
        if (latest.data) {
          this.local = this.pendingRecovery
            ? mergeClinicChanges(this.base || {}, this.local, latest.data)
            : this.untrackedCache ? recoverLegacyClinic(latest.data, this.local) : latest.data;
        } else {
          const legacy = this.legacy ? await this.legacy() : null;
          if (this.stopped) return;
          this.local = recoverLegacyClinic(this.local, legacy);
        }
        this.base = latest.data;
        this.revision = latest.revision;
        this.ready = true;
        this.apply(this.local);
      }
      for (let attempt = 0; attempt < 5; attempt++) {
        const sendingLocal = this.local;
        const merged = this.base === null ? sendingLocal : mergeClinicChanges(this.base, sendingLocal, latest.data);
        if (equal(merged, latest.data)) {
          this.base = latest.data;
          this.revision = latest.revision;
          this.local = merged;
          this.apply(merged);
          break;
        }
        const result = await this.write(merged, latest.revision);
        if (this.stopped) return;
        if (result.conflict) {
          latest = await this.read();
          continue;
        }
        this.base = merged;
        this.revision = result.revision;
        this.local = mergeClinicChanges(sendingLocal, this.local, merged);
        this.apply(this.local);
        latest = { data: merged, revision: result.revision };
        if (equal(this.base, this.local)) break;
        if (attempt === 4) throw new Error('Alterações simultâneas. A sincronização será tentada novamente.');
      }
      const dirty = !equal(this.base, this.local);
      this.checkpoint(this.base, dirty);
      this.status(dirty ? 'saving' : 'synced');
      if (dirty) this.timer = setTimeout(() => this.refresh(), 1000);
    } catch (error) {
      if (!this.stopped) {
        this.checkpoint(this.base, true);
        this.status('error', error.message);
      }
    } finally {
      this.running = false;
    }
  }
  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
  }
}
