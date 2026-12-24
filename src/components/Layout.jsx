import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useApp } from '../store/AppContext';
import { useAuth } from '../store/AuthContext';
import {
  LayoutDashboard,
  Calendar,
  Users,
  FileSpreadsheet,
  DollarSign,
  Boxes,
  Sparkles,
  Kanban,
  Search,
  Bell,
  Sun,
  Moon,
  Menu,
  X,
  Plus,
  Stethoscope,
  ChevronRight,
  TrendingUp,
  AlertCircle,
  Clock,
  Layers,
  LogOut,
  ShieldCheck,
  Building,
  Target,
  RotateCcw,
  PanelLeftClose,
  PanelLeftOpen,
  HeartHandshake,
  BookOpen,
  MessageCircle,
  Settings,
} from 'lucide-react';
import { BRL, todayISO } from '../lib/utils';

export default function Layout({ children }) {
  const { state, dispatch, toast, theme, setTheme, toasts, syncStatus, retrySync } = useApp();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('eva-sidebar-collapsed') === 'true'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const { currentUser, logout } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('eva-sidebar-collapsed', String(next));
      return next;
    });
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Busca rápida global
  const searchResults = searchQuery.trim()
    ? state.patients.filter(
        (p) =>
          (p.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.cpf || '').includes(searchQuery) ||
          (p.phone || '').includes(searchQuery)
      )
    : [];

  // Permissões individuais de membros convidados da equipe (donos/admins têm acesso total)
  const canAccess = (permKey) => {
    if (!currentUser?.isTeamMember || !currentUser?.permissions) return true;
    return currentUser.permissions[permKey] !== false;
  };

  // Alertas dinâmicos para a central de notificações
  const lowStock = state.inventory.filter((i) => i.qty <= i.min);
  const todayAppts = state.appointments.filter(
    (a) => a.date === todayISO() && a.status !== 'cancelado'
  );
  const unreadChatCount = (state.crmConversations || []).reduce(
    (sum, c) => sum + (c.archived ? 0 : c.unread || 0),
    0
  );
  const unreadCrmNotifs = (state.crmNotifications || []).filter((n) => !n.read);

  return (
    <div className="app">
      {/* Sidebar de Navegação */}
      <aside className={`sidebar ${mobileOpen ? 'open ' : ''}${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="brand" style={{ position: 'relative' }}>
          <div className="brand-logo" title={sidebarCollapsed ? 'Eva Clinic' : undefined}>
            <Stethoscope size={22} color="#fff" />
          </div>
          <div className="brand-text">
            <div className="brand-name">
              Eva<span>Clinic</span>
            </div>
            <div className="brand-sub">Software Odontológico Pro</div>
          </div>
          <button
            type="button"
            className="sidebar-collapse-btn desktop-only"
            style={{ marginLeft: 'auto' }}
            onClick={toggleSidebar}
            title={sidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
            id="btn-collapse-sidebar"
          >
            {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
          <button
            className="btn btn-ghost btn-sm mobile-toggle"
            style={{ marginLeft: 'auto' }}
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <div className="nav-section">Clínico</div>
        <NavLink
          to="/"
          end
          title={sidebarCollapsed ? 'Dashboard' : undefined}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={() => setMobileOpen(false)}
        >
          <LayoutDashboard size={18} />
          <span>Dashboard</span>
        </NavLink>

        {canAccess('agenda_view') && (
        <NavLink
          to="/agenda"
          title={sidebarCollapsed ? 'Agenda' : undefined}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={() => setMobileOpen(false)}
        >
          <Calendar size={18} />
          <span>Agenda</span>
          {todayAppts.length > 0 && <span className="nav-badge">{todayAppts.length}</span>}
        </NavLink>
        )}

        {canAccess('patients') && (
        <NavLink
          to="/pacientes"
          title={sidebarCollapsed ? 'Pacientes & Prontuários' : undefined}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={() => setMobileOpen(false)}
        >
          <Users size={18} />
          <span>Pacientes & Prontuários</span>
        </NavLink>
        )}

        {canAccess('plans') && (
        <NavLink
          to="/tratamentos"
          title={sidebarCollapsed ? 'Planos & Orçamentos' : undefined}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={() => setMobileOpen(false)}
        >
          <FileSpreadsheet size={18} />
          <span>Planos & Orçamentos</span>
        </NavLink>
        )}

        {canAccess('patients') && (
        <NavLink
          to="/guia-cirurgico"
          title={sidebarCollapsed ? 'Guia Cirúrgico 3D' : undefined}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={() => setMobileOpen(false)}
        >
          <Target size={18} />
          <span>Guia Cirúrgico</span>
          <span style={{ fontSize: 9, padding: '2px 5px', borderRadius: 4, background: 'rgba(13,148,136,0.15)', color: '#0d9488', fontWeight: 700, letterSpacing: '0.03em', marginLeft: 'auto', flexShrink: 0 }}>3D</span>
        </NavLink>
        )}

        <div className="nav-section">Gestão</div>
        {canAccess('crm_chat') && (
        <NavLink
          to="/pipeline"
          title={sidebarCollapsed ? 'Pipeline (CRM)' : undefined}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={() => setMobileOpen(false)}
        >
          <Kanban size={18} />
          <span>Pipeline (CRM)</span>
          {unreadChatCount > 0 && (
            <span
              className="nav-badge"
              style={{ background: '#25d366', color: '#fff' }}
              title={`${unreadChatCount} mensagens não lidas no Chat WhatsApp`}
            >
              {unreadChatCount}
            </span>
          )}
        </NavLink>
        )}

        {canAccess('indica_mais') && (
        <NavLink
          to="/indica-mais"
          title={sidebarCollapsed ? 'Indica+' : undefined}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={() => setMobileOpen(false)}
        >
          <HeartHandshake size={18} />
          <span>Indica+</span>
          <span style={{ fontSize: 9, padding: '2px 5px', borderRadius: 4, background: 'rgba(184,219,137,0.2)', color: '#65a30d', fontWeight: 700, letterSpacing: '0.03em', marginLeft: 'auto', flexShrink: 0 }}>+</span>
        </NavLink>
        )}

        {canAccess('financial') && (
        <NavLink
          to="/financeiro"
          title={sidebarCollapsed ? 'Financeiro' : undefined}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={() => setMobileOpen(false)}
        >
          <DollarSign size={18} />
          <span>Financeiro</span>
        </NavLink>
        )}

        {canAccess('inventory') && (
        <NavLink
          to="/estoque"
          title={sidebarCollapsed ? 'Estoque de Materiais' : undefined}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={() => setMobileOpen(false)}
        >
          <Boxes size={18} />
          <span>Estoque de Materiais</span>
          {lowStock.length > 0 && (
            <span
              className="nav-badge"
              style={{ background: 'var(--danger)', color: '#fff' }}
              title="Itens abaixo do estoque mínimo"
            >
              {lowStock.length}
            </span>
          )}
        </NavLink>
        )}

        <NavLink
          to="/assistente-eva"
          title={sidebarCollapsed ? 'Assistente EVA AI' : undefined}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={() => setMobileOpen(false)}
        >
          <Sparkles size={18} />
          <span>Assistente EVA AI</span>
        </NavLink>

        <NavLink
          to="/docs"
          title={sidebarCollapsed ? 'Documentação' : undefined}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={() => setMobileOpen(false)}
        >
          <BookOpen size={18} />
          <span>Documentação</span>
        </NavLink>

        {canAccess('settings') && (
        <NavLink
          to="/configuracoes"
          title={sidebarCollapsed ? 'Configurações' : undefined}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={() => setMobileOpen(false)}
        >
          <Settings size={18} />
          <span>Configurações</span>
        </NavLink>
        )}

        {/* Rodapé da Sidebar: Destaque IA */}
        <div className="sidebar-footer">
          <div
            className="eva-card"
            style={{ cursor: 'pointer' }}
            onClick={() => navigate('/assistente-eva')}
          >
            <h4>
              <Sparkles size={15} color="var(--brand)" />
              EVA Insights
            </h4>
            <p>
              {lowStock.length > 0
                ? `${lowStock.length} materiais com estoque crítico. Reposição sugerida.`
                : '3 orçamentos aguardando fechamento esta semana.'}
            </p>
            <span className="badge b-brand small" style={{ fontWeight: 800 }}>
              Ver Sugestões IA →
            </span>
          </div>
        </div>
      </aside>

      {/* Área Central */}
      <div className="main">
        {/* Topbar */}
        <header className="topbar">
          <button
            className="icon-btn mobile-toggle"
            onClick={() => setMobileOpen(true)}
            id="btn-mobile-menu"
          >
            <Menu size={20} />
          </button>
          {sidebarCollapsed && (
            <button
              className="icon-btn desktop-only"
              onClick={toggleSidebar}
              title="Expandir menu lateral"
              style={{ marginRight: 6 }}
            >
              <PanelLeftOpen size={18} />
            </button>
          )}

          {/* Busca Global */}
          <div className="search" onClick={() => setSearchOpen(true)}>
            <Search size={16} />
            <input
              type="text"
              placeholder="Buscar paciente por nome, CPF ou telefone..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              id="global-search-input"
            />
            <span className="kbd">Ctrl+K</span>
          </div>

          <div className="topbar-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={retrySync}
              title={syncStatus.message || 'Atualizar os dados da clínica'}
              aria-label="Atualizar sincronização">
              <span role="status" style={{ fontSize: 12, color: syncStatus.phase === 'error' ? 'var(--danger)' : 'var(--text-2)' }}>
                {({ synced: 'Salvo na nuvem', saving: 'Sincronizando…', loading: 'Carregando da nuvem…',
                  error: 'Sincronização pendente', demo: 'Demonstração local', local: 'Somente nesta máquina' })[syncStatus.phase]}
              </span>
            </button>
            {/* Alternar Tema */}
            <button
              className="icon-btn"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title={`Alternar para tema ${theme === 'dark' ? 'Claro' : 'Escuro'}`}
              id="btn-toggle-theme"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {/* Notificações */}
            <div style={{ position: 'relative' }}>
              <button
                className="icon-btn"
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                id="btn-notifications"
              >
                <Bell size={18} />
                {(lowStock.length > 0 || todayAppts.length > 0 || unreadCrmNotifs.length > 0) && (
                  <span className="dot" />
                )}
              </button>

              {notificationsOpen && (
                <>
                  <div
                    style={{ position: 'fixed', inset: 0, zIndex: 1001 }}
                    onClick={() => setNotificationsOpen(false)}
                  />
                  <div
                    className="card"
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: 50,
                      width: 320,
                      zIndex: 1002,
                      padding: 16,
                      background: 'var(--surface-solid)',
                      boxShadow: '0 20px 40px -10px rgba(0, 0, 0, 0.4), 0 0 15px rgba(0, 0, 0, 0.15)',
                    }}
                  >
                    <div className="card-head" style={{ marginBottom: 12 }}>
                      <h3>Notificações Clínicas</h3>
                      <button
                        className="btn btn-ghost btn-xs"
                        onClick={() => setNotificationsOpen(false)}
                      >
                        <X size={14} />
                      </button>
                    </div>

                    <div className="col" style={{ gap: 8, maxHeight: 300, overflowY: 'auto' }}>
                      {unreadCrmNotifs.map((n) => (
                        <div
                          key={n.id}
                          className="list-item clickable"
                          style={{
                            background: 'rgba(37, 211, 102, 0.1)',
                            border: '1px solid rgba(37, 211, 102, 0.25)',
                            padding: 8,
                            cursor: 'pointer',
                          }}
                          onClick={() => {
                            dispatch({ type: 'CRM_NOTIFICATIONS_READ', id: n.id });
                            setNotificationsOpen(false);
                            navigate(
                              n.conversationId
                                ? `/pipeline?tab=chat&conv=${n.conversationId}`
                                : '/pipeline?tab=chat'
                            );
                          }}
                        >
                          <MessageCircle size={16} color="#25d366" style={{ flexShrink: 0 }} />
                          <div style={{ fontSize: 12 }}>
                            <b>{n.title}</b>
                            <div className="faint" style={{ marginTop: 2 }}>
                              {String(n.text || '').slice(0, 70)}
                            </div>
                          </div>
                        </div>
                      ))}

                      {lowStock.map((item) => (
                        <div
                          key={item.id}
                          className="list-item"
                          style={{ background: 'var(--surface-2)', padding: 8 }}
                        >
                          <AlertCircle size={16} color="var(--danger)" />
                          <div style={{ fontSize: 12 }}>
                            <b>Estoque Baixo:</b> {item.name} ({item.qty} {item.unit})
                          </div>
                        </div>
                      ))}

                      <div
                        className="list-item"
                        style={{ background: 'var(--surface-2)', padding: 8 }}
                      >
                        <Clock size={16} color="var(--brand)" />
                        <div style={{ fontSize: 12 }}>
                          <b>Hoje:</b> {todayAppts.length} consultas agendadas nas 4 cadeiras.
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Chip do Usuário Logado & Menu */}
            <div style={{ position: 'relative', zIndex: 1001 }}>
              <div
                className="user-chip"
                style={{ cursor: 'pointer' }}
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                id="user-chip-menu"
              >
                <div
                  className="avatar"
                  style={{ background: 'linear-gradient(135deg,#2ee6c5,#7c5cff)' }}
                >
                  {currentUser?.avatar || 'EM'}
                </div>
                <div>
                  <b>{currentUser?.name || 'Dra. Eva Martins'}</b>
                  <small>{currentUser?.cro || 'CRO-SP 98.231'} · {currentUser?.clinicName ? currentUser.clinicName.slice(0, 18) + '...' : 'Gestora'}</small>
                </div>
              </div>

              {userMenuOpen && (
                <>
                  <div
                    style={{ position: 'fixed', inset: 0, zIndex: 1001 }}
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div
                    className="card"
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: 52,
                      width: 290,
                      zIndex: 1002,
                      padding: 18,
                      background: 'var(--surface-solid)',
                      border: '1px solid var(--border)',
                      boxShadow: '0 20px 45px -10px rgba(0, 0, 0, 0.45), 0 0 20px rgba(0, 0, 0, 0.2)',
                    }}
                  >
                    <div style={{ marginBottom: 14, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
                      <b style={{ fontSize: 14, display: 'block', color: 'var(--text)' }}>{currentUser?.name}</b>
                      <div className="small faint" style={{ marginTop: 2 }}>{currentUser?.email}</div>
                      <div className="small faint">{currentUser?.clinicName}</div>
                      {currentUser?.isDemo ? (
                        <span className="badge b-warn small mt" style={{ marginTop: 8, display: 'inline-flex' }}>
                          Modo Demonstração
                        </span>
                      ) : (
                        <span className="badge b-ok small mt" style={{ marginTop: 8, display: 'inline-flex' }}>
                          <ShieldCheck size={12} /> Conta Exclusiva Conectada
                        </span>
                      )}
                    </div>

                    <div className="col" style={{ gap: 6 }}>
                      {!currentUser?.isDemo && (
                        <button
                          className="btn btn-sm btn-ghost row"
                          style={{
                            width: '100%',
                            justifyContent: 'flex-start',
                            color: 'var(--text)',
                            padding: '10px 12px',
                            cursor: 'pointer',
                            borderRadius: 8,
                            fontSize: 12.5,
                          }}
                          onClick={() => {
                            setUserMenuOpen(false);
                            if (window.confirm('Deseja zerar os dados da sua clínica e restaurar o estado original limpo? Todos os dados adicionados serão resetados.')) {
                              dispatch({ type: 'RESET_TO_CLEAN', user: currentUser });
                              toast('Clínica restaurada para o estado original limpo!');
                            }
                          }}
                        >
                          <RotateCcw size={15} /> Restaurar Clínica Limpa
                        </button>
                      )}
                      <button
                        className="btn btn-sm btn-ghost row"
                        style={{
                          width: '100%',
                          justifyContent: 'flex-start',
                          color: 'var(--danger)',
                          padding: '10px 12px',
                          cursor: 'pointer',
                          borderRadius: 8,
                        }}
                        onClick={() => {
                          setUserMenuOpen(false);
                          handleLogout();
                        }}
                        id="btn-logout"
                      >
                        <LogOut size={15} /> Sair da Conta (Logout)
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Modal de Busca Rápida Aberta */}
        {searchOpen && searchQuery.trim() && (
          <div
            className="modal-backdrop"
            onClick={() => setSearchOpen(false)}
            style={{ zIndex: 120 }}
          >
            <div
              className="modal"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: 600, padding: 20 }}
            >
              <div className="card-head">
                <h3>Resultados para "{searchQuery}"</h3>
                <button className="btn btn-ghost btn-xs" onClick={() => setSearchOpen(false)}>
                  <X size={16} />
                </button>
              </div>

              <div className="col" style={{ gap: 8, marginTop: 10 }}>
                {searchResults.length === 0 ? (
                  <p className="empty">Nenhum paciente encontrado com esse termo.</p>
                ) : (
                  searchResults.map((pt) => (
                    <div
                      key={pt.id}
                      className="list-item row between"
                      style={{ cursor: 'pointer', background: 'var(--surface-2)' }}
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                        navigate(`/pacientes/${pt.id}`);
                      }}
                    >
                      <div className="row">
                        <div className="avatar sm" style={{ background: pt.color }}>
                          {pt.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <b>{pt.name}</b>
                          <div className="small faint">
                            CPF: {pt.cpf} · Tel: {pt.phone} · Convênio: {pt.insurance}
                          </div>
                        </div>
                      </div>
                      <ChevronRight size={16} color="var(--brand)" />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Conteúdo Principal com Scroll */}
        <main className="content">
          {syncStatus.phase === 'error' && (
            <div role="alert" className="card" style={{ marginBottom: 16, padding: 14, borderColor: 'var(--danger)' }}>
              <b>Os dados ainda não foram sincronizados.</b>
              <p className="small" style={{ margin: '8px 0' }}>{syncStatus.message}</p>
              <button type="button" className="btn btn-sm btn-ghost" onClick={retrySync}>Tentar novamente</button>
            </div>
          )}
          {syncStatus.phase === 'loading'
            ? <p role="status">Carregando os dados da sua clínica…</p>
            : children}
        </main>
      </div>

      {/* Botão Flutuante EVA Assistant */}
      <button
        className="fab-eva"
        onClick={() => navigate('/assistente-eva')}
        title="Conversar com a EVA AI"
        id="fab-eva-ai"
      >
        <Sparkles size={24} />
      </button>

      {/* Toasts Flutuantes */}
      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <div className="t-ic">
              <Sparkles size={16} />
            </div>
            <span>{t.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
