import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import {
  BookOpen,
  Calendar,
  Shield,
  Users,
  HeartHandshake,
  Target,
  DollarSign,
  Database,
  Search,
  CheckCircle2,
  ArrowRight,
  AlertTriangle,
  Sparkles,
  Layers,
} from 'lucide-react';

const SECTIONS = [
  {
    id: 'overview',
    title: 'Visão Geral do Sistema',
    icon: Layers,
    keywords: 'visao geral arquitetura evaclinic eva os nuvem localstorage modulos',
    summary: 'Como os módulos clínicos, comerciais e 3D do EvaClinic se conectam.',
  },
  {
    id: 'agenda',
    title: 'Agenda Multi-Dentista & Cadeiras',
    icon: Calendar,
    keywords: 'agenda google calendar dentista cadeira conflito encaixe recepcao drag drop retorno bloqueio feriado',
    summary: 'Operação diária estilo Google Calendar: dentistas, cadeiras, conflitos e encaixes.',
  },
  {
    id: 'rbac',
    title: 'Perfis & Permissões (RBAC)',
    icon: Shield,
    keywords: 'rbac permissoes admin clinica dentista recepcao paciente portal seguranca rls',
    summary: 'O que cada perfil (Clínica, Dentista, Recepção e Paciente) pode ver e executar.',
  },
  {
    id: 'clinico',
    title: 'Prontuário, Odontograma & Planos',
    icon: Users,
    keywords: 'pacientes prontuario anamnese odontograma 3d planos orcamentos evolucao estoque baixa',
    summary: 'Fluxo clínico integrado do atendimento à geração de parcelas e baixa de estoque.',
  },
  {
    id: 'cad3d',
    title: 'Guia Cirúrgico 3D (CBCT & STL)',
    icon: Target,
    keywords: 'guia cirurgico 3d cbct dicom stl implante kabsch manifold worker',
    summary: 'Planejamento digital de implantes com tomografia DICOM, malha STL e CSG booleano.',
  },
  {
    id: 'gestao',
    title: 'CRM, Financeiro, Estoque & EVA AI',
    icon: DollarSign,
    keywords: 'pipeline crm leads kanban financeiro fluxo caixa comissao estoque assistente ia',
    summary: 'Gestão comercial, receitas/despesas, alertas de insumos e inteligência artificial.',
  },
  {
    id: 'indicamais',
    title: 'Programa Indica+ (Benefícios)',
    icon: HeartHandshake,
    keywords: 'indica mais indicacoes creditos 5% seis meses carteira lgpd renovacao',
    summary: 'Programa de indicações com sigilo LGPD e créditos internos com validade de 6 meses.',
  },
  {
    id: 'database',
    title: 'Banco de Dados & Migrações SQL',
    icon: Database,
    keywords: 'supabase sql migracoes rls gist postgres 001 002 configuracao deploy',
    summary: 'Scripts SQL, políticas RLS, restrições GiST e variáveis de ambiente.',
  },
];

export default function Docs() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [activeId, setActiveId] = useState('agenda');
  const [query, setQuery] = useState('');

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SECTIONS;
    return SECTIONS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.keywords.includes(q)
    );
  }, [query]);

  const currentSection =
    filteredSections.find((s) => s.id === activeId) || filteredSections[0] || SECTIONS[0];

  return (
    <div className="page" style={{ maxWidth: 1320, margin: '0 auto' }}>
      {/* Cabeçalho da Central de Documentação */}
      <div className="page-head">
        <div>
          <span className="badge b-brand" style={{ marginBottom: 8 }}>
            <BookOpen size={12} /> Central de Documentação · /docs
          </span>
          <h1>Manual Operacional & Arquitetura — EvaClinic</h1>
          <p>
            Guia prático de uso da Agenda Multi-Dentista, Matriz RBAC, Prontuário 3D, Guia Cirúrgico e Indica+.
          </p>
        </div>

        <div className="actions">
          {isAuthenticated ? (
            <button className="btn btn-primary" onClick={() => navigate('/agenda')}>
              Abrir Agenda <ArrowRight size={15} />
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => navigate('/login')}>
              Entrar no Sistema <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Layout em 2 colunas: Navegação lateral + Conteúdo */}
      <div
        className="grid"
        style={{
          gridTemplateColumns: 'minmax(240px, 280px) minmax(0, 1fr)',
          gap: 20,
          alignItems: 'start',
        }}
      >
        {/* Menu de Tópicos */}
        <aside className="card col" style={{ padding: 14, gap: 10, position: 'sticky', top: 16 }}>
          <div
            className="row"
            style={{
              gap: 8,
              padding: '7px 11px',
              borderRadius: 10,
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
            }}
          >
            <Search size={15} color="var(--text-3)" />
            <input
              type="text"
              placeholder="Buscar na documentação..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{
                border: 'none',
                outline: 'none',
                background: 'transparent',
                color: 'var(--text)',
                fontSize: 12.5,
                width: '100%',
              }}
            />
          </div>

          <div className="col" style={{ gap: 4 }}>
            {filteredSections.map((sec) => {
              const Icon = sec.icon;
              const isActive = currentSection?.id === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveId(sec.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: isActive ? '1px solid var(--brand)' : '1px solid transparent',
                    background: isActive ? 'var(--brand-soft)' : 'transparent',
                    color: isActive ? 'var(--brand)' : 'var(--text)',
                    fontWeight: isActive ? 700 : 600,
                    fontSize: 13,
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <Icon size={16} />
                  <span>{sec.title}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Conteúdo da Seção Ativa */}
        <div className="card col" style={{ padding: 26, gap: 20 }}>
          {currentSection?.id === 'overview' && <OverviewDoc navigate={navigate} />}
          {currentSection?.id === 'agenda' && <AgendaDoc navigate={navigate} />}
          {currentSection?.id === 'rbac' && <RbacDoc />}
          {currentSection?.id === 'clinico' && <ClinicoDoc navigate={navigate} />}
          {currentSection?.id === 'cad3d' && <Cad3dDoc navigate={navigate} />}
          {currentSection?.id === 'gestao' && <GestaoDoc navigate={navigate} />}
          {currentSection?.id === 'indicamais' && <IndicaMaisDoc navigate={navigate} />}
          {currentSection?.id === 'database' && <DatabaseDoc />}
        </div>
      </div>
    </div>
  );
}

function StepCard({ step, title, children }) {
  return (
    <div
      style={{
        padding: 16,
        borderRadius: 12,
        background: 'var(--surface-2)',
        border: '1px solid var(--border)',
        display: 'flex',
        gap: 14,
        alignItems: 'flex-start',
      }}
    >
      <div
        style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          background: 'var(--brand)',
          color: '#04121a',
          fontWeight: 800,
          fontSize: 13,
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
        }}
      >
        {step}
      </div>
      <div style={{ flex: 1 }}>
        <b style={{ fontSize: 14, display: 'block', marginBottom: 4 }}>{title}</b>
        <div className="small" style={{ color: 'var(--text-2)', lineHeight: 1.6 }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function OverviewDoc({ navigate }) {
  return (
    <>
      <div>
        <h2>Visão Geral do Ecossistema EvaClinic</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          Plataforma SaaS odontológica que integra agenda multi-dentista, prontuário digital, odontograma 2D/3D,
          planejamento cirúrgico guiado (DICOM/STL), CRM comercial, financeiro, estoque e programa de fidelidade Indica+.
        </p>
      </div>

      <div className="grid g-2">
        <div className="card" style={{ padding: 16, background: 'var(--surface-2)' }}>
          <b style={{ display: 'block', marginBottom: 6 }}>Persistência Híbrida & Instantânea</b>
          <p className="small muted">
            O estado operacional responde instantaneamente via cache local isolado por conta e sincroniza em segundo plano
            com o Supabase Central (<code>clinicSync.js</code>), garantindo continuidade mesmo em oscilações de rede.
          </p>
        </div>
        <div className="card" style={{ padding: 16, background: 'var(--surface-2)' }}>
          <b style={{ display: 'block', marginBottom: 6 }}>Isolamento Demo × Conta Real</b>
          <p className="small muted">
            Visitantes podem explorar todos os recursos com dados fictícios (<code>admin / 1234</code>), enquanto contas reais
            iniciam em ambiente limpo sem contaminação de dados demonstrativos.
          </p>
        </div>
      </div>

      <div className="row wrap" style={{ gap: 8 }}>
        <button className="btn btn-sm" onClick={() => navigate('/')}>Ir ao Dashboard</button>
        <button className="btn btn-sm" onClick={() => navigate('/agenda')}>Abrir Agenda</button>
        <button className="btn btn-sm" onClick={() => navigate('/pacientes')}>Ver Pacientes</button>
        <button className="btn btn-sm" onClick={() => navigate('/indica-mais')}>Abrir Indica+</button>
      </div>
    </>
  );
}

function AgendaDoc({ navigate }) {
  return (
    <>
      <div className="row between wrap" style={{ gap: 12 }}>
        <div>
          <h2>Como Usar a Agenda Odontológica (Estilo Google Calendar)</h2>
          <p className="muted" style={{ marginTop: 6 }}>
            A agenda opera com <b>dois eixos simultâneos</b>: a <b>Agenda Individual do Dentista</b> (quem atende)
            e a <b>Cadeira / Consultório da Clínica</b> (onde atende).
          </p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => navigate('/agenda')}>
          Praticar na Agenda →
        </button>
      </div>

      <div className="col" style={{ gap: 12 }}>
        <StepCard step="1" title="Navegação Rápida & Modos de Visualização (Barra Superior)">
          Use o botão <b>Hoje</b> e as setas <b>‹ ›</b> para avançar dias, semanas ou meses. No seletor à direita, alterne entre:
          <ul style={{ margin: '6px 0 0 18px' }}>
            <li><b>Dia:</b> colunas lado a lado comparando a agenda individual de cada dentista selecionado.</li>
            <li><b>Semana:</b> 7 dias (Dom–Sáb) com todas as consultas identificadas pela cor de cada dentista.</li>
            <li><b>Mês:</b> visão panorâmica mensal de consultas, folgas e feriados.</li>
            <li><b>Cadeiras:</b> visão física da clínica mostrando quem ocupa cada cadeira/consultório em cada horário.</li>
          </ul>
        </StepCard>

        <StepCard step="2" title="Filtrar Agendas de Dentistas e Cadeiras (Barra Lateral Esquerda)">
          Na seção <b>Agendas dos Dentistas</b>, marque/desmarque os checkboxes coloridos para ligar ou desligar profissionais na grade.
          Passe o mouse sobre um dentista e clique em <b>Só</b> para focar exclusivamente na agenda dele. Faça o mesmo em
          <b> Agenda da Clínica & Cadeiras</b> ou oculte/exiba <b>Bloqueios & Feriados</b> e <b>Cancelados</b>.
        </StepCard>

        <StepCard step="3" title="Agendar Clicando na Grade ou pelo Botão + Criar">
          Clique diretamente em qualquer horário vazio da grade (ele já pré-preenche a data, hora e o dentista/cadeira da coluna clicada)
          ou use o botão <b>+ Criar</b> no canto superior esquerdo para escolher entre <i>Nova consulta</i>, <i>Agendar retorno</i>,
          <i> Encaixe autorizado</i> ou <i>Bloqueio / Folga / Feriado</i>. Se o paciente ainda não existir, use <b>Cadastro rápido</b> sem sair do modal.
        </StepCard>

        <StepCard step="4" title="Arrastar, Redimensionar e Validação Dupla de Conflitos">
          Arraste qualquer card verticalmente para mudar o horário ou horizontalmente para transferi-lo a outro dia/dentista/cadeira.
          Puxe a borda inferior do card para ajustar a duração em blocos de 15 minutos. O motor verifica automaticamente:
          <ul style={{ margin: '6px 0 0 18px' }}>
            <li><b>Conflito do Dentista:</b> profissional já em atendimento no intervalo.</li>
            <li><b>Conflito da Cadeira:</b> consultório já ocupado por outro profissional no intervalo.</li>
            <li><b>Expediente / Almoço / Bloqueios:</b> fora do turno do dentista ou em feriado/manutenção.</li>
          </ul>
          Quando há conflito, o modal sugere <b>horários livres próximos</b> em 1 clique ou permite marcar <b>Encaixe sobreposto</b> mediante justificativa auditada.
        </StepCard>

        <StepCard step="5" title="Fluxo Clínico de Recepção até Finalização">
          Clique sobre um agendamento para abrir os detalhes e avançar o status com 1 clique:
          <code> Agendado → Confirmado → Na recepção → Em atendimento → Finalizado</code> (ou registrar <i>Faltou</i> / <i>Cancelado</i>, que liberam o horário imediatamente).
        </StepCard>

        <StepCard step="6" title="Central da Recepção (Ícone de Caixa de Entrada) & Configurações (Engrenagem)">
          A recepção acompanha pedidos de reagendamento/cancelamento enviados pelos pacientes e gerencia a <b>Fila de Espera / Encaixe</b>.
          Na engrenagem (exclusiva do Admin), cadastre novas <b>Cadeiras</b>, novos <b>Dentistas</b>, <b>Expedientes/Almoço</b>, <b>Matriz RBAC</b> e consulte a <b>Auditoria</b>.
        </StepCard>
      </div>
    </>
  );
}

function RbacDoc() {
  return (
    <>
      <div>
        <h2>Perfis de Acesso & Matriz de Permissões (RBAC)</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          Na barra superior da Agenda você pode testar em tempo real o comportamento de cada um dos 4 papéis no seletor <b>Perfil</b>.
          Em produção no Supabase, as mesmas regras são impostas no banco via RLS (<code>002_agenda_rbac.sql</code>).
        </p>
      </div>

      <div className="grid g-2">
        <div className="card" style={{ padding: 16, background: 'var(--surface-2)' }}>
          <b>1. Clínica (Admin / Gestor)</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Acesso irrestrito a todas as agendas de dentistas e cadeiras. Único perfil que cadastra cadeiras, dentistas, expedientes,
            feriados gerais da clínica, altera a matriz de permissões e consulta o log completo de auditoria.
          </p>
        </div>
        <div className="card" style={{ padding: 16, background: 'var(--surface-2)' }}>
          <b>2. Dentista</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Opera sua própria agenda, bloqueios pessoais permitidos, prontuário clínico e finalização de atendimento. Visualização/edição
            de colegas, encaixes e valores financeiros seguem o que a clínica habilitar.
          </p>
        </div>
        <div className="card" style={{ padding: 16, background: 'var(--surface-2)' }}>
          <b>3. Time de Recepção</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Agenda, reagenda, confirma presença, aloca cadeiras, registra chegada (<i>Na recepção</i>) e organiza encaixes/lista de espera
            diretamente nas agendas dos dentistas autorizados — sem acesso a notas clínicas sigilosas nem configurações globais.
          </p>
        </div>
        <div className="card" style={{ padding: 16, background: 'var(--surface-2)' }}>
          <b>4. Cliente (Portal do Paciente)</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Enxerga exclusivamente os próprios agendamentos. Pode confirmar presença, solicitar reagendamento/cancelamento respeitando a
            antecedência mínima (ex.: 24h) e autoagendar em horários livres sem visualizar a grade interna da clínica.
          </p>
        </div>
      </div>
    </>
  );
}

function ClinicoDoc({ navigate }) {
  return (
    <>
      <div>
        <h2>Pacientes, Odontograma Interativo & Planos de Tratamento</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          Do cadastro completo com anamnese de alerta médico até a conclusão clínica de cada dente.
        </p>
      </div>

      <div className="col" style={{ gap: 10 }}>
        <div className="list-item" style={{ background: 'var(--surface-2)', padding: 14 }}>
          <CheckCircle2 size={18} color="var(--brand)" />
          <div className="small">
            <b>Odontograma 2D & Visualizador 3D:</b> registre condições existentes (cárie, canal, ausência) ou adicione procedimentos
            por dente e face (O, M, D, V, L/P) diretamente a um orçamento em rascunho.
          </div>
        </div>
        <div className="list-item" style={{ background: 'var(--surface-2)', padding: 14 }}>
          <CheckCircle2 size={18} color="var(--brand)" />
          <div className="small">
            <b>Aprovação Financeira Automática:</b> ao aprovar um Plano de Tratamento em <i>Planos & Orçamentos</i>, o sistema gera
            automaticamente as parcelas a receber no módulo <i>Financeiro</i>.
          </div>
        </div>
        <div className="list-item" style={{ background: 'var(--surface-2)', padding: 14 }}>
          <CheckCircle2 size={18} color="var(--brand)" />
          <div className="small">
            <b>Conclusão Clínica Integrada:</b> marcar um item do plano como <i>Realizado</i> atualiza o odontograma do dente,
            gera evolução automática no prontuário e dá baixa nos insumos correspondentes no <i>Estoque</i>.
          </div>
        </div>
      </div>

      <div className="row" style={{ gap: 8 }}>
        <button className="btn btn-sm" onClick={() => navigate('/pacientes')}>Abrir Pacientes</button>
        <button className="btn btn-sm" onClick={() => navigate('/tratamentos')}>Abrir Planos & Orçamentos</button>
      </div>
    </>
  );
}

function Cad3dDoc({ navigate }) {
  return (
    <>
      <div>
        <h2>Guia Cirúrgico 3D (CBCT DICOM + Malha Intraoral STL)</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          Fluxo CAD odontológico assistido no navegador para planejamento de implantes e geração de guia cirúrgico imprimível em STL.
        </p>
      </div>

      <div className="col" style={{ gap: 10 }}>
        <StepCard step="1" title="Importação Assíncrona em Web Worker">
          Carregue o escaneamento intraoral (<code>.stl</code>) e o volume tomográfico CBCT (<code>.dcm</code> ou <code>.zip</code>).
          A extração da superfície óssea via Marching Cubes roda isolada em <code>cbct.worker.js</code> sem travar a interface.
        </StepCard>
        <StepCard step="2" title="Registro Kabsch 3D & Posicionamento de Implantes">
          Alinhe malha STL e tomografia por pontos fiduciais (algoritmo de Kabsch com cálculo de erro RMS), visualize cortes MPR
          (axial, coronal, sagital) e posicione implantes com zona de segurança e anilha guia.
        </StepCard>
        <StepCard step="3" title="Geração Booleana CSG (Manifold) & Persistência Leve">
          Exporte o guia cirúrgico em STL pronto para impressão 3D. Apenas os parâmetros e matrizes de transformação são salvos por paciente.
        </StepCard>
      </div>

      <div>
        <button className="btn btn-primary btn-sm" onClick={() => navigate('/guia-cirurgico')}>
          Abrir Guia Cirúrgico 3D →
        </button>
      </div>
    </>
  );
}

function GestaoDoc({ navigate }) {
  return (
    <>
      <div>
        <h2>CRM Comercial, Financeiro, Estoque & Assistente EVA AI</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          Ferramentas integradas para conversão de oportunidades, saúde de caixa e controle de materiais.
        </p>
      </div>

      <div className="grid g-2">
        <div className="card" style={{ padding: 15, background: 'var(--surface-2)' }}>
          <b>Pipeline (CRM Kanban)</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Arraste leads entre etapas comerciais e converta oportunidades ganhas em pacientes cadastrados com 1 clique.
          </p>
        </div>
        <div className="card" style={{ padding: 15, background: 'var(--surface-2)' }}>
          <b>Financeiro & Comissões</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Controle receitas, despesas, inadimplência e repasse proporcional por dentista.
          </p>
        </div>
        <div className="card" style={{ padding: 15, background: 'var(--surface-2)' }}>
          <b>Estoque de Materiais</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Monitoramento de quantidade mínima com alertas automáticos na barra superior e baixa vinculada aos procedimentos clínicos.
          </p>
        </div>
        <div className="card" style={{ padding: 15, background: 'var(--surface-2)' }}>
          <b>Assistente EVA AI</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Consulte faltas para recall no WhatsApp, resumo de faturamento do mês e lista de reposição de insumos em linguagem natural.
          </p>
        </div>
      </div>

      <div className="row wrap" style={{ gap: 8 }}>
        <button className="btn btn-sm" onClick={() => navigate('/pipeline')}>Pipeline CRM</button>
        <button className="btn btn-sm" onClick={() => navigate('/financeiro')}>Financeiro</button>
        <button className="btn btn-sm" onClick={() => navigate('/estoque')}>Estoque</button>
        <button className="btn btn-sm" onClick={() => navigate('/assistente-eva')}>
          <Sparkles size={13} /> EVA AI
        </button>
      </div>
    </>
  );
}

function IndicaMaisDoc({ navigate }) {
  return (
    <>
      <div className="row between wrap" style={{ gap: 12 }}>
        <div>
          <h2>Programa Indica+ (Relacionamento & Benefícios)</h2>
          <p className="muted" style={{ marginTop: 6 }}>
            Módulo conectado ao Supabase Auth & Database com proteção LGPD, créditos internos de 5% e expiração automática em 6 meses.
          </p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => navigate('/indica-mais')}>
          Abrir Indica+ →
        </button>
      </div>

      <div className="col" style={{ gap: 10 }}>
        <div className="list-item" style={{ background: 'var(--surface-2)', padding: 14 }}>
          <CheckCircle2 size={18} color="var(--brand)" />
          <div className="small">
            <b>Sigilo do Indicado (LGPD):</b> o paciente indicador consulta apenas a view pública <code>patient_referral_status</code>
            (5 estágios gerais), nunca tendo acesso a telefone, respostas clínicas ou valores do indicado.
          </div>
        </div>
        <div className="list-item" style={{ background: 'var(--surface-2)', padding: 14 }}>
          <CheckCircle2 size={18} color="var(--brand)" />
          <div className="small">
            <b>Crédito Automático & Validade de 6 Meses:</b> ao mudar a etapa interna para <i>Iniciou tratamento</i>, o trigger no banco
            libera uma única vez 5% em créditos internos (uso exclusivo em tratamentos do titular, pai/mãe ou filho(a), sem saque).
          </div>
        </div>
        <div className="list-item" style={{ background: 'var(--surface-2)', padding: 14 }}>
          <CheckCircle2 size={18} color="var(--brand)" />
          <div className="small">
            <b>Proteção do Proprietário & Renovação Admin:</b> lotes vencidos saem automaticamente do saldo válido e só podem ser
            renovados por administradores ativos (<code>admin_renew_credit</code> com auditoria). O administrador proprietário é imutável por trigger.
          </div>
        </div>
      </div>
    </>
  );
}

function DatabaseDoc() {
  return (
    <>
      <div>
        <h2>Banco de Dados Supabase & Scripts de Migração</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          Ordem recomendada de execução no <b>SQL Editor</b> do projeto Supabase para habilitar todas as camadas de segurança em banco.
        </p>
      </div>

      <div className="col" style={{ gap: 12 }}>
        <StepCard step="1" title="supabase/migrations/001_indica_mais.sql">
          Cria tabelas, enums, triggers de liberação automática de 5%, proteção do proprietário, views seguras e políticas RLS do módulo <b>Indica+</b>.
        </StepCard>
        <StepCard step="2" title="supabase/02_definir_administrador.sql">
          Após cadastrar o e-mail do proprietário em <i>Authentication → Users</i>, define <code>role = 'admin'</code> e <code>is_owner = true</code>.
        </StepCard>
        <StepCard step="3" title="supabase/migrations/002_agenda_rbac.sql">
          Cria a estrutura relacional da <b>Agenda Multi-Dentista</b> com extensão <code>btree_gist</code> (impedindo conflito duplo de dentista e cadeira no PostgreSQL), auditoria automática em trigger e RLS dos 4 perfis.
        </StepCard>
      </div>

      <div
        className="row"
        style={{
          gap: 10,
          padding: 14,
          borderRadius: 12,
          background: 'var(--warn-soft)',
          color: 'var(--warn)',
          fontSize: 12.5,
        }}
      >
        <AlertTriangle size={18} style={{ flexShrink: 0 }} />
        <span>
          <b>Regra de Segurança:</b> utilize apenas variáveis públicas (<code>VITE_SUPABASE_URL</code> e{' '}
          <code>VITE_SUPABASE_ANON_KEY</code> / <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>) no frontend. Jamais exponha a chave{' '}
          <code>service_role</code> no navegador.
        </span>
      </div>
    </>
  );
}
