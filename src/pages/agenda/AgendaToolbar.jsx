import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Menu,
  Search,
  Settings,
  Inbox,
  Shield,
  Building2,
  X,
} from 'lucide-react';
import { VIEW_MODES } from '../../lib/agenda/constants';
import { AGENDA_ROLES } from '../../lib/agenda/permissions';

export default function AgendaToolbar({
  title,
  viewMode,
  onViewModeChange,
  onPrev,
  onNext,
  onToday,
  onToggleSidebar,
  search,
  onSearchChange,
  clinics = [],
  selectedClinicId = 'all',
  onSelectClinic,
  actor,
  onActorChange,
  professionals,
  patients,
  access,
  pendingCount,
  onOpenOps,
  onOpenSettings,
}) {
  const availableViews = Object.entries(VIEW_MODES).filter(
    ([key]) => key !== 'chairs' || access.canViewClinic
  );

  return (
    <header className="gcal-toolbar">
      {!access.isPatient && (
        <button
          type="button"
          className="gcal-icon-btn"
          onClick={onToggleSidebar}
          title="Mostrar/ocultar barra lateral da agenda"
        >
          <Menu size={19} />
        </button>
      )}

      <button type="button" className="gcal-today-btn" onClick={onToday}>
        Hoje
      </button>

      <div className="gcal-nav-arrows">
        <button type="button" className="gcal-icon-btn" onClick={onPrev} title="Período anterior">
          <ChevronLeft size={18} />
        </button>
        <button type="button" className="gcal-icon-btn" onClick={onNext} title="Próximo período">
          <ChevronRight size={18} />
        </button>
      </div>

      <h2 className="gcal-title">{title}</h2>

      {!access.isPatient && (
        <div className="gcal-search">
          <Search size={15} color="var(--text-3)" />
          <input
            type="text"
            placeholder="Buscar paciente, telefone, dentista..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="gcal-icon-btn"
              style={{ width: 22, height: 22 }}
              onClick={() => onSearchChange('')}
              title="Limpar busca"
            >
              <X size={13} />
            </button>
          )}
        </div>
      )}

      <div className="gcal-toolbar-right">
        {/* Filtro rápido por Clínica/Unidade quando há mais de uma clínica */}
        {!access.isPatient && clinics.length > 1 && (
          <div className="gcal-role-bar" title="Filtrar por Clínica / Unidade">
            <Building2 size={13} color="var(--brand)" />
            <select
              value={selectedClinicId}
              onChange={(e) => onSelectClinic?.(e.target.value)}
            >
              <option value="all">Todas as Clínicas ({clinics.length})</option>
              {clinics.map((cl) => (
                <option key={cl.id} value={cl.id}>
                  {cl.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Seletor de Perfil (RBAC) */}
        <div className="gcal-role-bar" title="Perfil de acesso ativo (RBAC)">
          <Shield size={13} color="var(--brand)" />
          <span className="faint">Perfil:</span>
          <select
            value={actor.role}
            onChange={(e) => {
              const role = e.target.value;
              onActorChange({
                role,
                professionalId: actor.professionalId || professionals[0]?.id || '',
                patientId: actor.patientId || patients[0]?.id || '',
              });
            }}
          >
            {Object.entries(AGENDA_ROLES).map(([key, cfg]) => (
              <option key={key} value={key}>
                {cfg.short}
              </option>
            ))}
          </select>

          {actor.role === 'dentist' && (
            <select
              value={actor.professionalId || ''}
              onChange={(e) => onActorChange({ ...actor, professionalId: e.target.value })}
              title="Dentista logado"
            >
              {professionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.short}
                </option>
              ))}
            </select>
          )}

          {actor.role === 'patient' && (
            <select
              value={actor.patientId || ''}
              onChange={(e) => onActorChange({ ...actor, patientId: e.target.value })}
              title="Paciente logado"
            >
              {patients.map((pt) => (
                <option key={pt.id} value={pt.id}>
                  {pt.name.split(' ').slice(0, 2).join(' ')}
                </option>
              ))}
            </select>
          )}
        </div>

        {!access.isPatient && (
          <div className="seg">
            {availableViews.map(([key, cfg]) => (
              <button
                key={key}
                type="button"
                className={viewMode === key ? 'on' : ''}
                onClick={() => onViewModeChange(key)}
                title={cfg.hint}
              >
                {cfg.label}
              </button>
            ))}
          </div>
        )}

        {access.canManageRequests && (
          <button
            type="button"
            className="gcal-icon-btn"
            onClick={onOpenOps}
            title="Recepção: solicitações de pacientes e lista de espera"
          >
            <Inbox size={18} />
            {pendingCount > 0 && <span className="gcal-badge-count">{pendingCount}</span>}
          </button>
        )}

        {access.canManageSettings && (
          <button
            type="button"
            className="btn btn-sm"
            style={{ gap: 6, padding: '6px 11px', fontSize: 12 }}
            onClick={() => onOpenSettings('clinics', false)}
            title="Cadastrar Clínicas, Cadeiras, Dentistas, Recepção e Permissões"
          >
            <Settings size={15} color="var(--brand)" />
            <span>Estrutura & Equipe</span>
          </button>
        )}
      </div>
    </header>
  );
}
