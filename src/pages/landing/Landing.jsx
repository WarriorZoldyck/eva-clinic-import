import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Stethoscope,
  CalendarDays,
  FileText,
  Smile,
  Box,
  Kanban,
  Wallet,
  Package,
  Sparkles,
  ArrowRight,
  MessageCircle,
  HeartHandshake,
  ShieldCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Users,
  Building2,
  UserCheck,
  KeyRound,
} from 'lucide-react';
import './landing.css';

const FEATURES = [
  {
    icon: CalendarDays,
    title: 'Agenda estilo Google Calendar',
    text: 'Agendas individuais por dentista e visão geral por clínica e cadeiras, com trava automática de conflito duplo e encaixes auditáveis.',
  },
  {
    icon: MessageCircle,
    title: 'CRM Kanban & Chat WhatsApp Web',
    text: 'Funil odontológico de 7 etapas com chat estilo WhatsApp Web, respostas rápidas, notas internas, alertas sonoros e preparação para API Oficial da Meta.',
  },
  {
    icon: HeartHandshake,
    title: 'Programa Indica+ Integrado',
    text: 'Rastreie de quem veio cada indicação direto no lead, acompanhe o fechamento e controle automaticamente a bonificação dos pacientes indicadores.',
  },
  {
    icon: FileText,
    title: 'Prontuário & Ficha Clínica',
    text: 'Cadastro completo com prestador responsável, origem de anúncio, endereço com CEP, filiação automática para menores, anamnese e evoluções.',
  },
  {
    icon: Smile,
    title: 'Odontograma 2D & 3D + Guia Cirúrgico',
    text: 'Marque procedimentos dente a dente, visualize em 3D e planeje implantes sobre tomografia (CBCT) e escaneamento intraoral.',
  },
  {
    icon: Wallet,
    title: 'Precificação Eva OS & Financeiro',
    text: 'Puxe a precificação de qualquer contexto da sua conta Eva OS direto para o Odontograma e Orçamentos, com fluxo de caixa e parcelas automáticas.',
  },
  {
    icon: Package,
    title: 'Controle de Estoque Inteligente',
    text: 'Baixa automática de materiais conforme procedimentos realizados e alertas de reposição antes de faltar no consultório.',
  },
  {
    icon: Sparkles,
    title: 'Assistente EVA AI',
    text: 'Inteligência artificial voltada para a rotina odontológica: apoio em resumos, insights de conversão e organização da clínica.',
  },
];

const ROLES = [
  {
    icon: Building2,
    title: 'Gestor / Dono da Clínica',
    items: [
      'Gerencia múltiplas unidades e cadeiras em uma única conta',
      'Puxa tabelas de precificação direto do Eva OS',
      'Convida dentistas e recepção com Código da Clínica',
      'Acompanha receita digital, conversão e financeiro',
    ],
  },
  {
    icon: Stethoscope,
    title: 'Cirurgião-Dentista',
    items: [
      'Agenda individual com seus horários, folgas e bloqueios',
      'Odontograma 2D/3D, planos de tratamento e guia cirúrgico',
      'Prontuário completo, anamnese e evolução em 1 clique',
      'Visão clara da fila de pacientes que chegaram na recepção',
    ],
  },
  {
    icon: UserCheck,
    title: 'Time de Recepção',
    items: [
      'Agendamento rápido na agenda de qualquer dentista liberado',
      'Atendimento no Chat WhatsApp integrado ao Kanban de leads',
      'Alertas automáticos para concluir pré-cadastros na chegada',
      'Confirmação de presença, encaixes e lista de espera',
    ],
  },
  {
    icon: Users,
    title: 'Paciente & Indica+',
    items: [
      'Visualiza apenas os próprios agendamentos e confirma presença',
      'Solicita horários disponíveis dentro das regras da clínica',
      'Indica amigos e familiares pelo programa Indica+',
      'Acompanha bônus liberados conforme fechamentos',
    ],
  },
];

const FAQS = [
  {
    q: 'Já sou assinante do Eva OS. Preciso pagar algo a mais pelo Eva Clinic?',
    a: 'Não! O Eva Clinic está incluso gratuitamente para todos os assinantes ativos do ecossistema Eva OS. Basta clicar em "Ativar minha conta" usando o e-mail da sua conta Eva OS.',
  },
  {
    q: 'Minha clínica tem várias cadeiras ou mais de uma unidade. O sistema suporta?',
    a: 'Sim. Você cadastra quantas clínicas/unidades quiser, vincula 1 ou mais cadeiras em cada unidade e cria agendas individuais para cada dentista, com validação automática de conflito duplo (dentista + cadeira).',
  },
  {
    q: 'Como minha recepcionista ou dentista parceiro acessa a mesma clínica?',
    a: 'Dentro de Agenda → Equipe & Recepção, o gestor gera um convite com o cargo exato (Recepção, Dentista ou Gestor) e envia o link com o Código da Clínica. O membro ativa o acesso em "Membro da Equipe" e já entra compartilhando os dados da clínica com as permissões do cargo.',
  },
  {
    q: 'Consigo puxar minha precificação do Eva OS para os orçamentos?',
    a: 'Sim! Em Planos & Orçamentos ou Configurações → Tratamentos & Precificação, o sistema consulta os contextos de precificação da sua conta Eva OS e pergunta de qual contexto você deseja puxar os valores para o Odontograma e Orçamentos.',
  },
  {
    q: 'Como funciona o Chat WhatsApp integrado ao CRM?',
    a: 'O CRM possui uma aba de chat inspirada no WhatsApp Web com lista de conversas, filtros, respostas rápidas cadastráveis, notas internas e alertas sonoros, pronta para conexão do número pela API Oficial do WhatsApp (Meta Cloud API) nas Configurações.',
  },
];

export default function Landing() {
  const [previewTab, setPreviewTab] = useState('agenda'); // agenda | crm | odonto
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="lp">
      {/* Barra de Navegação Superior */}
      <div className="lp-nav-bar">
        <div className="lp-wrap lp-nav">
          <Link to="/" className="lp-logo">
            <i>
              <Stethoscope size={20} color="#070b16" strokeWidth={2.4} />
            </i>
            Eva<span>Clinic</span>
          </Link>

          <div className="lp-nav-links">
            <a href="#modulos">Módulos</a>
            <a href="#como-funciona">Como funciona</a>
            <a href="#perfis">Para sua equipe</a>
            <a href="#faq">Dúvidas</a>
          </div>

          <div className="lp-nav-actions">
            <Link to="/login" className="lp-btn lp-btn-ghost lp-btn-sm">
              Entrar
            </Link>
            <Link to="/cadastro" className="lp-btn lp-btn-primary lp-btn-sm">
              Ativar conta <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>

      <div className="lp-wrap">
        {/* HERO */}
        <header className="lp-hero">
          <span className="lp-pill">
            <Sparkles size={13} /> Incluso gratuitamente para assinantes Eva OS
          </span>
          <h1>
            Sua clínica odontológica <span>inteira em um só lugar</span>
          </h1>
          <p className="lp-hero-sub">
            Agenda por dentista e cadeira, CRM Kanban com Chat WhatsApp, programa Indica+, prontuário completo, odontograma 3D, guia cirúrgico e precificação sincronizada do Eva OS.
          </p>
          <div className="lp-ctas">
            <Link to="/cadastro" className="lp-btn lp-btn-primary">
              Ativar minha clínica <ArrowRight size={16} />
            </Link>
            <Link to="/cadastro?modo=equipe" className="lp-btn lp-btn-ghost">
              <KeyRound size={15} /> Tenho código da clínica
            </Link>
            <Link to="/login" className="lp-btn lp-btn-ghost">
              Já tenho conta
            </Link>
          </div>
          <div className="lp-hero-note">
            Sem instalação · 100% em nuvem · Sua conta começa limpa e pronta para uso real
          </div>

          {/* PREVIEW INTERATIVO DO SISTEMA */}
          <div className="lp-preview-wrap">
            <div className="lp-preview-bar">
              <div className="lp-dots">
                <span />
                <span />
                <span />
              </div>
              <div className="lp-preview-tabs">
                <button
                  type="button"
                  className={`lp-preview-tab ${previewTab === 'agenda' ? 'active' : ''}`}
                  onClick={() => setPreviewTab('agenda')}
                >
                  <CalendarDays size={13} /> Agenda & Cadeiras
                </button>
                <button
                  type="button"
                  className={`lp-preview-tab ${previewTab === 'crm' ? 'active' : ''}`}
                  onClick={() => setPreviewTab('crm')}
                >
                  <MessageCircle size={13} /> CRM & Chat WhatsApp
                </button>
                <button
                  type="button"
                  className={`lp-preview-tab ${previewTab === 'odonto' ? 'active' : ''}`}
                  onClick={() => setPreviewTab('odonto')}
                >
                  <Smile size={13} /> Odontograma & Precificação
                </button>
              </div>
              <span className="lp-mock-tag">Prévia interativa</span>
            </div>

            {previewTab === 'agenda' && (
              <div className="lp-preview-body">
                <div className="lp-mock-box">
                  <div className="lp-mock-head">
                    <span>Agenda do Dia — Dra. Eva Martins · Consultório 1</span>
                    <span className="lp-mock-tag">Sem conflitos</span>
                  </div>
                  <div className="lp-mock-row" style={{ borderLeftColor: '#2ee6c5' }}>
                    <div>
                      <b>09:00 · Mariana Costa</b>
                      <small>Avaliação de Lentes · Cadeira 1 · Confirmado</small>
                    </div>
                    <span className="lp-mock-tag">Na recepção</span>
                  </div>
                  <div className="lp-mock-row" style={{ borderLeftColor: '#8b5cf6' }}>
                    <div>
                      <b>10:30 · Rafael Monteiro</b>
                      <small>Planejamento de Implante · Cadeira 2 · Indica+</small>
                    </div>
                    <span className="lp-mock-tag" style={{ background: 'rgba(139,92,246,0.18)', color: '#c4b5fd' }}>
                      Confirmado
                    </span>
                  </div>
                  <div className="lp-mock-row" style={{ borderLeftColor: '#f59e0b' }}>
                    <div>
                      <b>14:00 · Juliana Prado</b>
                      <small>Pré-cadastro rápido Agenda · Concluir Ficha na chegada</small>
                    </div>
                    <span className="lp-mock-tag" style={{ background: 'rgba(245,158,11,0.18)', color: '#fcd34d' }}>
                      Pré-cadastro
                    </span>
                  </div>
                </div>

                <div className="lp-mock-box">
                  <div className="lp-mock-head">
                    <span>Operação em Tempo Real</span>
                    <ShieldCheck size={15} color="#2ee6c5" />
                  </div>
                  <div className="lp-mock-kpis">
                    <div className="lp-mock-kpi">
                      <span>Dentistas ativos</span>
                      <strong>4 agendas</strong>
                    </div>
                    <div className="lp-mock-kpi">
                      <span>Cadeiras livres</span>
                      <strong style={{ color: '#2ee6c5' }}>2 agora</strong>
                    </div>
                    <div className="lp-mock-kpi">
                      <span>Conflito duplo</span>
                      <strong style={{ color: '#34d399' }}>Protegido</strong>
                    </div>
                    <div className="lp-mock-kpi">
                      <span>Perfis RBAC</span>
                      <strong>4 níveis</strong>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {previewTab === 'crm' && (
              <div className="lp-preview-body">
                <div className="lp-mock-box">
                  <div className="lp-mock-head">
                    <span>Chat WhatsApp Web — Juliana Prado</span>
                    <span className="lp-mock-tag" style={{ background: 'rgba(37,211,102,0.18)', color: '#4ade80' }}>
                      2 não lidas
                    </span>
                  </div>
                  <div className="lp-mock-row" style={{ borderLeftColor: '#60a5fa' }}>
                    <div>
                      <b>Juliana Prado (Instagram Ads)</b>
                      <small>&ldquo;Oi! Vi o anúncio de lentes de contato dental. Vocês parcelam?&rdquo;</small>
                    </div>
                  </div>
                  <div className="lp-mock-row" style={{ borderLeftColor: '#25d366' }}>
                    <div>
                      <b>Recepção (Resposta rápida /avaliacao)</b>
                      <small>&ldquo;Olá, Juliana! Tenho horários disponíveis esta semana. Prefere manhã ou tarde?&rdquo;</small>
                    </div>
                  </div>
                </div>

                <div className="lp-mock-box">
                  <div className="lp-mock-head">
                    <span>Funil Kanban & Receita Digital</span>
                    <Kanban size={15} color="#2ee6c5" />
                  </div>
                  <div className="lp-mock-kpis">
                    <div className="lp-mock-kpi">
                      <span>No funil</span>
                      <strong>R$ 29.200</strong>
                    </div>
                    <div className="lp-mock-kpi">
                      <span>Receita Digital</span>
                      <strong style={{ color: '#38bdf8' }}>R$ 13.800</strong>
                    </div>
                    <div className="lp-mock-kpi">
                      <span>Indica+</span>
                      <strong style={{ color: '#a3e635' }}>2 bônus</strong>
                    </div>
                    <div className="lp-mock-kpi">
                      <span>Conversão</span>
                      <strong style={{ color: '#34d399' }}>38%</strong>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {previewTab === 'odonto' && (
              <div className="lp-preview-body">
                <div className="lp-mock-box">
                  <div className="lp-mock-head">
                    <span>Precificação Sincronizada — Eva OS</span>
                    <span className="lp-mock-tag">Contexto: Particular</span>
                  </div>
                  <div className="lp-mock-row" style={{ borderLeftColor: '#2ee6c5' }}>
                    <div>
                      <b>Dente 16 · Restauração em Resina (O, M)</b>
                      <small>Preço puxado automaticamente do contexto ativo no Eva OS</small>
                    </div>
                    <b>R$ 320,00</b>
                  </div>
                  <div className="lp-mock-row" style={{ borderLeftColor: '#7c5cff' }}>
                    <div>
                      <b>Dente 21 · Faceta em Porcelana</b>
                      <small>Adicionado ao orçamento com baixa automática de materiais</small>
                    </div>
                    <b>R$ 2.400,00</b>
                  </div>
                </div>

                <div className="lp-mock-box">
                  <div className="lp-mock-head">
                    <span>Planejamento Clínico 3D</span>
                    <Box size={15} color="#2ee6c5" />
                  </div>
                  <div className="lp-mock-kpis">
                    <div className="lp-mock-kpi">
                      <span>Odontograma</span>
                      <strong>2D + 3D</strong>
                    </div>
                    <div className="lp-mock-kpi">
                      <span>Guia Cirúrgico</span>
                      <strong style={{ color: '#2ee6c5' }}>CBCT + STL</strong>
                    </div>
                    <div className="lp-mock-kpi">
                      <span>Orçamentos</span>
                      <strong>1 clique</strong>
                    </div>
                    <div className="lp-mock-kpi">
                      <span>Financeiro</span>
                      <strong style={{ color: '#34d399' }}>Integrado</strong>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* FAIXA DE DESTAQUES */}
        <section className="lp-metrics">
          <div className="lp-metric">
            <strong>Multi-clínicas</strong>
            <span>Unidades, cadeiras e agendas por dentista</span>
          </div>
          <div className="lp-metric">
            <strong>CRM + WhatsApp</strong>
            <span>Kanban de leads com chat integrado</span>
          </div>
          <div className="lp-metric">
            <strong>Eva OS Sync</strong>
            <span>Precificação por contexto no odontograma</span>
          </div>
          <div className="lp-metric">
            <strong>100% Nuvem</strong>
            <span>Acesso simultâneo para toda a equipe</span>
          </div>
        </section>

        {/* MÓDULOS */}
        <section id="modulos" className="lp-section">
          <div className="lp-eyebrow">Ecossistema Completo</div>
          <h2 className="lp-h2">Tudo o que sua clínica precisa no dia a dia</h2>
          <p className="lp-sub">
            Do primeiro contato no WhatsApp até o planejamento 3D de implantes, orçamento aprovado e controle de indicações.
          </p>
          <div className="lp-grid">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div className="lp-card" key={title}>
                <div className="lp-card-icon">
                  <Icon size={22} />
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* COMO FUNCIONA */}
        <section id="como-funciona" className="lp-section">
          <div className="lp-eyebrow">Comece em Minutos</div>
          <h2 className="lp-h2">Como funciona na prática</h2>
          <p className="lp-sub">
            Sem migrações complexas: em três passos sua clínica já está organizada e atendendo.
          </p>
          <div className="lp-steps">
            <div className="lp-step">
              <div className="lp-step-num">1</div>
              <h3>Ative com sua conta Eva OS</h3>
              <p>
                Confirme seu e-mail de assinante Eva OS e receba um ambiente limpo e exclusivo para sua clínica, com suas tabelas de precificação prontas para puxar.
              </p>
            </div>
            <div className="lp-step">
              <div className="lp-step-num">2</div>
              <h3>Cadastre cadeiras e convide a equipe</h3>
              <p>
                Configure suas unidades, consultórios e dentistas. Envie o Código da Clínica para sua recepção entrar com o cargo e as permissões certas.
              </p>
            </div>
            <div className="lp-step">
              <div className="lp-step-num">3</div>
              <h3>Converta leads em pacientes fiéis</h3>
              <p>
                Atenda no Chat WhatsApp, agende avaliações sem conflito de horário, gere orçamentos pelo Odontograma e multiplique indicações com o Indica+.
              </p>
            </div>
          </div>
        </section>

        {/* PERFIS DA EQUIPE (RBAC) */}
        <section id="perfis" className="lp-section">
          <div className="lp-eyebrow">Permissões Sob Medida</div>
          <h2 className="lp-h2">Pensado para cada perfil da clínica</h2>
          <p className="lp-sub">
            Cada membro da equipe enxerga exatamente o que precisa para trabalhar rápido e com segurança.
          </p>
          <div className="lp-roles">
            {ROLES.map(({ icon: Icon, title, items }) => (
              <div className="lp-role-card" key={title}>
                <h3>
                  <Icon size={18} color="#2ee6c5" /> {title}
                </h3>
                <ul>
                  {items.map((item) => (
                    <li key={item}>
                      <CheckCircle2 size={14} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="lp-section">
          <div className="lp-eyebrow">Perguntas Frequentes</div>
          <h2 className="lp-h2">Tire suas dúvidas</h2>
          <p className="lp-sub">
            Tudo o que gestores, dentistas e recepcionistas costumam perguntar antes de começar.
          </p>
          <div className="lp-faq">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div className="lp-faq-item" key={item.q}>
                  <button
                    type="button"
                    className="lp-faq-q"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    {isOpen ? <ChevronUp size={18} color="#2ee6c5" /> : <ChevronDown size={18} color="#94a3b8" />}
                  </button>
                  {isOpen && <div className="lp-faq-a">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </section>

        {/* CTA FINAL */}
        <section className="lp-final">
          <h2>Pronto para modernizar sua clínica odontológica?</h2>
          <p>
            Se você já é assinante do Eva OS, seu acesso ao Eva Clinic está liberado gratuitamente. Ative agora ou entre com o Código da Clínica enviado pelo gestor.
          </p>
          <div className="lp-ctas">
            <Link to="/cadastro" className="lp-btn lp-btn-primary">
              Ativar minha conta agora <ArrowRight size={16} />
            </Link>
            <Link to="/cadastro?modo=equipe" className="lp-btn lp-btn-ghost">
              <KeyRound size={15} /> Entrar como membro da equipe
            </Link>
          </div>
        </section>
      </div>

      {/* RODAPÉ */}
      <footer className="lp-foot">
        <div className="lp-wrap lp-foot-inner">
          <div>
            © {new Date().getFullYear()} <b>Eva Clinic</b> · Gestão odontológica inteligente do ecossistema Eva OS
          </div>
          <div className="lp-foot-links">
            <a href="#modulos">Módulos</a>
            <a href="#como-funciona">Como funciona</a>
            <Link to="/login">Entrar</Link>
            <Link to="/cadastro">Ativar conta</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
