import React, { FormEvent, useMemo, useState } from "react";
import "./IndicaMais.css";

type Stage =
  | "Nova indicação"
  | "Contato tentado"
  | "Atendeu"
  | "Resposta registrada"
  | "Agendado"
  | "Compareceu"
  | "Orçamentos em aberto"
  | "Fechou tratamento"
  | "Iniciou tratamento";
type PublicStage =
  | "Indicação recebida"
  | "Contato realizado"
  | "Em andamento"
  | "Indicação validada"
  | "Crédito liberado";
type Interaction = { id: number; type: string; date: string; note: string; owner: string };
type Referral = {
  id: number;
  name: string;
  phone: string;
  stage: Stage;
  response: string;
  owner: string;
  date: string;
  value?: number;
  credit?: number;
  credited?: boolean;
  appointment?: string;
  interactions?: Interaction[];
  interest?: string;
  source?: string;
};
type Transaction = {
  id: number;
  kind: "Crédito" | "Uso";
  title: string;
  date: string;
  value: number;
  patient: string;
  treatment?: string;
  releasedAt?: string;
  expiresAt?: string;
  renewedAt?: string;
};
type ClosedTreatment = {
  id: number;
  patient: string;
  treatment: string;
  value: number;
  owner: string;
  date: string;
  origin: "Lead" | "Indicação" | "Paciente da clínica";
};
type AppRole = "patient" | "commercial" | "admin";
type BonusPayment = { paid: number; date?: string };
type ClinicUser = {
  id: number;
  name: string;
  email: string;
  role: "Paciente" | "Comercial" | "Administrador";
  status: "Ativo" | "Bloqueado" | "Cancelado";
  lastAccess: string;
  owner?: boolean;
};

const stages: Stage[] = [
  "Nova indicação",
  "Contato tentado",
  "Atendeu",
  "Resposta registrada",
  "Agendado",
  "Compareceu",
  "Orçamentos em aberto",
  "Fechou tratamento",
  "Iniciou tratamento",
];
const publicStages: PublicStage[] = [
  "Indicação recebida",
  "Contato realizado",
  "Em andamento",
  "Indicação validada",
  "Crédito liberado",
];
const publicStageNotes: Record<PublicStage, string> = {
  "Indicação recebida": "A clínica recebeu a indicação e fará a conferência dos dados.",
  "Contato realizado": "A equipe realizou o contato de forma reservada.",
  "Em andamento": "A indicação segue em análise interna pela clínica.",
  "Indicação validada": "Os critérios do programa de benefícios foram atendidos.",
  "Crédito liberado": "O crédito interno já está disponível na sua carteira.",
};
const seed: Referral[] = [
  { id: 1, name: "Mariana Costa", phone: "(11) 99842-1031", stage: "Iniciou tratamento", response: "Tratamento de implante iniciado", owner: "Fernanda", date: "18 jul 2026", value: 8400, credit: 420, credited: true },
  {
    id: 2,
    name: "Carlos Eduardo",
    phone: "(11) 98733-2140",
    stage: "Agendado",
    response: "Confirmou avaliação",
    owner: "Fernanda",
    date: "25 jul 2026",
    appointment: "04 ago, 14:30",
    interactions: [
      { id: 21, type: "Ligação 1", date: "25 jul 2026 · 10:15", note: "Atendeu e pediu detalhes sobre a avaliação.", owner: "Fernanda" },
      { id: 22, type: "WhatsApp 2", date: "29 jul 2026 · 16:40", note: "Confirmou o melhor horário para a consulta.", owner: "Fernanda" },
    ],
  },
  {
    id: 3,
    name: "Beatriz Almeida",
    phone: "(11) 97724-8561",
    stage: "Contato tentado",
    response: "Não atendeu; nova tentativa amanhã",
    owner: "Lucas",
    date: "29 jul 2026",
    interactions: [{ id: 31, type: "Ligação 1", date: "29 jul 2026 · 09:20", note: "Não atendeu. Programado novo contato.", owner: "Lucas" }],
  },
  { id: 4, name: "Rafael Mendes", phone: "(11) 98891-6072", stage: "Compareceu", response: "Avaliação realizada; aguardando decisão", owner: "Lucas", date: "12 jul 2026" },
  { id: 5, name: "Juliana Lopes", phone: "(11) 97654-3308", stage: "Resposta registrada", response: "Pediu retorno na próxima semana", owner: "Fernanda", date: "31 jul 2026" },
];
const seedLeads: Referral[] = [
  {
    id: 101,
    name: "Eduardo Pires",
    phone: "(11) 99721-4430",
    stage: "Contato tentado",
    response: "Solicitou retorno após as 18h",
    owner: "Fernanda",
    date: "01 ago 2026",
    interest: "Implante dentário",
    source: "Instagram",
    interactions: [{ id: 1011, type: "Ligação 1", date: "01 ago 2026 · 11:05", note: "Estava em reunião e pediu retorno no fim do dia.", owner: "Fernanda" }],
  },
  {
    id: 102,
    name: "Larissa Prado",
    phone: "(11) 98651-7298",
    stage: "Agendado",
    response: "Avaliação agendada",
    owner: "Lucas",
    date: "30 jul 2026",
    interest: "Alinhadores transparentes",
    source: "Google",
    appointment: "05 ago, 09:00",
    interactions: [
      { id: 1021, type: "WhatsApp 1", date: "30 jul 2026 · 14:32", note: "Pediu informações sobre alinhadores.", owner: "Lucas" },
      { id: 1022, type: "Ligação 2", date: "31 jul 2026 · 10:10", note: "Agendou avaliação para 05 de agosto.", owner: "Lucas" },
    ],
  },
  { id: 103, name: "Marcelo Freitas", phone: "(11) 97542-1180", stage: "Nova indicação", response: "Lead recebido pelo site", owner: "A distribuir", date: "Hoje", interest: "Clareamento dental", source: "Site", interactions: [] },
  {
    id: 104,
    name: "Sofia Martins",
    phone: "(11) 99408-5521",
    stage: "Orçamentos em aberto",
    response: "Proposta apresentada",
    owner: "Fernanda",
    date: "22 jul 2026",
    interest: "Facetas em porcelana",
    source: "Facebook",
    interactions: [
      { id: 1041, type: "Ligação 1", date: "22 jul 2026 · 15:00", note: "Demonstrou interesse e agendou avaliação.", owner: "Fernanda" },
      { id: 1042, type: "Consulta 2", date: "28 jul 2026 · 13:30", note: "Compareceu; proposta apresentada e enviada.", owner: "Fernanda" },
    ],
  },
];
const seedTreatments: ClosedTreatment[] = [
  { id: 201, patient: "Mariana Costa", treatment: "Implante dentário", value: 8400, owner: "Fernanda", date: "24 jul 2026", origin: "Indicação" },
  { id: 202, patient: "André Ribeiro", treatment: "Lentes de contato dental", value: 12600, owner: "Lucas", date: "21 jul 2026", origin: "Paciente da clínica" },
  { id: 203, patient: "Paula Mendes", treatment: "Alinhadores transparentes", value: 7800, owner: "Fernanda", date: "17 jul 2026", origin: "Lead" },
];
const seedUsers: ClinicUser[] = [
  { id: 0, name: "Renato Bruggemann", email: "renato@clinica.com", role: "Administrador", status: "Ativo", lastAccess: "Agora", owner: true },
  { id: 1, name: "Fernanda Costa", email: "fernanda@clinica.com", role: "Comercial", status: "Ativo", lastAccess: "Hoje, 08:42" },
  { id: 2, name: "Lucas Almeida", email: "lucas@clinica.com", role: "Comercial", status: "Ativo", lastAccess: "Ontem, 18:15" },
  { id: 3, name: "Ana Martins", email: "ana@exemplo.com", role: "Paciente", status: "Ativo", lastAccess: "30 jul 2026" },
  { id: 4, name: "Carla Souza", email: "carla@clinica.com", role: "Comercial", status: "Bloqueado", lastAccess: "12 jul 2026" },
];
const seedTx: Transaction[] = [
  { id: 1, kind: "Crédito", title: "Indicação de Mariana Costa", date: "24 jul 2026", value: 420, patient: "Ana Martins", releasedAt: "2026-07-24", expiresAt: "2027-01-24" },
  { id: 2, kind: "Uso", title: "Profilaxia e limpeza", treatment: "Profilaxia e limpeza", date: "26 jul 2026", value: -150, patient: "Ana Martins" },
  { id: 3, kind: "Uso", title: "Clareamento dental", treatment: "Clareamento dental", date: "23 jul 2026", value: -280, patient: "Paulo Nogueira" },
  { id: 4, kind: "Uso", title: "Restauração em resina", treatment: "Restauração em resina", date: "19 jul 2026", value: -190, patient: "Camila Ferreira" },
  { id: 5, kind: "Uso", title: "Manutenção ortodôntica", treatment: "Manutenção ortodôntica", date: "11 jul 2026", value: -120, patient: "Paulo Nogueira" },
  { id: 6, kind: "Crédito", title: "Benefício por indicação", date: "15 fev 2026", value: 350, patient: "Paulo Nogueira", releasedAt: "2026-02-15", expiresAt: "2026-08-15" },
  { id: 7, kind: "Crédito", title: "Benefício por indicação", date: "10 jan 2026", value: 300, patient: "Camila Ferreira", releasedAt: "2026-01-10", expiresAt: "2026-07-10" },
];

function money(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function initials(name: string) {
  return name.split(" ").slice(0, 2).map((x) => x[0]).join("");
}
function maskPhone(phone: string) {
  return phone.replace(/(\(\d{2}\) )\d{5}-(\d{2})(\d{2})/, "$1•••••-$2$3");
}
function addMonths(date: string, months: number) {
  const d = new Date(`${date}T12:00:00`);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}
function creditExpired(t: Transaction) {
  return t.kind === "Crédito" && !!t.expiresAt && new Date(`${t.expiresAt}T23:59:59`).getTime() < Date.now();
}
function formatDate(date?: string) {
  return date ? new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }) : "—";
}
function daysUntil(date?: string) {
  return date ? Math.ceil((new Date(`${date}T23:59:59`).getTime() - Date.now()) / 86400000) : 0;
}
function publicStageFor(referral: Referral): PublicStage {
  const index = stages.indexOf(referral.stage);
  if (referral.credited || referral.stage === "Iniciou tratamento") return "Crédito liberado";
  if (index >= stages.indexOf("Fechou tratamento")) return "Indicação validada";
  if (index >= stages.indexOf("Agendado")) return "Em andamento";
  if (index >= stages.indexOf("Contato tentado")) return "Contato realizado";
  return "Indicação recebida";
}

export default function IndicaMais() {
  const [logged, setLogged] = useState(false);
  const [role, setRole] = useState<AppRole>("patient");
  const [tab, setTab] = useState("Início");
  const [referrals, setReferrals] = useState(seed);
  const [leads, setLeads] = useState(seedLeads);
  const [closedTreatments, setClosedTreatments] = useState(seedTreatments);
  const [bonusRate, setBonusRate] = useState(1.5);
  const [bonusPayments, setBonusPayments] = useState<Record<number, BonusPayment>>({ 201: { paid: 126, date: "30 jul 2026" } });
  const [users, setUsers] = useState(seedUsers);
  const [transactions, setTransactions] = useState(seedTx);
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState<"referral" | "credit" | "lead" | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [selectedLead, setSelectedLead] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  const patientTransactions = transactions.filter((t) => t.patient === "Ana Martins");
  const balance = patientTransactions.reduce((sum, t) => sum + (creditExpired(t) ? 0 : t.value), 0);
  const referral = referrals.find((r) => r.id === selected);
  const lead = leads.find((r) => r.id === selectedLead);
  const filtered = referrals.filter((r) => r.name.toLowerCase().includes(search.toLowerCase()) || r.phone.includes(search));
  const metrics = useMemo(
    () => ({
      total: referrals.length,
      scheduled: referrals.filter((r) => stages.indexOf(r.stage) >= stages.indexOf("Agendado")).length,
      converted: referrals.filter((r) => stages.indexOf(r.stage) >= stages.indexOf("Fechou tratamento")).length,
    }),
    [referrals]
  );

  function addClosedTreatment(record: Referral, origin: "Lead" | "Indicação") {
    if (!record.value) return;
    setClosedTreatments((current) =>
      current.some((t) => t.patient === record.name)
        ? current.map((t) => (t.patient === record.name ? { ...t, value: record.value!, treatment: record.interest || t.treatment, owner: record.owner } : t))
        : [{ id: Date.now(), patient: record.name, treatment: record.interest || "Tratamento odontológico", value: record.value!, owner: record.owner, date: "Hoje", origin }, ...current]
    );
  }

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  }
  function addReferral(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setReferrals([
      { id: Date.now(), name: String(data.get("name")), phone: String(data.get("phone")), stage: "Nova indicação", response: "Indicação recebida pela clínica", owner: "A distribuir", date: "Hoje" },
      ...referrals,
    ]);
    setModal(null);
    notify("Indicação enviada com segurança!");
  }
  function addLead(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const selectedSource = String(data.get("source"));
    const source = selectedSource === "Outro" ? String(data.get("otherSource") || "Outro") : selectedSource;
    setLeads([
      { id: Date.now(), name: String(data.get("name")), phone: String(data.get("phone")), interest: String(data.get("interest")), source, stage: "Nova indicação", response: `Lead cadastrado via ${source}`, owner: "Fernanda", date: "Hoje", interactions: [] },
      ...leads,
    ]);
    setModal(null);
    notify("Novo lead adicionado ao CRM");
  }
  function updateReferral(id: number, patch: Partial<Referral>) {
    setReferrals((current) =>
      current.map((r) => {
        if (r.id !== id) return r;
        const next = { ...r, ...patch };
        if (stages.indexOf(next.stage) >= stages.indexOf("Fechou tratamento") && next.value) window.setTimeout(() => addClosedTreatment(next, "Indicação"), 0);
        if (patch.stage === "Iniciou tratamento" && !r.credited && next.value) {
          const credit = next.value * 0.05;
          const releasedAt = new Date().toISOString().slice(0, 10);
          window.setTimeout(
            () => setTransactions((t) => [{ id: Date.now(), kind: "Crédito", title: `Indicação de ${r.name}`, date: "Hoje", value: credit, patient: "Ana Martins", releasedAt, expiresAt: addMonths(releasedAt, 6) }, ...t]),
            0
          );
          notify(`Crédito de ${money(credit)} liberado automaticamente`);
          return { ...next, credit, credited: true };
        }
        notify("Etapa atualizada em tempo real");
        return next;
      })
    );
  }
  function updateLead(id: number, patch: Partial<Referral>) {
    setLeads((current) =>
      current.map((r) => {
        if (r.id !== id) return r;
        const next = { ...r, ...patch };
        if (stages.indexOf(next.stage) >= stages.indexOf("Fechou tratamento") && next.value) window.setTimeout(() => addClosedTreatment(next, "Lead"), 0);
        notify("Lead atualizado no CRM");
        return next;
      })
    );
  }
  function useCredit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const value = Number(data.get("value"));
    if (!value || value > balance) return notify("Informe um valor disponível na carteira");
    setTransactions([{ id: Date.now(), kind: "Uso", title: String(data.get("treatment")), treatment: String(data.get("treatment")), date: "Hoje", value: -value, patient: "Ana Martins" }, ...transactions]);
    setModal(null);
    notify("Uso de crédito registrado");
  }
  function registerBonusPayment(id: number, amount: number) {
    const treatment = closedTreatments.find((t) => t.id === id);
    if (!treatment || amount <= 0) return;
    const due = (treatment.value * bonusRate) / 100;
    const current = bonusPayments[id]?.paid || 0;
    const paid = Math.min(due, current + amount);
    setBonusPayments((p) => ({ ...p, [id]: { paid, date: "Hoje" } }));
    notify("Pagamento registrado e saldo atualizado");
  }
  function renewCredit(id: number) {
    setTransactions((current) =>
      current.map((t) => (t.id === id && t.kind === "Crédito" ? { ...t, expiresAt: addMonths(new Date().toISOString().slice(0, 10), 6), renewedAt: new Date().toISOString().slice(0, 10) } : t))
    );
    notify("Crédito renovado por mais seis meses");
  }
  function updateUserStatus(id: number, status: ClinicUser["status"]) {
    const user = users.find((u) => u.id === id);
    if (user?.owner) return notify("O acesso do administrador proprietário é protegido");
    setUsers((current) => current.map((u) => (u.id === id ? { ...u, status } : u)));
    notify(`Acesso ${status.toLowerCase()}`);
  }
  function updateUserRole(id: number, nextRole: ClinicUser["role"]) {
    const user = users.find((u) => u.id === id);
    if (user?.owner) return notify("O perfil do administrador proprietário não pode ser alterado");
    setUsers((current) => current.map((u) => (u.id === id ? { ...u, role: nextRole } : u)));
    notify("Permissão atualizada");
  }

  if (!logged) {
    return (
      <div className="indica-root">
        <Login
          onLogin={(r) => {
            setRole(r);
            setTab(r === "patient" ? "Início" : r === "admin" ? "Painel admin" : "Visão geral");
            setLogged(true);
          }}
        />
      </div>
    );
  }

  return (
    <div className="indica-root">
      <div className="app-shell">
        <aside className="sidebar">
          <Brand />
          <nav>
            {(role === "patient"
              ? ["Início", "Minhas indicações", "Carteira", "Privacidade"]
              : role === "admin"
              ? ["Painel admin", "Créditos dos pacientes", "Usuários e acessos", "Pagamentos da equipe", "Regras financeiras"]
              : ["Visão geral", "Indicações", "Leads", "Carteira de pacientes", "Bonificação", "Equipe"]
            ).map((item) => (
              <button key={item} className={tab === item || (tab === "Início" && item === "Visão geral") ? "active" : ""} onClick={() => setTab(item)}>
                <span>
                  {item === "Início" || item === "Visão geral" || item === "Painel admin"
                    ? "⌂"
                    : item.includes("Carteira") || item.includes("Créditos")
                    ? "▣"
                    : item === "Privacidade"
                    ? "◇"
                    : item === "Equipe" || item.includes("Usuários")
                    ? "◉"
                    : item === "Bonificação" || item.includes("Regras") || item.includes("Pagamentos")
                    ? "%"
                    : "↗"}
                </span>
                {item}
              </button>
            ))}
          </nav>
          <div className="privacy-note">
            <span>✓</span>
            <div>
              <strong>Seus dados protegidos</strong>
              <small>Ambiente seguro e em conformidade com a LGPD.</small>
            </div>
          </div>
          <button className="profile" onClick={() => setLogged(false)}>
            <span className="avatar">{role === "patient" ? "AM" : role === "admin" ? "RB" : "FC"}</span>
            <span>
              <strong>{role === "patient" ? "Ana Martins" : role === "admin" ? "Renato Bruggemann" : "Fernanda Costa"}</strong>
              <small>{role === "patient" ? "Paciente" : role === "admin" ? "Administrador" : "Equipe comercial"} · Sair</small>
            </span>
            <b>···</b>
          </button>
        </aside>
        <main>
          <header className="topbar">
            <button className="mobile-logo" onClick={() => setTab(role === "patient" ? "Início" : role === "admin" ? "Painel admin" : "Visão geral")}>
              <Brand />
            </button>
            <div className="role-switch">
              <button className={role === "patient" ? "selected" : ""} onClick={() => { setRole("patient"); setTab("Início"); }}>
                Paciente
              </button>
              <button className={role === "commercial" ? "selected" : ""} onClick={() => { setRole("commercial"); setTab("Visão geral"); }}>
                Comercial
              </button>
              <button className={role === "admin" ? "selected" : ""} onClick={() => { setRole("admin"); setTab("Painel admin"); }}>
                Administrador
              </button>
            </div>
            <button className="bell">●</button>
            <span className="top-avatar">{role === "patient" ? "AM" : role === "admin" ? "RB" : "FC"}</span>
          </header>
          {role === "patient" ? (
            <PatientView tab={tab} referrals={referrals} balance={balance} transactions={patientTransactions} onNew={() => setModal("referral")} onUse={() => setModal("credit")} onSelect={setSelected} />
          ) : role === "admin" ? (
            <AdminView
              tab={tab}
              users={users}
              rate={bonusRate}
              setRate={setBonusRate}
              treatments={closedTreatments}
              leads={leads}
              referrals={referrals}
              payments={bonusPayments}
              onPay={registerBonusPayment}
              onStatus={updateUserStatus}
              onRole={updateUserRole}
              transactions={transactions}
              onRenewCredit={renewCredit}
            />
          ) : (
            <CommercialView
              tab={tab}
              referrals={filtered}
              leads={leads}
              transactions={transactions}
              treatments={closedTreatments}
              bonusRate={bonusRate}
              bonusPayments={bonusPayments}
              metrics={metrics}
              search={search}
              setSearch={setSearch}
              onSelect={setSelected}
              onSelectLead={setSelectedLead}
              onNewLead={() => setModal("lead")}
            />
          )}
        </main>
        {modal === "referral" && (
          <Modal title="Fazer uma nova indicação" subtitle="Nós cuidaremos do contato com todo o respeito." onClose={() => setModal(null)}>
            <form onSubmit={addReferral}>
              <label>
                Nome completo
                <input name="name" required placeholder="Ex.: Pedro Henrique" />
              </label>
              <label>
                Telefone com DDD
                <input name="phone" required placeholder="(11) 99999-9999" />
              </label>
              <label className="consent">
                <input type="checkbox" required /> Confirmo que esta pessoa autorizou o compartilhamento do contato com a clínica.
              </label>
              <button className="primary full">Enviar indicação</button>
              <small className="form-note">🔒 Usaremos estes dados somente para o contato solicitado.</small>
            </form>
          </Modal>
        )}
        {modal === "credit" && (
          <Modal title="Usar meus créditos" subtitle={`Saldo disponível: ${money(balance)}`} onClose={() => setModal(null)}>
            <form onSubmit={useCredit}>
              <label>
                Tratamento
                <input name="treatment" required placeholder="Ex.: Clareamento dental" />
              </label>
              <label>
                Valor a utilizar
                <input name="value" required type="number" max={balance} placeholder="0,00" />
              </label>
              <button className="primary full">Confirmar uso</button>
            </form>
          </Modal>
        )}
        {modal === "lead" && (
          <Modal title="Adicionar novo lead" subtitle="Cadastre uma nova oportunidade no CRM comercial." onClose={() => setModal(null)}>
            <form onSubmit={addLead}>
              <label>
                Nome completo
                <input name="name" required placeholder="Ex.: Ricardo Almeida" />
              </label>
              <label>
                Telefone com DDD
                <input name="phone" required placeholder="(11) 99999-9999" />
              </label>
              <label>
                Tratamento de interesse
                <input name="interest" required placeholder="Ex.: Implante dentário" />
              </label>
              <label>
                Origem do lead
                <select name="source" required defaultValue="Instagram">
                  <option>Instagram</option>
                  <option>Facebook</option>
                  <option>Google</option>
                  <option>WhatsApp</option>
                  <option>Site</option>
                  <option>Indicação</option>
                  <option>Evento</option>
                  <option>Outro</option>
                </select>
              </label>
              <label>
                Se escolheu “Outro”, especifique
                <input name="otherSource" placeholder="Ex.: Parceria com academia" />
              </label>
              <button className="primary full">Adicionar ao CRM</button>
            </form>
          </Modal>
        )}
        {referral && <ReferralDrawer referral={referral} commercial={role === "commercial"} onClose={() => setSelected(null)} onUpdate={(p) => updateReferral(referral.id, p)} />}
        {lead && <ReferralDrawer referral={lead} commercial leadMode onClose={() => setSelectedLead(null)} onUpdate={(p) => updateLead(lead.id, p)} />}
        {toast && <div className="toast">✓ {toast}</div>}
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="brand">
      <span className="brandmark">+</span>
      <div>
        <strong>
          indica<span>+</span>
        </strong>
        <small>Dr. Renato Bruggemann</small>
      </div>
    </div>
  );
}

function Login({ onLogin }: { onLogin: (role: AppRole) => void }) {
  const [role, setRole] = useState<AppRole>("patient");
  return (
    <div className="login-page">
      <section className="login-visual">
        <Brand />
        <div className="visual-copy">
          <span className="eyebrow">PROGRAMA DE INDICAÇÕES</span>
          <h1>Cuidar de quem você gosta também faz bem para você.</h1>
          <p>Indique amigos, acompanhe cada etapa e receba 5% em créditos quando o tratamento começar.</p>
          <div className="trust-row">
            <span>✓ Transparência</span>
            <span>✓ Segurança</span>
            <span>✓ Benefícios reais</span>
          </div>
        </div>
        <div className="orb one" />
        <div className="orb two" />
      </section>
      <section className="login-panel">
        <div className="login-card">
          <div className="mobile-brand">
            <Brand />
          </div>
          <span className="demo-pill">AMBIENTE DE DEMONSTRAÇÃO</span>
          <h2>Boas-vindas</h2>
          <p>Escolha um perfil para conhecer o aplicativo.</p>
          <div className="login-roles three">
            <button className={role === "patient" ? "picked" : ""} onClick={() => setRole("patient")}>
              <span className="role-icon">☺</span>
              <strong>Paciente</strong>
              <small>Indicar e acompanhar</small>
            </button>
            <button className={role === "commercial" ? "picked" : ""} onClick={() => setRole("commercial")}>
              <span className="role-icon">◎</span>
              <strong>Comercial</strong>
              <small>Gerenciar CRM</small>
            </button>
            <button className={role === "admin" ? "picked" : ""} onClick={() => setRole("admin")}>
              <span className="role-icon">◇</span>
              <strong>Administrador</strong>
              <small>Acessos e regras</small>
            </button>
          </div>
          <label>
            E-mail
            <input value={role === "patient" ? "ana@exemplo.com" : role === "admin" ? "admin@clinica.com" : "comercial@clinica.com"} readOnly />
          </label>
          <label>
            Senha
            <div className="password">
              <input type="password" defaultValue="demonstracao" />
              <span>◉</span>
            </div>
          </label>
          <button className="primary full" onClick={() => onLogin(role)}>
            Entrar na demonstração <span>→</span>
          </button>
          <small className="login-help">Dados fictícios. Nenhuma informação real é necessária.</small>
        </div>
      </section>
    </div>
  );
}

function PatientView({ tab, referrals, balance, transactions, onNew, onUse, onSelect }: { tab: string; referrals: Referral[]; balance: number; transactions: Transaction[]; onNew: () => void; onUse: () => void; onSelect: (n: number) => void }) {
  if (tab === "Privacidade") {
    return (
      <Content>
        <h1>Privacidade e seus dados</h1>
        <p className="lead">Você tem controle sobre as informações compartilhadas.</p>
        <div className="privacy-grid">
          <InfoCard icon="◇" title="Finalidade específica" text="Os contatos indicados são usados apenas para atendimento odontológico e gestão do benefício." />
          <InfoCard icon="◷" title="Retenção limitada" text="Os dados são mantidos somente pelo tempo necessário para cumprir a finalidade informada." />
          <InfoCard icon="✓" title="Seus direitos" text="Solicite acesso, correção ou exclusão dos seus dados diretamente à clínica." />
        </div>
        <div className="lgpd-box">
          <strong>Canal de privacidade</strong>
          <p>Para exercer seus direitos previstos na LGPD, fale com o responsável de dados da Clínica Dr. Renato.</p>
          <button className="secondary">Enviar solicitação</button>
        </div>
      </Content>
    );
  }
  if (tab === "Carteira") {
    return (
      <Content>
        <div className="page-head">
          <div>
            <span className="eyebrow dark">MINHA CARTEIRA</span>
            <h1>Créditos para o seu sorriso</h1>
            <p className="lead">Benefícios internos para uso exclusivo em tratamentos na clínica.</p>
          </div>
          <button className="primary" onClick={onUse}>
            Usar créditos
          </button>
        </div>
        <CreditExpiryNotice transactions={transactions} />
        <BenefitRules />
        <Wallet balance={balance} transactions={transactions} />
      </Content>
    );
  }
  if (tab === "Minhas indicações") {
    return (
      <Content>
        <div className="page-head">
          <div>
            <span className="eyebrow dark">ACOMPANHAMENTO</span>
            <h1>Minhas indicações</h1>
            <p className="lead">Acompanhe somente as etapas gerais do programa, com respeito ao sigilo do indicado.</p>
          </div>
          <button className="primary" onClick={onNew}>
            + Nova indicação
          </button>
        </div>
        <div className="referral-list">
          {referrals.map((r) => (
            <ReferralRow key={r.id} referral={r} onClick={() => onSelect(r.id)} />
          ))}
        </div>
      </Content>
    );
  }
  return (
    <Content>
      <div className="welcome">
        <div>
          <span className="eyebrow dark">PROGRAMA DE RELACIONAMENTO E BENEFÍCIOS</span>
          <h1>Seu cuidado inspira novos sorrisos.</h1>
          <p>Indique alguém especial. Quando a indicação for validada, você recebe créditos internos para usar na clínica.</p>
          <button className="primary" onClick={onNew}>
            + Fazer uma indicação
          </button>
        </div>
        <div className="credit-hero">
          <span>Saldo disponível</span>
          <strong>{money(balance)}</strong>
          <small>créditos internos · sem saque</small>
          <button onClick={onUse}>Usar meus créditos →</button>
        </div>
      </div>
      <div className="section-title">
        <div>
          <h2>Acompanhe suas indicações</h2>
          <p>Você verá apenas atualizações gerais, sem informações clínicas do indicado.</p>
        </div>
        <button className="text-btn" onClick={() => document.querySelector(".indica-root .referral-list")?.scrollIntoView()}>
          Ver todas →
        </button>
      </div>
      <div className="referral-list">
        {referrals.slice(0, 3).map((r) => (
          <ReferralRow key={r.id} referral={r} onClick={() => onSelect(r.id)} />
        ))}
      </div>
      <div className="how">
        <div>
          <span className="step">1</span>
          <strong>Você indica</strong>
          <small>Nome e telefone, com autorização.</small>
        </div>
        <i>→</i>
        <div>
          <span className="step">2</span>
          <strong>Nós cuidamos</strong>
          <small>Acompanhamento geral e sigiloso.</small>
        </div>
        <i>→</i>
        <div>
          <span className="step">3</span>
          <strong>Benefício interno</strong>
          <small>Crédito válido por seis meses.</small>
        </div>
      </div>
      <BenefitRules />
    </Content>
  );
}

function CommercialView({
  tab,
  referrals,
  leads,
  transactions,
  treatments,
  bonusRate,
  bonusPayments,
  metrics,
  search,
  setSearch,
  onSelect,
  onSelectLead,
  onNewLead,
}: {
  tab: string;
  referrals: Referral[];
  leads: Referral[];
  transactions: Transaction[];
  treatments: ClosedTreatment[];
  bonusRate: number;
  bonusPayments: Record<number, BonusPayment>;
  metrics: { total: number; scheduled: number; converted: number };
  search: string;
  setSearch: (s: string) => void;
  onSelect: (n: number) => void;
  onSelectLead: (n: number) => void;
  onNewLead: () => void;
}) {
  if (tab === "Carteira de pacientes") return <CommercialCredits transactions={transactions} />;
  if (tab === "Leads") return <CrmPipeline title="CRM de leads" subtitle="Organize contatos vindos de campanhas, site e outros canais." items={leads} treatments={treatments} onSelect={onSelectLead} onNew={onNewLead} />;
  if (tab === "Bonificação") return <PersonalBonusView treatments={treatments} rate={bonusRate} payments={bonusPayments} owner="Fernanda" />;
  if (tab === "Equipe") return <TeamView treatments={treatments} rate={bonusRate} payments={bonusPayments} />;
  return (
    <Content>
      <div className="commercial-head">
        <div>
          <span className="eyebrow dark">PAINEL COMERCIAL</span>
          <h1>{tab === "Indicações" ? "Todas as indicações" : "Bom dia, Fernanda"}</h1>
          <p className="lead">Acompanhe oportunidades e mantenha pacientes informados.</p>
        </div>
        <div className="live">
          <span /> Atualizações em tempo real
        </div>
      </div>
      <div className="metrics">
        <Metric label="Indicações ativas" value={metrics.total} note="2 novas nesta semana" />
        <Metric label="Agendamentos" value={metrics.scheduled} note="nas etapas avançadas" />
        <Metric label="Conversão" value={`${Math.round((metrics.converted / metrics.total) * 100)}%`} note="tratamentos fechados" />
        <Metric label="Créditos gerados" value={money(420)} note="após início confirmado" />
      </div>
      <div className="pipeline-card">
        <div className="table-head">
          <div>
            <h2>Pipeline de indicações</h2>
            <p>Selecione uma pessoa para registrar o próximo passo.</p>
          </div>
          <label className="search">
            ⌕<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nome ou telefone" />
          </label>
        </div>
        <div className="pipeline-scroll">
          <div className="pipeline">
            {stages.map((stage) => (
              <div className="column" key={stage}>
                <div className="column-title">
                  <span className={`dot s${stages.indexOf(stage)}`} />
                  <strong>{stage}</strong>
                  <b>{referrals.filter((r) => r.stage === stage).length}</b>
                </div>
                {referrals
                  .filter((r) => r.stage === stage)
                  .map((r) => (
                    <button className="lead-card" key={r.id} onClick={() => onSelect(r.id)}>
                      <div>
                        <span className="mini-avatar">{initials(r.name)}</span>
                        <strong>{r.name}</strong>
                      </div>
                      <small>{r.phone}</small>
                      <p>{r.response}</p>
                      <footer>
                        <span>{r.date}</span>
                        <span>{r.owner}</span>
                      </footer>
                    </button>
                  ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Content>
  );
}

function CrmPipeline({ title, subtitle, items, treatments, onSelect, onNew }: { title: string; subtitle: string; items: Referral[]; treatments: ClosedTreatment[]; onSelect: (n: number) => void; onNew: () => void }) {
  const scheduled = items.filter((i) => stages.indexOf(i.stage) >= stages.indexOf("Agendado")).length;
  const attended = items.filter((i) => stages.indexOf(i.stage) >= stages.indexOf("Compareceu")).length;
  const open = items.filter((i) => i.stage === "Orçamentos em aberto").length;
  const closed = items.filter((i) => stages.indexOf(i.stage) >= stages.indexOf("Fechou tratamento")).length;
  const leadTreatments = treatments.filter((t) => t.origin === "Lead");
  const revenue = leadTreatments.reduce((s, t) => s + t.value, 0);
  const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "0%");
  const julyRevenue = 20400;
  const maxRevenue = Math.max(julyRevenue, revenue, 1);
  const perLead = items.length ? revenue / items.length : 0;
  return (
    <Content>
      <div className="commercial-head">
        <div>
          <span className="eyebrow dark">LEADS</span>
          <h1>{title}</h1>
          <p className="lead">{subtitle}</p>
        </div>
        <button className="primary" onClick={onNew}>
          + Novo lead
        </button>
      </div>
      <div className="crm-kpis">
        <Metric label="Taxa de agendamento" value={pct(scheduled, items.length)} note={`${scheduled} de ${items.length} leads`} />
        <Metric label="Comparecimento" value={pct(attended, scheduled)} note={`${attended} de ${scheduled} agendados`} />
        <Metric label="Taxa de fechamento" value={pct(closed, attended)} note={`${closed} de ${attended} comparecimentos`} />
        <Metric label="Faturamento por lead" value={money(perLead)} note={`${money(revenue)} faturados`} />
      </div>
      <div className="monthly-revenue">
        <div className="revenue-heading">
          <small>FATURAMENTO POR MÊS / LEAD</small>
          <strong>Comparativo mensal</strong>
          <span>Atualização automática ao fechar ou iniciar um tratamento.</span>
        </div>
        <div className="month-card">
          <div>
            <span>Julho 2026</span>
            <strong>{money(julyRevenue)}</strong>
            <small>9 leads · {money(julyRevenue / 9)} por lead</small>
          </div>
          <div className="month-bar">
            <i style={{ width: `${Math.max(8, (julyRevenue / maxRevenue) * 100)}%` }} />
          </div>
        </div>
        <div className="month-card current">
          <div>
            <span>Agosto 2026</span>
            <strong>{money(revenue)}</strong>
            <small>
              {items.length} leads · {money(perLead)} por lead
            </small>
          </div>
          <div className="month-bar">
            <i style={{ width: `${Math.max(revenue ? 8 : 0, (revenue / maxRevenue) * 100)}%` }} />
          </div>
        </div>
      </div>
      <div className="open-budget-note">
        <span>{open}</span>
        <div>
          <strong>Orçamentos em aberto</strong>
          <small>Leads que compareceram e estão avaliando a proposta.</small>
        </div>
      </div>
      <div className="pipeline-card">
        <div className="table-head">
          <div>
            <h2>Pipeline comercial</h2>
            <p>Clique em um lead para atualizar a etapa e registrar interações.</p>
          </div>
          <span className="secure-label">Histórico completo por contato</span>
        </div>
        <div className="pipeline-scroll">
          <div className="pipeline">
            {stages.map((stage) => (
              <div className="column" key={stage}>
                <div className="column-title">
                  <span className={`dot s${stages.indexOf(stage)}`} />
                  <strong>{stage}</strong>
                  <b>{items.filter((i) => i.stage === stage).length}</b>
                </div>
                {items
                  .filter((i) => i.stage === stage)
                  .map((item) => (
                    <button className="lead-card" key={item.id} onClick={() => onSelect(item.id)}>
                      <div>
                        <span className="mini-avatar">{initials(item.name)}</span>
                        <strong>{item.name}</strong>
                      </div>
                      <small>{item.phone}</small>
                      <span className="interest-tag">{item.interest}</span>
                      <p>{item.response}</p>
                      <footer>
                        <span>{item.interactions?.length || 0} interações</span>
                        <span>{item.owner}</span>
                      </footer>
                    </button>
                  ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Content>
  );
}

function PersonalBonusView({ treatments, rate, payments, owner }: { treatments: ClosedTreatment[]; rate: number; payments: Record<number, BonusPayment>; owner: string }) {
  const own = treatments.filter((t) => t.owner === owner);
  const total = own.reduce((s, t) => s + t.value, 0);
  const due = (total * rate) / 100;
  const paid = own.reduce((s, t) => s + (payments[t.id]?.paid || 0), 0);
  return (
    <Content>
      <div className="commercial-head">
        <div>
          <span className="eyebrow dark">MINHA BONIFICAÇÃO</span>
          <h1>Seus resultados, {owner}</h1>
          <p className="lead">Esta área é privada. Somente seus próprios valores são exibidos.</p>
        </div>
        <span className="privacy-badge">🔒 Visível somente para você</span>
      </div>
      <div className="bonus-summary four">
        <Metric label="Meus tratamentos" value={own.length} note="fechamentos atribuídos a você" />
        <Metric label="Meu faturamento" value={money(total)} note="vendas realizadas" />
        <Metric label="Bonificação prevista" value={money(due)} note={`percentual definido: ${rate}%`} />
        <Metric label="Saldo a receber" value={money(Math.max(0, due - paid))} note={`${money(paid)} já pagos`} />
      </div>
      <div className="bonus-table-card">
        <div className="table-head">
          <div>
            <h2>Meu histórico de bonificações</h2>
            <p>Consulte os valores; pagamentos são registrados pelo administrador.</p>
          </div>
        </div>
        <div className="usage-table">
          <div className="usage-header personal-cols">
            <span>Paciente / tratamento</span>
            <span>Data</span>
            <span>Venda</span>
            <span>Bonificação</span>
            <span>Situação</span>
          </div>
          {own.map((t) => {
            const itemDue = (t.value * rate) / 100;
            const itemPaid = payments[t.id]?.paid || 0;
            return (
              <div className="usage-row personal-cols" key={t.id}>
                <span>
                  <strong>{t.patient}</strong>
                  <small>{t.treatment}</small>
                </span>
                <span>{t.date}</span>
                <strong>{money(t.value)}</strong>
                <strong>{money(itemDue)}</strong>
                <span className={itemPaid >= itemDue ? "pay-status paid" : "pay-status"}>{itemPaid >= itemDue ? "Pago" : `${money(itemDue - itemPaid)} pendente`}</span>
              </div>
            );
          })}
        </div>
      </div>
    </Content>
  );
}

function AdminBonusView({ treatments, rate, setRate, payments, onPay }: { treatments: ClosedTreatment[]; rate: number; setRate: (n: number) => void; payments: Record<number, BonusPayment>; onPay: (id: number, amount: number) => void }) {
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const totalSales = treatments.reduce((s, t) => s + t.value, 0);
  const totalBonus = (totalSales * rate) / 100;
  const totalPaid = Object.values(payments).reduce((s, p) => s + p.paid, 0);
  return (
    <Content>
      <div className="commercial-head">
        <div>
          <span className="eyebrow dark">BONIFICAÇÃO COMERCIAL</span>
          <h1>Pagamentos da equipe</h1>
          <p className="lead">Acompanhe valores previstos, pagos e pendentes.</p>
        </div>
        <div className="bonus-config">
          <label>
            Percentual da bonificação
            <input type="number" min="0" max="100" step="0.1" value={rate} onChange={(e) => setRate(Number(e.target.value))} />
            <span>%</span>
          </label>
          <small>Alterações recalculam os valores automaticamente.</small>
        </div>
      </div>
      <div className="bonus-summary four">
        <Metric label="Valor total vendido" value={money(totalSales)} note="todos os pacientes" />
        <Metric label="Bonificação prevista" value={money(totalBonus)} note={`percentual de ${rate}%`} />
        <Metric label="Valor pago" value={money(totalPaid)} note="com baixa registrada" />
        <Metric label="Saldo pendente" value={money(Math.max(0, totalBonus - totalPaid))} note="a pagar para a equipe" />
      </div>
      <div className="bonus-table-card">
        <div className="table-head">
          <div>
            <h2>Controle de pagamentos</h2>
            <p>Informe o valor pago e dê baixa parcial ou integral.</p>
          </div>
          <span className="secure-label">Percentual atual: {rate}%</span>
        </div>
        <div className="payment-list">
          {treatments.map((t) => {
            const due = (t.value * rate) / 100;
            const paid = payments[t.id]?.paid || 0;
            const balance = Math.max(0, due - paid);
            return (
              <div className="payment-card" key={t.id}>
                <div className="payment-main">
                  <div className="usage-patient">
                    <span className="mini-avatar">{initials(t.owner)}</span>
                    <span>
                      <strong>{t.owner}</strong>
                      <small>
                        {t.patient} · {t.treatment}
                      </small>
                    </span>
                  </div>
                  <div>
                    <small>VENDA</small>
                    <strong>{money(t.value)}</strong>
                  </div>
                  <div>
                    <small>PREVISTO</small>
                    <strong>{money(due)}</strong>
                  </div>
                  <div>
                    <small>PAGO</small>
                    <strong className="paid-value">{money(paid)}</strong>
                  </div>
                  <div>
                    <small>PENDENTE</small>
                    <strong className="usage-value">{money(balance)}</strong>
                  </div>
                  <span className={balance === 0 ? "pay-status paid" : "pay-status"}>{balance === 0 ? "Pago" : "Pendente"}</span>
                </div>
                <div className="payment-action">
                  <span>{payments[t.id]?.date ? `Última baixa: ${payments[t.id].date}` : "Nenhum pagamento registrado"}</span>
                  <label>
                    Valor pago agora
                    <input type="number" min="0" max={balance} value={drafts[t.id] || ""} onChange={(e) => setDrafts((d) => ({ ...d, [t.id]: e.target.value }))} placeholder={money(balance)} />
                  </label>
                  <button
                    className="secondary"
                    disabled={balance === 0}
                    onClick={() => {
                      onPay(t.id, Number(drafts[t.id] || balance));
                      setDrafts((d) => ({ ...d, [t.id]: "" }));
                    }}
                  >
                    Dar baixa
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Content>
  );
}

function TeamView({ treatments, rate, payments }: { treatments: ClosedTreatment[]; rate: number; payments: Record<number, BonusPayment> }) {
  const owner = "Fernanda";
  const sales = treatments.filter((t) => t.owner === owner);
  const revenue = sales.reduce((s, t) => s + t.value, 0);
  const bonus = sales.reduce((s, t) => s + (t.value * rate) / 100, 0);
  const paid = sales.reduce((s, t) => s + (payments[t.id]?.paid || 0), 0);
  return (
    <Content>
      <div className="commercial-head">
        <div>
          <span className="eyebrow dark">MEU DESEMPENHO</span>
          <h1>Resultados individuais</h1>
          <p className="lead">Dados restritos ao colaborador conectado.</p>
        </div>
        <span className="privacy-badge">🔒 Perfil de Fernanda Costa</span>
      </div>
      <div className="team-grid single">
        <div className="member-card">
          <div className="member-head">
            <span className="mini-avatar large">FC</span>
            <div>
              <h2>Fernanda Costa</h2>
              <small>Consultora comercial · Ativa</small>
            </div>
          </div>
          <div className="member-stats">
            <div>
              <small>Tratamentos</small>
              <strong>{sales.length}</strong>
            </div>
            <div>
              <small>Faturamento</small>
              <strong>{money(revenue)}</strong>
            </div>
            <div>
              <small>Bonificação</small>
              <strong>{money(bonus)}</strong>
            </div>
            <div>
              <small>Pago</small>
              <strong>{money(paid)}</strong>
            </div>
          </div>
          <div className="performance-bar">
            <i style={{ width: "82%" }} />
          </div>
          <small className="conversion-label">Sua conversão individual: 38%</small>
        </div>
      </div>
      <div className="team-table-card">
        <div className="table-head">
          <div>
            <h2>Meus tratamentos fechados</h2>
            <p>Nenhum resultado de outro colaborador é exibido.</p>
          </div>
        </div>
        <div className="usage-table">
          <div className="usage-header team-cols">
            <span>Paciente</span>
            <span>Tratamento</span>
            <span>Data</span>
            <span>Valor</span>
          </div>
          {sales.map((t) => (
            <div className="usage-row team-cols" key={t.id}>
              <strong>{t.patient}</strong>
              <span>{t.treatment}</span>
              <span>{t.date}</span>
              <strong>{money(t.value)}</strong>
            </div>
          ))}
        </div>
      </div>
    </Content>
  );
}

function AdminPerformance({ users, leads, referrals, treatments, rate }: { users: ClinicUser[]; leads: Referral[]; referrals: Referral[]; treatments: ClosedTreatment[]; rate: number }) {
  const members = ["Fernanda", "Lucas"];
  const revenue = treatments.reduce((s, t) => s + t.value, 0);
  const sources = [...new Set(leads.map((l) => l.source || "Não informado"))];
  const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "0%");
  function funnel(items: Referral[], origin: "Lead" | "Indicação", owner: string) {
    const own = items.filter((i) => i.owner === owner);
    const scheduled = own.filter((i) => stages.indexOf(i.stage) >= stages.indexOf("Agendado")).length;
    const attended = own.filter((i) => stages.indexOf(i.stage) >= stages.indexOf("Compareceu")).length;
    const closed = own.filter((i) => stages.indexOf(i.stage) >= stages.indexOf("Fechou tratamento")).length;
    const open = own.filter((i) => i.stage === "Orçamentos em aberto").length;
    const billed = treatments.filter((t) => t.owner === owner && t.origin === origin).reduce((s, t) => s + t.value, 0);
    return { count: own.length, scheduled: pct(scheduled, own.length), attended: pct(attended, scheduled), closed: pct(closed, attended), open, billed, average: own.length ? billed / own.length : 0 };
  }
  return (
    <Content>
      <div className="commercial-head">
        <div>
          <span className="eyebrow dark">ADMINISTRADOR</span>
          <h1>Desempenho da equipe</h1>
          <p className="lead">Leads e pacientes indicados, comparados por colaborador.</p>
        </div>
        <div className="admin-filter">
          <label>
            Período
            <select defaultValue="Agosto 2026">
              <option>Agosto 2026</option>
              <option>Julho 2026</option>
              <option>Últimos 90 dias</option>
            </select>
          </label>
          <span className="admin-badge">Acesso exclusivo</span>
        </div>
      </div>
      <div className="admin-metrics">
        <Metric label="Usuários ativos" value={users.filter((u) => u.status === "Ativo").length} note={`${users.length} cadastrados`} />
        <Metric label="Oportunidades" value={leads.length + referrals.length} note={`${leads.length} leads · ${referrals.length} indicações`} />
        <Metric label="Faturamento acompanhado" value={money(revenue)} note={`${treatments.length} tratamentos`} />
        <Metric label="Bonificação vigente" value={`${rate}%`} note="editável nas regras" />
      </div>
      <div className="admin-team-grid">
        {members.map((name) => {
          const lead = funnel(leads, "Lead", name);
          const indication = funnel(referrals, "Indicação", name);
          const total = lead.billed + indication.billed;
          return (
            <div className="admin-member expanded" key={name}>
              <div className="member-head">
                <span className="mini-avatar large">{initials(name)}</span>
                <div>
                  <h2>
                    {name} {name === "Fernanda" ? "Costa" : "Almeida"}
                  </h2>
                  <small>Comercial · Ativo</small>
                </div>
                <strong>{money(total)}</strong>
              </div>
              <div className="funnel-comparison">
                <FunnelMetrics title="Leads" data={lead} />
                <FunnelMetrics title="Pacientes indicados" data={indication} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="admin-bottom-grid">
        <div className="source-panel">
          <div className="table-head">
            <div>
              <h2>Origem dos leads</h2>
              <p>Distribuição dos canais de aquisição.</p>
            </div>
          </div>
          {sources.map((source) => {
            const count = leads.filter((l) => (l.source || "Não informado") === source).length;
            return (
              <div className="source-row" key={source}>
                <span>{source}</span>
                <div>
                  <i style={{ width: `${(count / leads.length) * 100}%` }} />
                </div>
                <strong>{count}</strong>
              </div>
            );
          })}
        </div>
        <div className="admin-panels">
          <div>
            <h2>Leads + indicações</h2>
            <p>As métricas são calculadas separadamente para não misturar os dois funis.</p>
            <span>{leads.length + referrals.length} oportunidades acompanhadas</span>
          </div>
          <div>
            <h2>Regras financeiras</h2>
            <p>Faturamento considera tratamentos fechados em cada origem.</p>
            <span>Total: {money(revenue)}</span>
          </div>
        </div>
      </div>
    </Content>
  );
}

function FunnelMetrics({ title, data }: { title: string; data: { count: number; scheduled: string; attended: string; closed: string; open: number; billed: number; average: number } }) {
  return (
    <section className="funnel-block">
      <div className="funnel-title">
        <strong>{title}</strong>
        <span>{data.count} oportunidades</span>
      </div>
      <div className="admin-member-kpis">
        <div>
          <small>Agendamento</small>
          <strong>{data.scheduled}</strong>
        </div>
        <div>
          <small>Comparecimento</small>
          <strong>{data.attended}</strong>
        </div>
        <div>
          <small>Fechamento</small>
          <strong>{data.closed}</strong>
        </div>
        <div>
          <small>Orçamentos abertos</small>
          <strong>{data.open}</strong>
        </div>
        <div>
          <small>Faturamento</small>
          <strong>{money(data.billed)}</strong>
        </div>
        <div>
          <small>Faturamento / oportunidade</small>
          <strong>{money(data.average)}</strong>
        </div>
      </div>
    </section>
  );
}

function AdminPatientCredits({ transactions, onRenew }: { transactions: Transaction[]; onRenew: (id: number) => void }) {
  const patients = [...new Set(transactions.map((t) => t.patient))];
  const validTotal = transactions.filter((t) => t.kind === "Crédito" && !creditExpired(t)).reduce((s, t) => s + t.value, 0);
  const expiredTotal = transactions.filter(creditExpired).reduce((s, t) => s + t.value, 0);
  return (
    <Content>
      <div className="commercial-head">
        <div>
          <span className="eyebrow dark">ADMINISTRADOR</span>
          <h1>Créditos dos pacientes</h1>
          <p className="lead">Controle saldos, vencimentos automáticos e renovações excepcionais.</p>
        </div>
        <span className="automation-badge">✓ Expiração automática ativa · 6 meses</span>
      </div>
      <div className="admin-metrics">
        <Metric label="Pacientes com carteira" value={patients.length} note="cadastros com movimentação" />
        <Metric label="Créditos válidos" value={money(validTotal)} note="antes dos usos registrados" />
        <Metric label="Créditos expirados" value={money(expiredTotal)} note="bloqueados automaticamente" />
        <Metric label="Regra de validade" value="6 meses" note="a partir da liberação" />
      </div>
      <div className="patient-credit-list">
        {patients.map((patient) => {
          const items = transactions.filter((t) => t.patient === patient);
          const balance = items.reduce((s, t) => s + (creditExpired(t) ? 0 : t.value), 0);
          const lots = items.filter((t) => t.kind === "Crédito");
          return (
            <section className="patient-credit-card" key={patient}>
              <header>
                <div className="usage-patient">
                  <span className="mini-avatar large">{initials(patient)}</span>
                  <span>
                    <strong>{patient}</strong>
                    <small>
                      {lots.length} lote{lots.length === 1 ? "" : "s"} de benefício
                    </small>
                  </span>
                </div>
                <div>
                  <small>SALDO VÁLIDO</small>
                  <strong>{money(Math.max(0, balance))}</strong>
                </div>
              </header>
              <div className="credit-lot-header">
                <span>Origem</span>
                <span>Liberação</span>
                <span>Vencimento</span>
                <span>Valor</span>
                <span>Status / ação</span>
              </div>
              {lots.map((lot) => {
                const expired = creditExpired(lot);
                const days = daysUntil(lot.expiresAt);
                return (
                  <div className="credit-lot" key={lot.id}>
                    <strong>{lot.title}</strong>
                    <span>{formatDate(lot.releasedAt)}</span>
                    <span>
                      {formatDate(lot.expiresAt)}
                      {!expired && days <= 30 && <small>Vence em {Math.max(0, days)} dias</small>}
                    </span>
                    <strong>{money(lot.value)}</strong>
                    <div>
                      <span className={`credit-state ${expired ? "expired" : days <= 30 ? "warning" : "active"}`}>{expired ? "Expirado" : days <= 30 ? "A vencer" : "Ativo"}</span>
                      {expired && (
                        <button className="secondary" onClick={() => onRenew(lot.id)}>
                          Renovar por 6 meses
                        </button>
                      )}
                      {lot.renewedAt && <small>Renovado em {formatDate(lot.renewedAt)}</small>}
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
      <div className="admin-expiry-note">
        Ao atingir a data de vencimento, o lote deixa automaticamente de compor o saldo disponível. A renovação é uma ação exclusiva do administrador e cria um novo prazo de seis meses a partir da data da renovação.
      </div>
    </Content>
  );
}

function AdminView({
  tab,
  users,
  rate,
  setRate,
  treatments,
  leads,
  referrals,
  payments,
  onPay,
  onStatus,
  onRole,
  transactions,
  onRenewCredit,
}: {
  tab: string;
  users: ClinicUser[];
  rate: number;
  setRate: (n: number) => void;
  treatments: ClosedTreatment[];
  leads: Referral[];
  referrals: Referral[];
  payments: Record<number, BonusPayment>;
  onPay: (id: number, amount: number) => void;
  onStatus: (id: number, status: ClinicUser["status"]) => void;
  onRole: (id: number, role: ClinicUser["role"]) => void;
  transactions: Transaction[];
  onRenewCredit: (id: number) => void;
}) {
  if (tab === "Créditos dos pacientes") return <AdminPatientCredits transactions={transactions} onRenew={onRenewCredit} />;
  if (tab === "Pagamentos da equipe") return <AdminBonusView treatments={treatments} rate={rate} setRate={setRate} payments={payments} onPay={onPay} />;
  if (tab === "Regras financeiras") {
    return (
      <Content>
        <div className="commercial-head">
          <div>
            <span className="eyebrow dark">ADMINISTRADOR</span>
            <h1>Regras financeiras</h1>
            <p className="lead">Configure bonificações e políticas do programa.</p>
          </div>
        </div>
        <div className="admin-rule-card">
          <div>
            <span className="rule-icon">%</span>
            <div>
              <h2>Bonificação da equipe comercial</h2>
              <p>Percentual aplicado sobre todos os tratamentos fechados.</p>
            </div>
          </div>
          <label>
            Percentual vigente
            <input type="number" min="0" max="100" step="0.1" value={rate} onChange={(e) => setRate(Number(e.target.value))} />
            <span>%</span>
          </label>
          <div className="rule-preview">
            <span>Exemplo sobre uma venda de R$ 10.000</span>
            <strong>{money((10000 * rate) / 100)}</strong>
          </div>
        </div>
      </Content>
    );
  }
  if (tab === "Usuários e acessos") {
    return (
      <Content>
        <div className="commercial-head">
          <div>
            <span className="eyebrow dark">ADMINISTRADOR</span>
            <h1>Usuários, acessos e permissões</h1>
            <p className="lead">Controle perfis, bloqueios e cancelamentos.</p>
          </div>
          <button className="primary">+ Novo usuário</button>
        </div>
        <div className="owner-protection">
          <span>◆</span>
          <div>
            <strong>Administrador proprietário protegido</strong>
            <small>Renato Bruggemann não pode ser bloqueado, cancelado, excluído ou ter o perfil alterado por nenhum administrador.</small>
          </div>
        </div>
        <div className="users-card">
          <div className="users-header">
            <span>Usuário</span>
            <span>Perfil / permissão</span>
            <span>Último acesso</span>
            <span>Status</span>
            <span>Ações</span>
          </div>
          {users.map((u) => (
            <div className={`user-row ${u.owner ? "owner-row" : ""}`} key={u.id}>
              <div className="usage-patient">
                <span className="mini-avatar">{initials(u.name)}</span>
                <span>
                  <strong>
                    {u.name} {u.owner && <em>Proprietário</em>}
                  </strong>
                  <small>{u.email}</small>
                </span>
              </div>
              {u.owner ? (
                <span className="locked-role">Administrador 🔒</span>
              ) : (
                <select className="role-select" value={u.role} onChange={(e) => onRole(u.id, e.target.value as ClinicUser["role"])}>
                  <option>Paciente</option>
                  <option>Comercial</option>
                  <option>Administrador</option>
                </select>
              )}
              <span>{u.lastAccess}</span>
              <span className={`user-status ${u.status.toLowerCase()}`}>{u.status}</span>
              <div className="user-actions">
                {u.owner ? (
                  <span className="protected-access">Acesso permanente</span>
                ) : (
                  <>
                    <button onClick={() => onStatus(u.id, "Ativo")}>Ativar</button>
                    <button onClick={() => onStatus(u.id, "Bloqueado")}>Bloquear</button>
                    <button className="danger" onClick={() => onStatus(u.id, "Cancelado")}>
                      Cancelar
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </Content>
    );
  }
  return <AdminPerformance users={users} leads={leads} referrals={referrals} treatments={treatments} rate={rate} />;
}

function CommercialCredits({ transactions }: { transactions: Transaction[] }) {
  const used = transactions.filter((t) => t.kind === "Uso");
  const total = used.reduce((sum, t) => sum + Math.abs(t.value), 0);
  const patients = new Set(used.map((t) => t.patient)).size;
  return (
    <Content>
      <div className="commercial-head">
        <div>
          <span className="eyebrow dark">CARTEIRA DE PACIENTES</span>
          <h1>Créditos utilizados</h1>
          <p className="lead">Consulte onde, quando e por quem os benefícios foram utilizados.</p>
        </div>
        <div className="live">
          <span /> Histórico atualizado
        </div>
      </div>
      <div className="credit-summary">
        <Metric label="Total utilizado" value={money(total)} note={`${used.length} utilizações registradas`} />
        <Metric label="Pacientes beneficiados" value={patients} note="com uso de créditos" />
        <Metric label="Uso médio" value={money(total / (used.length || 1))} note="por tratamento" />
      </div>
      <div className="credit-usage-card">
        <div className="table-head">
          <div>
            <h2>Histórico de utilização</h2>
            <p>Registros financeiros dos créditos aplicados em tratamentos.</p>
          </div>
          <span className="secure-label">🔒 Acesso restrito ao comercial</span>
        </div>
        <div className="usage-table">
          <div className="usage-header">
            <span>Paciente</span>
            <span>Tratamento</span>
            <span>Data de utilização</span>
            <span>Créditos utilizados</span>
          </div>
          {used.map((t) => (
            <div className="usage-row" key={t.id}>
              <div className="usage-patient">
                <span className="mini-avatar">{initials(t.patient)}</span>
                <strong>{t.patient}</strong>
              </div>
              <span className="treatment-name">{t.treatment || t.title}</span>
              <span className="usage-date">{t.date}</span>
              <strong className="usage-value">{money(Math.abs(t.value))}</strong>
            </div>
          ))}
        </div>
        <div className="usage-foot">Os valores exibidos correspondem apenas a créditos efetivamente utilizados e não incluem créditos disponíveis.</div>
      </div>
    </Content>
  );
}

function ReferralRow({ referral: r, onClick }: { referral: Referral; onClick: () => void }) {
  const stage = publicStageFor(r);
  const idx = publicStages.indexOf(stage);
  return (
    <button className="referral-row" onClick={onClick}>
      <span className="person-avatar">{initials(r.name)}</span>
      <div className="person-info">
        <strong>{r.name}</strong>
        <small>
          Indicada em {r.date} · {maskPhone(r.phone)}
        </small>
      </div>
      <div className="progress">
        <div>
          {publicStages.map((_, i) => (
            <i className={i <= idx ? "done" : ""} key={i} />
          ))}
        </div>
        <small>{publicStageNotes[stage]}</small>
      </div>
      <span className={`status p${idx}`}>{stage}</span>
      <b>›</b>
    </button>
  );
}
function BenefitRules() {
  return (
    <div className="benefit-rules">
      <div>
        <span>✓</span>
        <strong>Créditos internos do programa de benefícios</strong>
      </div>
      <ul>
        <li>Uso exclusivo em tratamentos na clínica.</li>
        <li>Não podem ser sacados nem convertidos em dinheiro.</li>
        <li>Uso pelo paciente indicador ou transferência somente para parente de primeiro grau.</li>
        <li>Validade de seis meses a partir da liberação.</li>
      </ul>
    </div>
  );
}
function CreditExpiryNotice({ transactions }: { transactions: Transaction[] }) {
  const credits = transactions.filter((t) => t.kind === "Crédito" && !creditExpired(t) && t.expiresAt).sort((a, b) => a.expiresAt!.localeCompare(b.expiresAt!));
  const balance = transactions.reduce((s, t) => s + (creditExpired(t) ? 0 : t.value), 0);
  if (!credits.length || balance <= 0) {
    return (
      <div className="expiry-notice expired">
        <span>!</span>
        <div>
          <strong>Você não possui créditos válidos no momento</strong>
          <small>Créditos vencidos são bloqueados automaticamente e somente a administração pode renová-los.</small>
        </div>
      </div>
    );
  }
  const next = credits[0];
  const expiring = Math.min(next.value, balance);
  const days = daysUntil(next.expiresAt);
  return (
    <div className={`expiry-notice ${days <= 30 ? "urgent" : ""}`}>
      <span>◷</span>
      <div>
        <strong>
          {money(expiring)} expiram em {formatDate(next.expiresAt)}
        </strong>
        <small>{days > 0 ? `Faltam ${days} dias para utilizar este benefício.` : "Este benefício expira hoje."} O vencimento ocorre automaticamente.</small>
      </div>
    </div>
  );
}
function Wallet({ balance, transactions }: { balance: number; transactions: Transaction[] }) {
  return (
    <div className="wallet-layout">
      <div className="wallet-card">
        <small>CRÉDITOS INTERNOS DISPONÍVEIS</small>
        <strong>{money(balance)}</strong>
        <span>Uso exclusivo na clínica · sem saque</span>
        <div className="wallet-shape" />
      </div>
      <div className="history">
        <h2>Histórico de benefícios</h2>
        {transactions.map((t) => (
          <div className="transaction" key={t.id}>
            <span className={t.kind === "Crédito" ? "credit" : "debit"}>{t.kind === "Crédito" ? "+" : "−"}</span>
            <div>
              <strong>{t.title}</strong>
              <small>
                {t.date} · {t.kind === "Crédito" ? "Crédito interno" : "Uso em tratamento"}
              </small>
            </div>
            <b className={t.value > 0 ? "positive" : ""}>
              {t.value > 0 ? "+" : ""}
              {money(t.value)}
            </b>
          </div>
        ))}
      </div>
    </div>
  );
}
function Metric({ label, value, note }: { label: string; value: string | number; note: string }) {
  return (
    <div className="metric">
      <small>{label}</small>
      <strong>{value}</strong>
      <span>↗ {note}</span>
    </div>
  );
}
function InfoCard({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="info-card">
      <span>{icon}</span>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}
function Content({ children }: { children: React.ReactNode }) {
  return <div className="content">{children}</div>;
}
function Modal({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <button className="close" onClick={onClose}>
          ×
        </button>
        <h2>{title}</h2>
        <p>{subtitle}</p>
        {children}
      </div>
    </div>
  );
}
function ReferralDrawer({ referral: r, commercial, leadMode = false, onClose, onUpdate }: { referral: Referral; commercial: boolean; leadMode?: boolean; onClose: () => void; onUpdate: (p: Partial<Referral>) => void }) {
  const [value, setValue] = useState(r.value || 0);
  const [interactionType, setInteractionType] = useState("Ligação");
  const [interactionNote, setInteractionNote] = useState("");
  function addInteraction(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const count = (r.interactions?.length || 0) + 1;
    const now = new Date();
    const date = `Hoje · ${now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
    const interaction: Interaction = { id: Date.now(), type: `${interactionType} ${count}`, date, note: interactionNote, owner: "Fernanda" };
    onUpdate({ interactions: [interaction, ...(r.interactions || [])], response: interactionNote });
    setInteractionNote("");
  }
  if (!commercial) return <PublicReferralDrawer referral={r} onClose={onClose} />;
  return (
    <div
      className="drawer-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="drawer crm-drawer">
        <button className="close" onClick={onClose}>
          ×
        </button>
        <span className="mini-avatar large">{initials(r.name)}</span>
        <h2>{r.name}</h2>
        <p>{commercial ? r.phone : maskPhone(r.phone)}</p>
        {r.interest && <span className="interest-tag large-tag">Interesse: {r.interest}</span>}
        <div className="drawer-section">
          <small>ETAPA ATUAL</small>
          {commercial ? (
            <select value={r.stage} onChange={(e) => onUpdate({ stage: e.target.value as Stage })}>
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          ) : (
            <span className={`status s${stages.indexOf(r.stage)}`}>{r.stage}</span>
          )}
        </div>
        <div className="timeline compact">
          {stages.map((s, i) => (
            <div className={i <= stages.indexOf(r.stage) ? "reached" : ""} key={s}>
              <i>{i < stages.indexOf(r.stage) ? "✓" : i === stages.indexOf(r.stage) ? "●" : ""}</i>
              <span>
                <strong>{s}</strong>
                {i === stages.indexOf(r.stage) && <small>{r.response}</small>}
              </span>
            </div>
          ))}
        </div>
        {commercial && (
          <>
            <section className="interaction-section">
              <div className="drawer-title">
                <div>
                  <small>HISTÓRICO DE INTERAÇÕES</small>
                  <strong>{r.interactions?.length || 0} registros</strong>
                </div>
              </div>
              <form className="interaction-form" onSubmit={addInteraction}>
                <div>
                  <label>
                    Tipo de contato
                    <select value={interactionType} onChange={(e) => setInteractionType(e.target.value)}>
                      <option>Ligação</option>
                      <option>WhatsApp</option>
                      <option>E-mail</option>
                      <option>Consulta</option>
                      <option>Retorno</option>
                    </select>
                  </label>
                  <label>
                    Responsável
                    <input value="Fernanda" readOnly />
                  </label>
                </div>
                <label>
                  Observação da interação
                  <textarea required value={interactionNote} onChange={(e) => setInteractionNote(e.target.value)} placeholder="Registre o que foi conversado e o próximo passo..." />
                </label>
                <button className="secondary interaction-button">+ Salvar interação com data e hora</button>
              </form>
              <div className="interaction-history">
                {(r.interactions || []).map((item) => (
                  <div className="interaction-item" key={item.id}>
                    <i />
                    <div>
                      <div>
                        <strong>{item.type}</strong>
                        <span>{item.date}</span>
                      </div>
                      <p>{item.note}</p>
                      <small>Registrado por {item.owner}</small>
                    </div>
                  </div>
                ))}
                {!r.interactions?.length && <div className="empty-history">Nenhuma interação registrada. Adicione o primeiro contato acima.</div>}
              </div>
            </section>
            <label>
              Valor do tratamento
              <input type="number" value={value || ""} onChange={(e) => setValue(Number(e.target.value))} onBlur={() => onUpdate({ value })} placeholder="R$ 0,00" />
            </label>
            {!leadMode && (
              <div className="credit-rule">
                <span>5%</span>
                <div>
                  <strong>Crédito previsto: {money(value * 0.05)}</strong>
                  <small>Liberado apenas em “Iniciou tratamento”.</small>
                </div>
              </div>
            )}
            {leadMode && <div className="lead-note">Ao fechar o tratamento, este valor entra automaticamente na bonificação comercial.</div>}
          </>
        )}
        {!commercial && r.credit && (
          <div className="credit-rule">
            <span>✓</span>
            <div>
              <strong>{money(r.credit)} creditados</strong>
              <small>Benefício liberado na sua carteira.</small>
            </div>
          </div>
        )}
        <div className="data-note">🔒 Informações visíveis somente para pessoas autorizadas.</div>
      </aside>
    </div>
  );
}

function PublicReferralDrawer({ referral: r, onClose }: { referral: Referral; onClose: () => void }) {
  const stage = publicStageFor(r);
  const current = publicStages.indexOf(stage);
  return (
    <div
      className="drawer-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="drawer public-drawer">
        <button className="close" onClick={onClose}>
          ×
        </button>
        <span className="mini-avatar large">{initials(r.name)}</span>
        <h2>{r.name}</h2>
        <p>{maskPhone(r.phone)}</p>
        <div className="confidential-banner">
          <strong>Acompanhamento protegido</strong>
          <span>Para preservar o sigilo, exibimos somente o andamento geral da indicação. Nenhuma informação clínica, financeira ou de atendimento do indicado é compartilhada.</span>
        </div>
        <div className="drawer-section">
          <small>STATUS DO PROGRAMA</small>
          <span className={`status p${current}`}>{stage}</span>
        </div>
        <div className="timeline public-timeline">
          {publicStages.map((item, i) => (
            <div className={i <= current ? "reached" : ""} key={item}>
              <i>{i < current ? "✓" : i === current ? "●" : ""}</i>
              <span>
                <strong>{item}</strong>
                {i === current && <small>{publicStageNotes[item]}</small>}
              </span>
            </div>
          ))}
        </div>
        {stage === "Crédito liberado" && r.credit && (
          <div className="credit-rule">
            <span>✓</span>
            <div>
              <strong>{money(r.credit)} em créditos internos</strong>
              <small>Uso exclusivo em tratamentos na clínica. Validade de seis meses; sem saque ou conversão em dinheiro.</small>
            </div>
          </div>
        )}
        <BenefitRules />
        <div className="data-note">🔒 Programa de relacionamento e benefícios, com respeito ao sigilo profissional e à LGPD.</div>
      </aside>
    </div>
  );
}
