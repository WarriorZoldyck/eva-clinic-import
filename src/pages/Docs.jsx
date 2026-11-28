import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Building2,
  Calendar,
  Shield,
  Users,
  HeartHandshake,
  Target,
  DollarSign,
  Search,
  CheckCircle2,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

const SECTIONS = [
  {
    id: 'setup',
    title: 'Clínicas, Cadeiras, Dentistas & Recepção',
    icon: Building2,
    keywords: 'como cadastrar clinica duas cadeiras dentista recepcao convidar equipe pre cadastro rapido',
    summary: 'Respostas diretas: como cadastrar clínicas, múltiplas cadeiras, dentistas e convidar a recepção.',
  },
  {
    id: 'agenda',
    title: 'Como Usar a Agenda no Dia a Dia',
    icon: Calendar,
    keywords: 'agenda dentista cadeira conflito encaixe recepcao arrastar retorno bloqueio feriado pre-cadastro',
    summary: 'Operação diária: agendas por dentista, ocupação de cadeiras, pré-cadastro rápido e encaixes.',
  },
  {
    id: 'rbac',
    title: 'Perfis de Acesso da Equipe',
    icon: Shield,
    keywords: 'perfis permissoes clinica gestor dentista recepcao paciente portal',
    summary: 'O que cada perfil (Gestor, Dentista, Recepção e Paciente) pode visualizar e realizar.',
  },
  {
    id: 'clinico',
    title: 'Prontuário, Odontograma & Planos',
    icon: Users,
    keywords: 'pacientes prontuario anamnese odontograma 3d planos orcamentos evolucao estoque',
    summary: 'Conclusão de pré-cadastros na recepção, odontograma 2D/3D, orçamentos e evolução.',
  },
  {
    id: 'cad3d',
    title: 'Guia Cirúrgico 3D',
    icon: Target,
    keywords: 'guia cirurgico 3d tomografia escaneamento implante planejamento impressao',
    summary: 'Planejamento digital de implantes com tomografia, escaneamento intraoral e exportação 3D.',
  },
  {
    id: 'gestao',
    title: 'CRM, Financeiro, Estoque & EVA AI',
    icon: DollarSign,
    keywords: 'pipeline crm leads financeiro fluxo caixa comissao estoque assistente ia',
    summary: 'Acompanhamento de oportunidades comerciais, receitas/despesas, insumos e assistente.',
  },
  {
    id: 'indicamais',
    title: 'Programa Indica+ (Benefícios)',
    icon: HeartHandshake,
    keywords: 'indica mais indicacoes creditos beneficios seis meses carteira privacidade',
    summary: 'Programa de relacionamento por indicações com créditos internos para tratamentos.',
  },
];

export default function Docs() {
  const navigate = useNavigate();
  const [activeId, setActiveId] = useState('setup');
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
      <div className="page-head">
        <div>
          <span className="badge b-brand" style={{ marginBottom: 8 }}>
            <BookOpen size={12} /> Central de Ajuda
          </span>
          <h1>Manual de Uso — EvaClinic</h1>
          <p>
            Guia prático para configurar clínicas, cadeiras, dentistas, recepção e operar todos os módulos do sistema.
          </p>
        </div>

        <div className="actions">
          <button className="btn btn-primary" onClick={() => navigate('/agenda')}>
            Abrir Agenda <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <div
        className="grid"
        style={{
          gridTemplateColumns: 'minmax(250px, 295px) minmax(0, 1fr)',
          gap: 20,
          alignItems: 'start',
        }}
      >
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
              placeholder="Buscar dúvida no manual..."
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
                    fontSize: 12.5,
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <Icon size={16} style={{ flexShrink: 0 }} />
                  <span>{sec.title}</span>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="card col" style={{ padding: 26, gap: 20 }}>
          {currentSection?.id === 'setup' && <SetupFaqDoc navigate={navigate} />}
          {currentSection?.id === 'agenda' && <AgendaDoc navigate={navigate} />}
          {currentSection?.id === 'rbac' && <RbacDoc />}
          {currentSection?.id === 'clinico' && <ClinicoDoc navigate={navigate} />}
          {currentSection?.id === 'cad3d' && <Cad3dDoc navigate={navigate} />}
          {currentSection?.id === 'gestao' && <GestaoDoc navigate={navigate} />}
          {currentSection?.id === 'indicamais' && <IndicaMaisDoc navigate={navigate} />}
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

function SetupFaqDoc({ navigate }) {
  return (
    <>
      <div className="row between wrap" style={{ gap: 12 }}>
        <div>
          <h2>Configurando Clínicas, Cadeiras, Dentistas e Recepção</h2>
          <p className="muted" style={{ marginTop: 6 }}>
            Siga esta ordem simples para deixar sua estrutura pronta em menos de 2 minutos. Na Agenda, clique no botão
            <b> Estrutura & Equipe</b> no topo direito (ou nos botões <b>+</b> da barra lateral).
          </p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => navigate('/agenda')}>
          Configurar na Agenda →
        </button>
      </div>

      <div className="col" style={{ gap: 12 }}>
        <StepCard step="1" title="Como cadastro uma clínica (ou mais de uma unidade)?">
          Abra a <b>Agenda</b> e clique em <b>Estrutura & Equipe → 1. Clínicas & Cadeiras</b> (ou no botão <b>+</b> ao lado de
          <i> Clínicas & Cadeiras</i> na barra lateral). Clique em <b>Cadastrar Nova Clínica</b>, informe o nome da unidade
          (ex.: <i>Consultório Dr. Renato</i> ou <i>Clínica Vitha</i>) e o endereço. Se você atende em mais de uma clínica,
          pode cadastrar todas elas e alternar pelo filtro de clínicas no topo da Agenda.
        </StepCard>

        <StepCard step="2" title="Minha clínica tem duas (ou mais) cadeiras — como adiciono?">
          A clínica sempre vem antes das cadeiras, e <b>cada clínica pode ter quantas cadeiras possuir</b>:
          <ul style={{ margin: '6px 0 0 18px' }}>
            <li>Ao criar uma nova clínica, basta escolher no campo <b>“Quantas cadeiras ela tem?”</b> (ex.: <i>2 cadeiras</i>) que o sistema já cria <i>Cadeira 1</i> e <i>Cadeira 2</i> automaticamente vinculadas a ela.</li>
            <li>Para adicionar mais cadeiras a uma clínica existente, dentro do cartão da clínica preencha o rodapé <b>+ Adicionar Cadeira</b> (ex.: <i>Cadeira 3 · Sala Cirúrgica</i>).</li>
          </ul>
        </StepCard>

        <StepCard step="3" title="Como cadastro um novo dentista e os horários dele?">
          Na barra lateral da Agenda, clique no <b>+</b> ao lado de <b>Agendas dos Dentistas</b> (ou abra <b>Estrutura & Equipe → 2. Dentistas & Expedientes</b>).
          Clique em <b>Cadastrar Novo Dentista</b>, informe nome, especialidade, CRO, cor da agenda e qual é a <b>Clínica & Cadeira Padrão</b> dele.
          Logo abaixo você define os dias da semana em que ele atende e o intervalo de almoço.
        </StepCard>

        <StepCard step="4" title="Como cadastro e convido minha recepção / secretária?">
          Clique em <b>Convidar Recepção / Equipe</b> no rodapé da barra lateral da Agenda (ou em <b>Estrutura & Equipe → 3. Recepção & Equipe</b>).
          Informe nome, e-mail, WhatsApp, escolha a função (<i>Recepção / Secretária</i>, <i>Cirurgião-Dentista</i> ou <i>Gestor</i>) e a clínica.
          Ao clicar em <b>Gerar Convite de Acesso</b>, use o botão <b>Copiar convite WhatsApp</b> para enviar o link e o código de acesso diretamente para sua colaboradora.
        </StepCard>

        <StepCard step="5" title="Como funciona o Pré-cadastro Rápido de Paciente/Lead pela Agenda?">
          Quando um novo paciente/lead liga ou manda WhatsApp querendo agendar rápido, clique no horário desejado na Agenda e use o botão
          <b> + Pré-cadastro rápido (Novo Paciente / Lead)</b>. Informe nome, WhatsApp, origem e observação inicial.
          O sistema exibe automaticamente o selo <b>Cadastro pendente</b> na consulta e, <b>quando o paciente chegar na recepção</b>,
          orienta a recepcionista com um botão direto para concluir CPF, nascimento, endereço e convênio em <b>Pacientes & Prontuários</b>.
        </StepCard>
      </div>
    </>
  );
}

function AgendaDoc({ navigate }) {
  return (
    <>
      <div className="row between wrap" style={{ gap: 12 }}>
        <div>
          <h2>Como Usar a Agenda Odontológica no Dia a Dia</h2>
          <p className="muted" style={{ marginTop: 6 }}>
            A agenda cruza simultaneamente a <b>Agenda Individual do Dentista</b> (quem atende)
            e a <b>Clínica / Cadeira</b> (onde o atendimento acontece).
          </p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => navigate('/agenda')}>
          Ir para a Agenda →
        </button>
      </div>

      <div className="col" style={{ gap: 12 }}>
        <StepCard step="1" title="Modos de Visualização (Dia, Semana, Mês e Cadeiras)">
          Use <b>Hoje</b> e as setas <b>‹ ›</b> para navegar nas datas e alterne no topo direito entre:
          <ul style={{ margin: '6px 0 0 18px' }}>
            <li><b>Dia:</b> colunas lado a lado comparando a agenda de cada dentista selecionado.</li>
            <li><b>Semana:</b> 7 dias (Dom–Sáb) com as consultas destacadas pela cor de cada profissional.</li>
            <li><b>Mês:</b> visão panorâmica mensal de consultas, folgas e feriados.</li>
            <li><b>Cadeiras:</b> visão física das cadeiras de cada clínica mostrando quem ocupa cada consultório.</li>
          </ul>
        </StepCard>

        <StepCard step="2" title="Filtrar Clínicas, Dentistas e Cadeiras">
          Na barra lateral esquerda, marque ou desmarque dentistas e cadeiras agrupadas por clínica.
          Passe o mouse sobre qualquer item e clique em <b>Só</b> para focar apenas naquela agenda ou cadeira.
        </StepCard>

        <StepCard step="3" title="Arrastar, Redimensionar e Prevenção de Conflitos">
          Arraste qualquer consulta para mudar de horário, dia, dentista ou cadeira, ou puxe a borda inferior para ajustar a duração.
          O sistema avisa na hora se houver choque na agenda do dentista ou na cadeira, sugerindo <b>horários livres próximos</b> em 1 clique
          ou permitindo registrar um <b>Encaixe</b> justificado quando autorizado.
        </StepCard>

        <StepCard step="4" title="Chegada na Recepção & Conclusão de Ficha Cadastral">
          Clique na consulta para avançar o andamento: <b>Agendado → Confirmado → Na recepção → Em atendimento → Finalizado</b>.
          Se o paciente tiver sido criado por pré-cadastro rápido na Agenda, um alerta em destaque aparece com o botão
          <b> Concluir Cadastro em Pacientes & Prontuários</b> para a recepcionista finalizar os dados na hora.
        </StepCard>
      </div>
    </>
  );
}

function RbacDoc() {
  return (
    <>
      <div>
        <h2>Perfis de Acesso da Clínica</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          Cada colaborador ou paciente enxerga e executa apenas o que compete à sua função na clínica. As permissões finas podem ser ajustadas em <b>Estrutura & Equipe → 4. Permissões</b>.
        </p>
      </div>

      <div className="grid g-2">
        <div className="card" style={{ padding: 16, background: 'var(--surface-2)' }}>
          <b>1. Clínica (Gestor / Administrador)</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Visão completa de todas as unidades, cadeiras e agendas. Cadastra clínicas, cadeiras, dentistas, convida a recepção,
            define feriados gerais e ajusta permissões da equipe.
          </p>
        </div>
        <div className="card" style={{ padding: 16, background: 'var(--surface-2)' }}>
          <b>2. Dentista</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Acompanha sua agenda individual, gerencia bloqueios próprios autorizados, acessa o prontuário clínico e conduz o
            atendimento até a finalização.
          </p>
        </div>
        <div className="card" style={{ padding: 16, background: 'var(--surface-2)' }}>
          <b>3. Time de Recepção</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Faz agendamentos e pré-cadastros rápidos, confirma presença, aloca cadeiras, registra chegada na recepção, conclui fichas
            pendentes em Pacientes e organiza encaixes/fila de espera nas agendas liberadas.
          </p>
        </div>
        <div className="card" style={{ padding: 16, background: 'var(--surface-2)' }}>
          <b>4. Portal do Paciente</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Visualiza unicamente as próprias consultas, confirma presença, solicita reagendamento respeitando a antecedência mínima
            e escolhe horários livres para novas avaliações.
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
          Da conclusão dos pré-cadastros na recepção até o acompanhamento clínico de cada dente.
        </p>
      </div>

      <div className="col" style={{ gap: 10 }}>
        <div className="list-item" style={{ background: 'var(--surface-2)', padding: 14 }}>
          <CheckCircle2 size={18} color="var(--brand)" />
          <div className="small">
            <b>Filtro de Pré-cadastros Pendentes:</b> em <i>Pacientes & Prontuários</i>, um aviso no topo lista todos os pacientes
            vindos de agendamento rápido para a recepção completar CPF, nascimento, endereço e convênio com 1 clique.
          </div>
        </div>
        <div className="list-item" style={{ background: 'var(--surface-2)', padding: 14 }}>
          <CheckCircle2 size={18} color="var(--brand)" />
          <div className="small">
            <b>Odontograma 2D & Modelo 3D:</b> registre condições existentes ou inclua procedimentos por dente e face (O, M, D, V, L/P)
            diretamente no plano de tratamento do paciente.
          </div>
        </div>
        <div className="list-item" style={{ background: 'var(--surface-2)', padding: 14 }}>
          <CheckCircle2 size={18} color="var(--brand)" />
          <div className="small">
            <b>Evolução & Baixa de Materiais:</b> aprovar um plano gera as parcelas no <i>Financeiro</i>, e concluir um procedimento
            atualiza o odontograma, registra a evolução e desconta os insumos no <i>Estoque</i>.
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
        <h2>Guia Cirúrgico 3D</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          Planejamento digital de implantes combinando escaneamento intraoral e tomografia para confecção de guia cirúrgico.
        </p>
      </div>

      <div className="col" style={{ gap: 10 }}>
        <StepCard step="1" title="Carregamento da Malha e da Tomografia">
          Selecione o paciente e importe o modelo da arcada e a tomografia computadorizada para reconstrução 3D.
        </StepCard>
        <StepCard step="2" title="Alinhamento & Posicionamento Protético">
          Alinhe os modelos por pontos anatômicos correspondentes, confira os cortes tomográficos (axial, coronal e sagital)
          e defina a posição, inclinação e dimensões do implante.
        </StepCard>
        <StepCard step="3" title="Exportação para Impressão 3D">
          Gere e baixe o arquivo final do guia cirúrgico pronto para impressão, mantendo o planejamento salvo na ficha do paciente.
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
          Visão executiva para acompanhar conversões, saúde financeira e reposição de materiais.
        </p>
      </div>

      <div className="grid g-2">
        <div className="card" style={{ padding: 15, background: 'var(--surface-2)' }}>
          <b>Pipeline (CRM)</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Organize contatos comerciais em etapas visuais e converta pacientes fechados em 1 clique.
          </p>
        </div>
        <div className="card" style={{ padding: 15, background: 'var(--surface-2)' }}>
          <b>Financeiro & Comissões</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Acompanhe entradas, despesas fixas/variáveis, parcelas em aberto e repasse por profissional.
          </p>
        </div>
        <div className="card" style={{ padding: 15, background: 'var(--surface-2)' }}>
          <b>Estoque de Materiais</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Receba alertas automáticos quando qualquer insumo atingir o estoque mínimo de segurança.
          </p>
        </div>
        <div className="card" style={{ padding: 15, background: 'var(--surface-2)' }}>
          <b>Assistente EVA AI</b>
          <p className="small muted" style={{ marginTop: 4 }}>
            Solicite análises rápidas de faltas para recall, resumo financeiro do mês e sugestões de reposição.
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
            Programa de indicações para pacientes, equipe comercial e administração, com respeito integral à privacidade e à LGPD.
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
            <b>Acompanhamento Sigiloso:</b> quem indica visualiza apenas etapas gerais do programa, preservando o sigilo clínico e financeiro do indicado.
          </div>
        </div>
        <div className="list-item" style={{ background: 'var(--surface-2)', padding: 14 }}>
          <CheckCircle2 size={18} color="var(--brand)" />
          <div className="small">
            <b>Carteira de Créditos Internos:</b> indicações validadas geram créditos exclusivos para uso em tratamentos na clínica (pelo titular ou parente de 1º grau), sem possibilidade de saque, com validade de 6 meses.
          </div>
        </div>
        <div className="list-item" style={{ background: 'var(--surface-2)', padding: 14 }}>
          <CheckCircle2 size={18} color="var(--brand)" />
          <div className="small">
            <b>Gestão Comercial & Administrativa:</b> a equipe comercial conduz o funil de atendimento das indicações e leads, enquanto a administração acompanha indicadores e renovações excepcionais.
          </div>
        </div>
      </div>
    </>
  );
}
