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
  Layers,
  Target,
  XCircle,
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
    title: 'Odontograma 2D & 3D',
    text: 'Marque procedimentos dente a dente em 2D e no modelo 3D estilo iTero, transformando a avaliação em orçamento visual que o paciente entende e aprova.',
  },
  {
    icon: Target,
    title: 'Cirurgia Guiada 3D (CBCT + STL)',
    text: 'Importe tomografia DICOM e escaneamento intraoral no navegador, planeje implantes nos cortes axial, coronal e sagital e exporte o guia cirúrgico.',
  },
  {
    icon: Wallet,
    title: 'Precificação Eva OS & Financeiro',
    text: 'Puxe a precificação de qualquer contexto da sua conta Eva OS direto para o Odontograma e Orçamentos, com fluxo de caixa e parcelas automáticas.',
  },
  {
    icon: Sparkles,
    title: 'Estoque & Assistente EVA AI',
    text: 'Baixa automática de materiais por procedimento e inteligência artificial dedicada para apoiar decisões clínicas e comerciais.',
  },
];

const DEMO_TEETH = [
  { tooth: '16', proc: 'Implante + Coroa (Guia 3D)', price: 4200 },
  { tooth: '11', proc: 'Faceta em Porcelana', price: 2400 },
  { tooth: '21', proc: 'Faceta em Porcelana', price: 2400 },
  { tooth: '36', proc: 'Restauração Resina (O, M)', price: 340 },
  { tooth: '46', proc: 'Tratamento de Canal (Molar)', price: 1150 },
];

const ROLES = [
  {
    icon: Building2,
    title: 'Gestor / Dono da Clínica',
    items: [
      'Gerencia múltiplas unidades e cadeiras em uma única conta',
      'Puxa tabelas de precificação direto do Eva OS',
      'Convida equipe com Código da Clínica e permissões individuais',
      'Acompanha receita digital, conversão e financeiro',
    ],
  },
  {
    icon: Stethoscope,
    title: 'Cirurgião-Dentista',
    items: [
      'Agenda individual com seus horários, folgas e bloqueios',
      'Odontograma 2D/3D, planos de tratamento e guia cirúrgico CBCT',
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
    q: 'O módulo de Cirurgia Guiada 3D e o Odontograma 3D realmente estão inclusos sem custo extra?',
    a: 'Sim! Enquanto softwares dedicados de planejamento cirúrgico 3D custam entre R$ 15.000 e R$ 40.000 em licenças + anuidades, no Eva Clinic o planejamento sobre tomografia (CBCT), alinhamento STL e Odontograma 3D já estão 100% inclusos para assinantes ativos do Eva OS.',
  },
  {
    q: 'Preciso instalar algum programa pesado para abrir a tomografia (CBCT) e o 3D?',
    a: 'Não. Todo o processamento roda direto no navegador com Web Workers otimizados para não travar a aba, funcionando em Windows e Mac sem dongles USB ou licenças por computador.',
  },
  {
    q: 'Minha clínica tem várias cadeiras ou mais de uma unidade. O sistema suporta?',
    a: 'Sim. Você cadastra quantas clínicas/unidades quiser, vincula 1 ou mais cadeiras em cada unidade e cria agendas individuais para cada dentista, com trava automática de conflito duplo (dentista + cadeira).',
  },
  {
    q: 'Como minha recepcionista ou dentista parceiro acessa a mesma clínica?',
    a: 'Em Agenda → Equipe & Recepção, o gestor escolhe as permissões individuais de cada membro e gera o Código da Clínica. O colaborador entra direto pela aba "Código da Clínica" no Login ou Cadastro e já acessa a clínica compartilhada com o cargo exato.',
  },
  {
    q: 'Consigo puxar minha precificação do Eva OS para os orçamentos?',
    a: 'Sim! Ao entrar com sua conta Eva OS, o sistema identifica seus contextos de precificação (workspaces) no mesmo banco de dados e permite escolher qual tabela aplicar no Odontograma e Orçamentos.',
  },
];

const CURRENT_YEAR = new Date().getFullYear();

export default function Landing() {
  const [previewTab, setPreviewTab] = useState('agenda'); // agenda | crm | odonto
  const [selectedTeeth, setSelectedTeeth] = useState(['16', '11', '21']);
  const [openFaq, setOpenFaq] = useState(0);

  const toggleDemoTooth = (t) => {
    setSelectedTeeth((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    );
  };

  const demoTotal = DEMO_TEETH.filter((d) => selectedTeeth.includes(d.tooth)).reduce(
    (s, d) => s + d.price,
    0
  );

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
            <a href="#cirurgia-guiada">Cirurgia Guiada 3D</a>
            <a href="#odontograma-3d">Odontograma 3D</a>
            <a href="#economia">Economia</a>
            <a href="#modulos">Módulos</a>
            <a href="#faq">Dúvidas</a>
          </div>

          <div className="lp-nav-actions">
            <Link to="/login" className="lp-btn lp-btn-ghost lp-btn-sm">
              Entrar
            </Link>
            <Link to="/cadastro" className="lp-btn lp-btn-primary lp-btn-sm">
              Ativar grátis <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>

      <div className="lp-wrap">
        {/* HERO COMERCIAL */}
        <header className="lp-hero">
          <span className="lp-pill">
            <Sparkles size={13} /> 100% incluso para assinantes Eva OS · Sem licença extra de 3D
          </span>
          <h1>
            Gestão, Odontograma 3D e <span>Cirurgia Guiada</span> no mesmo sistema
          </h1>
          <p className="lp-hero-sub">
            Substitua até 4 softwares caros por uma plataforma odontológica completa: Agenda estilo Google Calendar, CRM com Chat WhatsApp, Odontograma 3D, planejamento de implantes por CBCT e precificação sincronizada do Eva OS.
          </p>
          <div className="lp-ctas">
            <Link to="/cadastro" className="lp-btn lp-btn-primary">
              Ativar minha clínica grátis <ArrowRight size={16} />
            </Link>
            <Link to="/cadastro?modo=equipe" className="lp-btn lp-btn-ghost">
              <KeyRound size={15} /> Entrar com Código da Clínica
            </Link>
            <Link to="/login" className="lp-btn lp-btn-ghost">
              Já tenho conta
            </Link>
          </div>
          <div className="lp-hero-note">
            Roda direto no navegador · Sem dongle USB · Sem taxa por cadeira adicional
          </div>
        </header>

        {/* ================================================================= */}
        {/* DESTAQUE #1 — CIRURGIA GUIADA 3D (CBCT + STL)                     */}
        {/* ================================================================= */}
        <section id="cirurgia-guiada" className="lp-section" style={{ paddingTop: 12 }}>
          <div className="lp-showcase">
            <div className="lp-showcase-media">
              <img
                src="/landing/guided-surgery-3d.jpg"
                alt="Planejamento 3D de Cirurgia Guiada de Implante sobre CBCT no Eva Clinic"
              />
              <div className="lp-hud-top">
                <span className="lp-hud-pill">
                  <Target size={12} /> Guia Cirúrgico 3D · CBCT + STL
                </span>
                <span className="lp-hud-pill" style={{ color: '#c4b5fd', borderColor: 'rgba(124,92,255,0.45)' }}>
                  100% no navegador
                </span>
              </div>
              <div className="lp-hud-bottom">
                <div className="lp-hud-stat">
                  <span>Implante</span>
                  <b>Ø 4.1 × 10 mm</b>
                </div>
                <div className="lp-hud-stat">
                  <span>Cortes MPR</span>
                  <b>Axial · Coronal · Sag.</b>
                </div>
                <div className="lp-hud-stat">
                  <span>Exportação</span>
                  <b style={{ color: '#2ee6c5' }}>Guia STL 3D</b>
                </div>
              </div>
            </div>

            <div className="lp-showcase-copy">
              <div className="lp-eyebrow" style={{ textAlign: 'left', marginBottom: 0 }}>
                Diferencial Clínico de Alto Valor
              </div>
              <h2>
                Cirurgia Guiada 3D sem pagar R$ 20.000 em licenças fechadas
              </h2>
              <p>
                Softwares tradicionais de cirurgia guiada exigem licenças caríssimas, anuidades em dólar e computadores dedicados. No Eva Clinic, você abre a tomografia (DICOM/CBCT), alinha o escaneamento intraoral (STL) e planeja o implante em 3D direto no navegador.
              </p>

              <div className="lp-price-anchor">
                <strong>Economia real:</strong> licenças avulsas de cirurgia guiada custam de{' '}
                <b>R$ 15.000 a R$ 40.000</b>. No Eva Clinic, o módulo 3D já vem <strong>incluso na sua assinatura Eva OS</strong>.
              </div>

              <ul className="lp-check-list">
                <li>
                  <CheckCircle2 size={16} />
                  <span>Leitura de tomografia CBCT/DICOM com extração automática de superfície óssea em segundo plano (Web Worker)</span>
                </li>
                <li>
                  <CheckCircle2 size={16} />
                  <span>Visualização simultânea em 3D + cortes Axial, Coronal e Sagital para precisão milimétrica</span>
                </li>
                <li>
                  <CheckCircle2 size={16} />
                  <span>Posicionamento de implante, anilha cirúrgica e exportação do guia pronto para impressão 3D</span>
                </li>
                <li>
                  <CheckCircle2 size={16} />
                  <span>Apresentação visual em tela que eleva drasticamente a taxa de aprovação de implantes</span>
                </li>
              </ul>

              <div style={{ marginTop: 6 }}>
                <Link to="/cadastro" className="lp-btn lp-btn-primary">
                  Quero usar o Guia Cirúrgico 3D <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* DESTAQUE #2 — ODONTOGRAMA 2D & 3D INTERATIVO                      */}
        {/* ================================================================= */}
        <section id="odontograma-3d" className="lp-section">
          <div className="lp-showcase reverse">
            <div className="lp-showcase-copy">
              <div className="lp-eyebrow" style={{ textAlign: 'left', marginBottom: 0 }}>
                Aprovação de Orçamentos na Cadeira
              </div>
              <h2>
                Odontograma 2D & 3D que transforma avaliação em tratamento fechado
              </h2>
              <p>
                Quando o paciente <b>vê</b> o problema na arcada em 3D, a objeção de preço desaparece. Marque cada dente e face com um clique, gere o plano de tratamento na hora com os valores puxados da sua precificação no Eva OS e aprove o pagamento ali mesmo.
              </p>

              {/* Mini-Odontograma clicável na própria Landing Page! */}
              <div className="lp-mini-odonto">
                <div className="lp-mock-head">
                  <span>Experimente aqui — clique nos dentes para montar um orçamento:</span>
                  <span className="lp-mock-tag">Preços Eva OS</span>
                </div>
                <div className="lp-teeth-row">
                  {DEMO_TEETH.map((d) => {
                    const active = selectedTeeth.includes(d.tooth);
                    return (
                      <button
                        key={d.tooth}
                        type="button"
                        className={`lp-tooth-btn ${active ? 'on' : ''}`}
                        onClick={() => toggleDemoTooth(d.tooth)}
                      >
                        Dente {d.tooth} · {d.proc.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: 8,
                    borderTop: '1px solid rgba(255,255,255,0.08)',
                    fontSize: 13,
                  }}
                >
                  <span style={{ color: '#94a3b8' }}>
                    <b>{selectedTeeth.length}</b> procedimento(s) no plano
                  </span>
                  <strong style={{ fontSize: 18, color: '#2ee6c5' }}>
                    {demoTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </strong>
                </div>
              </div>

              <ul className="lp-check-list">
                <li>
                  <CheckCircle2 size={16} />
                  <span>Arcada permanente e decídua com marcação por face (O, M, D, V, L) e alternância instantânea para 3D</span>
                </li>
                <li>
                  <CheckCircle2 size={16} />
                  <span>Sincronizado automaticamente com os contextos de precificação do Eva OS</span>
                </li>
                <li>
                  <CheckCircle2 size={16} />
                  <span>Ao concluir cada procedimento, atualiza estoque, financeiro e gera evolução clínica automaticamente</span>
                </li>
              </ul>
            </div>

            <div className="lp-showcase-media">
              <img
                src="/landing/odontogram-3d.jpg"
                alt="Odontograma 3D interativo estilo escaneamento intraoral no Eva Clinic"
              />
              <div className="lp-hud-top">
                <span className="lp-hud-pill">
                  <Smile size={12} /> Odontograma 3D · Visão Intraoral
                </span>
                <span className="lp-hud-pill">Sync Eva OS</span>
              </div>
              <div className="lp-hud-bottom">
                <div className="lp-hud-stat">
                  <span>Visualização</span>
                  <b>2D + 3D Interativo</b>
                </div>
                <div className="lp-hud-stat">
                  <span>Orçamento</span>
                  <b>1 clique no dente</b>
                </div>
                <div className="lp-hud-stat">
                  <span>Aprovação</span>
                  <b style={{ color: '#2ee6c5' }}>Parcelas auto</b>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* DESTAQUE #3 — COMPARATIVO DE ECONOMIA                             */}
        {/* ================================================================= */}
        <section id="economia" className="lp-section">
          <div className="lp-eyebrow">Retorno Imediato Sobre Investimento</div>
          <h2 className="lp-h2">Quanto sua clínica economiza unificando tudo</h2>
          <p className="lp-sub">
            Compare o custo mensal de contratar ferramentas separadas com ter o ecossistema completo no Eva Clinic.
          </p>

          <div className="lp-compare">
            <div className="lp-compare-card">
              <h3 style={{ margin: 0, fontSize: 18, color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: 8 }}>
                <XCircle size={18} color="#fb7185" /> Contratando sistemas separados
              </h3>
              <div className="lp-compare-row">
                <span>Software de gestão + prontuário</span>
                <b>R$ 350 – 600/mês</b>
              </div>
              <div className="lp-compare-row">
                <span>CRM com Chat WhatsApp (estilo Kommo)</span>
                <b>R$ 450 – 900/mês</b>
              </div>
              <div className="lp-compare-row">
                <span>Plataforma de indicações / fidelidade</span>
                <b>R$ 250 – 500/mês</b>
              </div>
              <div className="lp-compare-row">
                <span>Software de Cirurgia Guiada 3D (CBCT)</span>
                <b>R$ 1.200+/mês ou R$ 20k licença</b>
              </div>
              <div className="lp-compare-total">
                <span style={{ color: '#94a3b8', fontSize: 13 }}>Custo médio separado:</span>
                <strong style={{ color: '#fb7185', textDecoration: 'line-through' }}>R$ 2.250+/mês</strong>
              </div>
            </div>

            <div className="lp-compare-card eva">
              <h3 style={{ margin: 0, fontSize: 18, color: '#ffffff', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={18} color="#2ee6c5" /> Eva Clinic (Incluso no Eva OS)
              </h3>
              <div className="lp-compare-row">
                <span>Agenda Multi-dentista, Cadeiras & Prontuário</span>
                <b style={{ color: '#2ee6c5' }}>Incluso ✓</b>
              </div>
              <div className="lp-compare-row">
                <span>CRM Kanban + Chat WhatsApp Web + Indica+</span>
                <b style={{ color: '#2ee6c5' }}>Incluso ✓</b>
              </div>
              <div className="lp-compare-row">
                <span>Precificação Eva OS + Financeiro + Estoque</span>
                <b style={{ color: '#2ee6c5' }}>Incluso ✓</b>
              </div>
              <div className="lp-compare-row">
                <span>Odontograma 3D + Guia Cirúrgico CBCT/STL</span>
                <b style={{ color: '#2ee6c5' }}>Incluso ✓</b>
              </div>
              <div className="lp-compare-total">
                <span style={{ color: '#e2e8f0', fontSize: 13 }}>Para assinantes Eva OS:</span>
                <strong style={{ color: '#2ee6c5' }}>R$ 0 extra</strong>
              </div>
              <Link to="/cadastro" className="lp-btn lp-btn-primary" style={{ width: '100%' }}>
                Ativar meu acesso incluso <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </section>

        {/* PRÉVIA INTERATIVA DO DIA A DIA (AGENDA + CRM WHATSAPP + PRECIFICAÇÃO) */}
        <section className="lp-section">
          <div className="lp-eyebrow">Por Dentro do Sistema</div>
          <h2 className="lp-h2">Veja a operação da recepção ao consultório</h2>
          <p className="lp-sub">
            Alterne entre as abas abaixo para explorar como a Agenda, o Chat WhatsApp e a Precificação trabalham juntos.
          </p>

          <div className="lp-preview-wrap" style={{ marginTop: 10 }}>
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
                  <Layers size={13} /> Precificação Eva OS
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
                      <small>Planejamento de Implante 3D · Cadeira 2 · Indica+</small>
                    </div>
                    <span className="lp-mock-tag" style={{ background: 'rgba(139,92,246,0.18)', color: '#c4b5fd' }}>
                      Confirmado
                    </span>
                  </div>
                  <div className="lp-mock-row" style={{ borderLeftColor: '#f59e0b' }}>
                    <div>
                      <b>14:00 · Juliana Prado</b>
                      <small>Pré-cadastro rápido Agenda · Alerta para concluir na recepção</small>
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
                      <strong>Ilimitados</strong>
                    </div>
                    <div className="lp-mock-kpi">
                      <span>Cadeiras & Unidades</span>
                      <strong style={{ color: '#2ee6c5' }}>Multi-unidade</strong>
                    </div>
                    <div className="lp-mock-kpi">
                      <span>Conflito duplo</span>
                      <strong style={{ color: '#34d399' }}>Protegido</strong>
                    </div>
                    <div className="lp-mock-kpi">
                      <span>Permissões</span>
                      <strong>Por membro</strong>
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
                    <span>Precificação Automática — Eva OS</span>
                    <span className="lp-mock-tag">Contexto: Consultório Particular</span>
                  </div>
                  <div className="lp-mock-row" style={{ borderLeftColor: '#2ee6c5' }}>
                    <div>
                      <b>Implante Dentário + Guia 3D</b>
                      <small>Puxado automaticamente do workspace ativo no Eva OS</small>
                    </div>
                    <b>R$ 4.200,00</b>
                  </div>
                  <div className="lp-mock-row" style={{ borderLeftColor: '#7c5cff' }}>
                    <div>
                      <b>Faceta em Porcelana (por dente)</b>
                      <small>Troque de contexto (Particular / Premium / Convênio) em 1 clique</small>
                    </div>
                    <b>R$ 2.400,00</b>
                  </div>
                </div>

                <div className="lp-mock-box">
                  <div className="lp-mock-head">
                    <span>Integração Direta Eva OS</span>
                    <Box size={15} color="#2ee6c5" />
                  </div>
                  <div className="lp-mock-kpis">
                    <div className="lp-mock-kpi">
                      <span>Contextos</span>
                      <strong>Multi-cenário</strong>
                    </div>
                    <div className="lp-mock-kpi">
                      <span>Sincronização</span>
                      <strong style={{ color: '#2ee6c5' }}>Automática</strong>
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

        {/* PERFIS DA EQUIPE (RBAC) */}
        <section id="perfis" className="lp-section">
          <div className="lp-eyebrow">Permissões Individuais por Colaborador</div>
          <h2 className="lp-h2">Pensado para cada perfil da clínica</h2>
          <p className="lp-sub">
            Convide sua equipe com Código da Clínica e escolha exatamente quais módulos cada pessoa pode acessar.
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
          <h2>Transforme sua clínica hoje mesmo — sem pagar licenças extras de 3D</h2>
          <p>
            Assinantes do Eva OS já têm acesso gratuito e completo ao Eva Clinic, incluindo Odontograma 3D, Cirurgia Guiada por CBCT, CRM com Chat WhatsApp e Indica+.
          </p>
          <div className="lp-ctas">
            <Link to="/cadastro" className="lp-btn lp-btn-primary">
              Ativar minha clínica grátis <ArrowRight size={16} />
            </Link>
            <Link to="/login" className="lp-btn lp-btn-ghost">
              Já tenho conta / Código da Clínica
            </Link>
          </div>
        </section>
      </div>

      {/* RODAPÉ */}
      <footer className="lp-foot">
        <div className="lp-wrap lp-foot-inner">
          <div>
            © {CURRENT_YEAR} <b>Eva Clinic</b> · Gestão odontológica inteligente do ecossistema Eva OS
          </div>
          <div className="lp-foot-links">
            <a href="#cirurgia-guiada">Cirurgia Guiada 3D</a>
            <a href="#odontograma-3d">Odontograma 3D</a>
            <a href="#economia">Economia</a>
            <Link to="/login">Entrar</Link>
            <Link to="/cadastro">Ativar conta</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
