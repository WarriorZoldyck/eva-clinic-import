import React, { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../store/AuthContext";
import { useApp } from "../store/AppContext";
import {
  AccountStatus,
  addInteraction,
  addLeadInteraction,
  AppRole,
  createLead,
  createReferral,
  getAdminCreditControl,
  getAllProfiles,
  getCommercialReferrals,
  getMyProfile,
  getMyReferrals,
  getMyWallet,
  getStaffLeads,
  Profile,
  renewCredit,
  resetPassword,
  signIn,
  signOut,
  signUpPatient,
  subscribeToMyUpdates,
  updateLead,
  updateProfileAccess,
  updateReferral,
  useCredits as spendCredits,
} from "../services/indica-plus";
import "./IndicaMais.css";

type StageKey =
  | "new"
  | "contact_attempted"
  | "answered"
  | "response_recorded"
  | "scheduled"
  | "attended"
  | "open_quote"
  | "closed"
  | "treatment_started";

type StageLabel =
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

type DbInteraction = {
  id: string;
  channel: string;
  note: string;
  created_at: string;
  performed_by?: string;
};

type StaffReferral = {
  id: string;
  referrer_id: string;
  indicated_name: string;
  indicated_phone: string;
  internal_stage: StageKey;
  internal_response: string | null;
  assigned_to: string | null;
  treatment_value: number | null;
  treatment_name: string | null;
  credited_at: string | null;
  created_at: string;
  interactions?: DbInteraction[];
};

type PatientReferralRow = {
  id: string;
  referrer_id: string;
  indicated_name: string;
  created_at: string;
  public_status: PublicStage;
};

type StaffLead = {
  id: string;
  full_name: string;
  phone: string;
  source: string;
  interest: string | null;
  internal_stage: StageKey;
  internal_response: string | null;
  assigned_to: string | null;
  treatment_value: number | null;
  created_at: string;
  interactions?: DbInteraction[];
};

type WalletSummary = {
  patient_id: string;
  full_name: string;
  available_balance: number;
  next_expiration: string | null;
};

type CreditMovement = {
  id: string;
  kind: "release" | "use" | "expiration" | "renewal" | "adjustment";
  amount: number;
  treatment: string | null;
  beneficiary_name: string | null;
  relationship: string | null;
  note: string | null;
  created_at: string;
};

type AdminCreditLot = {
  id: string;
  patient_id: string;
  full_name: string;
  original_amount: number;
  remaining_amount: number;
  released_at: string;
  expires_at: string;
  renewed_at: string | null;
  renewal_reason: string | null;
  status: "active" | "expiring" | "expired";
};

const stageList: { key: StageKey; label: StageLabel }[] = [
  { key: "new", label: "Nova indicação" },
  { key: "contact_attempted", label: "Contato tentado" },
  { key: "answered", label: "Atendeu" },
  { key: "response_recorded", label: "Resposta registrada" },
  { key: "scheduled", label: "Agendado" },
  { key: "attended", label: "Compareceu" },
  { key: "open_quote", label: "Orçamentos em aberto" },
  { key: "closed", label: "Fechou tratamento" },
  { key: "treatment_started", label: "Iniciou tratamento" },
];

const stageIndex = (key: StageKey) => stageList.findIndex((s) => s.key === key);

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

function money(value: number) {
  return Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function initials(name: string) {
  return (name || "IN")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase() || "")
    .join("");
}
function formatDate(date?: string | null) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}
function formatDateTime(date?: string | null) {
  if (!date) return "—";
  const d = new Date(date);
  return `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })} · ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}
function daysUntil(date?: string | null) {
  if (!date) return 0;
  return Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
}

function translateError(err: unknown): string {
  const raw = err instanceof Error ? err.message : typeof err === "string" ? err : "Ocorreu um erro inesperado.";
  const msg = raw.toLowerCase();
  if (msg.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (msg.includes("email not confirmed")) return "Confirme seu e-mail antes de acessar o sistema.";
  if (msg.includes("user already registered")) return "Este e-mail já está cadastrado.";
  if (msg.includes("password should be at least")) return "A senha deve ter pelo menos 6 caracteres.";
  if (msg.includes("rate limit")) return "Muitas tentativas em sequência. Aguarde alguns instantes.";
  if (msg.includes("relation") && msg.includes("does not exist")) {
    return "As tabelas do Indica+ ainda não foram criadas no Supabase. Execute supabase/migrations/001_indica_mais.sql no SQL Editor.";
  }
  if (msg.includes("pgrst116") || msg.includes("0 rows")) {
    return "Perfil não encontrado. Verifique se o gatilho on_auth_user_created foi executado no Supabase.";
  }
  return raw;
}

export default function IndicaMais() {
  const { currentUser } = useAuth();
  const { state: evaState, dispatch: evaDispatch } = useApp();
  const [authLoading, setAuthLoading] = useState(true);
  const [isRemoteSession, setIsRemoteSession] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tab, setTab] = useState("Painel admin");
  const [toast, setToast] = useState("");
  const [errorBanner, setErrorBanner] = useState("");

  // Patient state
  const [myReferrals, setMyReferrals] = useState<PatientReferralRow[]>([]);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [movements, setMovements] = useState<CreditMovement[]>([]);
  const [selectedPublicReferral, setSelectedPublicReferral] = useState<PatientReferralRow | null>(null);

  // Staff (commercial & admin) state
  const [staffReferrals, setStaffReferrals] = useState<StaffReferral[]>([]);
  const [leads, setLeads] = useState<StaffLead[]>([]);
  const [selectedReferralId, setSelectedReferralId] = useState<string | null>(null);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Admin state
  const [adminCredits, setAdminCredits] = useState<AdminCreditLot[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [bonusRate, setBonusRate] = useState(1.5);
  const [renewTarget, setRenewTarget] = useState<AdminCreditLot | null>(null);

  // Modals
  const [modal, setModal] = useState<"referral" | "credit" | "lead" | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  }, []);

  const loadRoleData = useCallback(async (userProfile: Profile) => {
    if (userProfile.status !== "active") return;
    setDataLoading(true);
    setErrorBanner("");
    try {
      if (userProfile.role === "patient") {
        const [refs, walletData] = await Promise.all([getMyReferrals(), getMyWallet().catch(() => ({ wallet: null, movements: [] }))]);
        setMyReferrals(refs as PatientReferralRow[]);
        setWallet(walletData.wallet as WalletSummary | null);
        setMovements(walletData.movements as CreditMovement[]);
      } else if (userProfile.role === "commercial") {
        const [refs, leadRows] = await Promise.all([getCommercialReferrals(), getStaffLeads()]);
        setStaffReferrals(refs as StaffReferral[]);
        setLeads(leadRows as StaffLead[]);
      } else if (userProfile.role === "admin") {
        const [refs, leadRows, credits, allUsers] = await Promise.all([
          getCommercialReferrals(),
          getStaffLeads(),
          getAdminCreditControl(),
          getAllProfiles(),
        ]);
        setStaffReferrals(refs as StaffReferral[]);
        setLeads(leadRows as StaffLead[]);
        setAdminCredits(credits as AdminCreditLot[]);
        setProfiles(allUsers);
      }
    } catch (err) {
      setErrorBanner(translateError(err));
    } finally {
      setDataLoading(false);
    }
  }, []);

  const buildEvaProfile = useCallback((): Profile => ({
    id: currentUser?.id || "eva_user",
    full_name: currentUser?.name || "Equipe Eva Clinic",
    email: currentUser?.email || "",
    phone: "",
    role: "admin",
    status: "active",
    created_at: new Date().toISOString(),
  }), [currentUser]);

  const loadEvaIntegratedData = useCallback(() => {
    const evaLeads = Array.isArray(evaState?.leads) ? evaState.leads : [];
    const evaPatients = Array.isArray(evaState?.patients) ? evaState.patients : [];

    const stageToReferralStatus = (st: string): ReferralStatus => {
      if (st === "ganho") return "contract_closed";
      if (st === "orcamento") return "budget_presented";
      if (st === "avaliacao" || st === "compareceu") return "scheduled";
      if (st === "contato") return "contacted";
      if (st === "perdido") return "no_return";
      return "received";
    };

    const mappedReferrals: StaffReferral[] = evaLeads
      .filter((l: any) => l.source === "Indicação")
      .map((l: any) => ({
        id: l.id,
        referrer_id: l.referral?.referrerPatientId || "eva_ref",
        referrer_name: l.referral?.referrerName || "Paciente Indicador",
        referrer_phone: l.referral?.referrerPhone || "",
        referred_name: l.name,
        referred_phone: l.phone || "",
        status: stageToReferralStatus(l.stage),
        internal_response: l.notes || "",
        contract_value: Number(l.closedValue || l.proposalValue || l.value || 0),
        credit_amount: Number(l.referral?.bonusValue || 0),
        created_at: l.createdAt || new Date().toISOString(),
        updated_at: l.stageChangedAt || l.createdAt || new Date().toISOString(),
        interactions: (l.timeline || []).map((t: any) => ({
          id: t.id,
          channel: "CRM",
          note: t.text,
          created_at: t.at,
        })),
      }));

    const mappedLeads: StaffLead[] = evaLeads.map((l: any) => ({
      id: l.id,
      full_name: l.name,
      phone: l.phone || "",
      interest: l.interest || "Avaliação",
      source: l.source || "WhatsApp",
      stage: l.stage === "ganho" ? "closed" : l.stage === "orcamento" ? "budget" : l.stage === "avaliacao" ? "scheduled" : l.stage === "contato" ? "contacted" : l.stage === "perdido" ? "lost" : "new",
      notes: l.notes || "",
      created_at: l.createdAt || new Date().toISOString(),
      updated_at: l.stageChangedAt || l.createdAt || new Date().toISOString(),
      interactions: (l.timeline || []).map((t: any) => ({
        id: t.id,
        channel: "CRM",
        note: t.text,
        created_at: t.at,
      })),
    }));

    const mappedCredits: AdminCreditLot[] = mappedReferrals
      .filter((r) => r.status === "contract_closed" && r.credit_amount > 0)
      .map((r) => ({
        id: `lot_${r.id}`,
        patient_id: r.referrer_id,
        patient_name: r.referrer_name,
        patient_phone: r.referrer_phone,
        referral_id: r.id,
        original_amount: r.credit_amount,
        remaining_amount: r.credit_amount,
        expires_at: new Date(Date.now() + 180 * 86400000).toISOString(),
        status: "available",
        created_at: r.created_at,
      }));

    const mappedProfiles: Profile[] = [
      buildEvaProfile(),
      ...evaPatients.slice(0, 30).map((pt: any) => ({
        id: pt.id,
        full_name: pt.name || "Paciente",
        email: pt.email || "",
        phone: pt.phone || "",
        role: "patient" as AppRole,
        status: "active" as AccountStatus,
        created_at: pt.createdAt || new Date().toISOString(),
      })),
    ];

    setStaffReferrals(mappedReferrals);
    setLeads(mappedLeads);
    setAdminCredits(mappedCredits);
    setProfiles(mappedProfiles);
  }, [evaState?.leads, evaState?.patients, buildEvaProfile]);

  const syncSession = useCallback(async () => {
    setAuthLoading(true);
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        // Usuário já autenticado no Eva Clinic entra direto sem tela de login/cadastro
        setIsRemoteSession(false);
        setProfile(buildEvaProfile());
        setTab("Painel admin");
        loadEvaIntegratedData();
        return;
      }
      setIsRemoteSession(true);
      const p = await getMyProfile();
      setProfile(p);
      setTab(p.role === "patient" ? "Início" : p.role === "admin" ? "Painel admin" : "Visão geral");
      await loadRoleData(p);
    } catch {
      // Fallback integrado ao Eva Clinic — nunca exibe tela de login separada
      setIsRemoteSession(false);
      setProfile(buildEvaProfile());
      setTab("Painel admin");
      loadEvaIntegratedData();
    } finally {
      setAuthLoading(false);
    }
  }, [loadRoleData, buildEvaProfile, loadEvaIntegratedData]);

  useEffect(() => {
    syncSession();
  }, [syncSession]);

  // Mantém o Indica+ sincronizado quando leads do CRM mudam no Eva Clinic
  useEffect(() => {
    if (!isRemoteSession && profile) {
      loadEvaIntegratedData();
    }
  }, [isRemoteSession, profile, loadEvaIntegratedData]);

  useEffect(() => {
    if (!profile || profile.role !== "patient" || profile.status !== "active") return;
    const channel = subscribeToMyUpdates(profile.id, () => {
      loadRoleData(profile);
    });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile, loadRoleData]);

  async function handleSignOut() {
    setSubmitting(true);
    try {
      await signOut();
      setProfile(null);
      notify("Sessão encerrada com segurança.");
    } catch (err) {
      setErrorBanner(translateError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateReferral(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") || "").trim();
    const phone = String(data.get("phone") || "").trim();
    if (!name || !phone) return;
    setSubmitting(true);
    setErrorBanner("");
    try {
      await createReferral(name, phone);
      setModal(null);
      notify("Indicação enviada com segurança!");
      if (profile) await loadRoleData(profile);
    } catch (err) {
      setErrorBanner(translateError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUseCredits(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const amount = Number(data.get("value"));
    const treatment = String(data.get("treatment") || "").trim();
    const relationship = String(data.get("relationship") || "self");
    const beneficiaryName = String(data.get("beneficiaryName") || "").trim();
    const balance = Number(wallet?.available_balance || 0);
    if (!amount || amount <= 0 || amount > balance) {
      return notify("Informe um valor disponível na carteira.");
    }
    if (relationship !== "self" && !beneficiaryName) {
      return notify("Informe o nome do familiar de primeiro grau.");
    }
    setSubmitting(true);
    setErrorBanner("");
    try {
      await spendCredits(amount, treatment, beneficiaryName || undefined, relationship);
      setModal(null);
      notify("Uso de crédito registrado com sucesso.");
      if (profile) await loadRoleData(profile);
    } catch (err) {
      setErrorBanner(translateError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateLead(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const selectedSource = String(data.get("source") || "Instagram");
    const source = selectedSource === "Outro" ? String(data.get("otherSource") || "Outro") : selectedSource;
    const fullName = String(data.get("name") || "").trim();
    const phone = String(data.get("phone") || "").trim();
    const interest = String(data.get("interest") || "").trim();
    setSubmitting(true);
    setErrorBanner("");
    try {
      if (!isRemoteSession) {
        evaDispatch({
          type: "CRM_ADD_LEAD",
          by: currentUser?.name || "Indica+",
          lead: {
            id: `ld_${Date.now().toString(36)}`,
            name: fullName,
            phone,
            interest,
            source,
            stage: "novo",
            inPipeline: true,
            createdAt: new Date().toISOString().slice(0, 10),
            stageChangedAt: new Date().toISOString().slice(0, 10),
          },
        });
        setModal(null);
        notify("Novo lead adicionado ao CRM.");
        return;
      }
      await createLead({
        full_name: fullName,
        phone,
        interest,
        source,
      });
      setModal(null);
      notify("Novo lead adicionado ao CRM.");
      if (profile) await loadRoleData(profile);
    } catch (err) {
      setErrorBanner(translateError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateReferral(id: string, patch: Record<string, unknown>) {
    setSubmitting(true);
    setErrorBanner("");
    try {
      if (!isRemoteSession) {
        const statusToStage: Record<string, string> = {
          received: "novo",
          contacted: "contato",
          scheduled: "avaliacao",
          budget_presented: "orcamento",
          contract_closed: "ganho",
          no_return: "perdido",
        };
        const crmPatch: Record<string, unknown> = {};
        if (typeof patch.status === "string" && statusToStage[patch.status]) {
          crmPatch.stage = statusToStage[patch.status];
        }
        if (typeof patch.contract_value === "number") {
          crmPatch.closedValue = patch.contract_value;
        }
        evaDispatch({
          type: "CRM_UPDATE_LEAD",
          id,
          patch: crmPatch,
          by: currentUser?.name || "Indica+",
        });
        notify("Etapa atualizada no CRM e Indica+.");
        return;
      }
      await updateReferral(id, patch);
      notify("Etapa atualizada em tempo real.");
      if (profile) await loadRoleData(profile);
    } catch (err) {
      setErrorBanner(translateError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddReferralInteraction(id: string, channel: string, note: string) {
    setSubmitting(true);
    setErrorBanner("");
    try {
      await addInteraction(id, channel, note);
      await updateReferral(id, { internal_response: note });
      notify("Interação registrada com data e hora.");
      if (profile) await loadRoleData(profile);
    } catch (err) {
      setErrorBanner(translateError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateLead(id: string, patch: Record<string, unknown>) {
    setSubmitting(true);
    setErrorBanner("");
    try {
      await updateLead(id, patch);
      notify("Lead atualizado no CRM.");
      if (profile) await loadRoleData(profile);
    } catch (err) {
      setErrorBanner(translateError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddLeadInteraction(id: string, channel: string, note: string) {
    setSubmitting(true);
    setErrorBanner("");
    try {
      await addLeadInteraction(id, channel, note);
      await updateLead(id, { internal_response: note });
      notify("Interação registrada no lead.");
      if (profile) await loadRoleData(profile);
    } catch (err) {
      setErrorBanner(translateError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRenewCreditSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!renewTarget || profile?.role !== "admin") return;
    const data = new FormData(e.currentTarget);
    const reason = String(data.get("reason") || "").trim();
    if (!reason) return;
    setSubmitting(true);
    setErrorBanner("");
    try {
      await renewCredit(renewTarget.id, reason);
      setRenewTarget(null);
      notify("Crédito renovado por mais seis meses.");
      if (profile) await loadRoleData(profile);
    } catch (err) {
      setErrorBanner(translateError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateProfileAccess(target: Profile, patch: { role?: AppRole; status?: AccountStatus }) {
    if (target.is_owner) {
      return notify("O administrador proprietário é protegido e não pode ser alterado.");
    }
    setSubmitting(true);
    setErrorBanner("");
    try {
      await updateProfileAccess(target.id, patch);
      notify("Permissão/acesso atualizado no banco.");
      if (profile) await loadRoleData(profile);
    } catch (err) {
      setErrorBanner(translateError(err));
    } finally {
      setSubmitting(false);
    }
  }

  const filteredReferrals = useMemo(
    () =>
      staffReferrals.filter(
        (r) =>
          r.indicated_name.toLowerCase().includes(search.toLowerCase()) ||
          r.indicated_phone.includes(search)
      ),
    [staffReferrals, search]
  );

  const metrics = useMemo(
    () => ({
      total: staffReferrals.length,
      scheduled: staffReferrals.filter((r) => stageIndex(r.internal_stage) >= stageIndex("scheduled")).length,
      converted: staffReferrals.filter((r) => stageIndex(r.internal_stage) >= stageIndex("closed")).length,
      creditsGenerated: staffReferrals
        .filter((r) => r.credited_at && r.treatment_value)
        .reduce((s, r) => s + Number(r.treatment_value || 0) * 0.05, 0),
    }),
    [staffReferrals]
  );

  const selectedReferral = staffReferrals.find((r) => r.id === selectedReferralId) || null;
  const selectedLead = leads.find((l) => l.id === selectedLeadId) || null;

  if (authLoading || !profile) {
    return (
      <div className="indica-root">
        <div className="indica-loading-screen">
          <div className="indica-spinner" />
          <p>Carregando Indica+...</p>
        </div>
      </div>
    );
  }

  if (profile.status !== "active") {
    return (
      <div className="indica-root">
        <div className="indica-loading-screen">
          <div className="indica-error-box">
            <h2>Acesso {profile.status === "blocked" ? "bloqueado" : "cancelado"}</h2>
            <p>Sua conta está com status restrito. Entre em contato com a administração da clínica.</p>
            <button className="primary" onClick={handleSignOut} disabled={submitting}>
              Encerrar sessão
            </button>
          </div>
        </div>
      </div>
    );
  }

  const role: AppRole = profile.role;
  const balance = Number(wallet?.available_balance || 0);
  const navItems =
    role === "patient"
      ? ["Início", "Minhas indicações", "Carteira", "Privacidade"]
      : role === "admin"
      ? ["Painel admin", "Créditos dos pacientes", "Usuários e acessos", "Regras financeiras"]
      : ["Visão geral", "Indicações", "Leads"];

  return (
    <div className="indica-root">
      <div className="app-shell">
        <aside className="sidebar">
          <Brand />
          <nav>
            {navItems.map((item) => (
              <button
                key={item}
                className={tab === item || (tab === "Início" && item === "Visão geral") ? "active" : ""}
                onClick={() => setTab(item)}
              >
                <span>
                  {item === "Início" || item === "Visão geral" || item === "Painel admin"
                    ? "⌂"
                    : item.includes("Carteira") || item.includes("Créditos")
                    ? "▣"
                    : item === "Privacidade"
                    ? "◇"
                    : item.includes("Usuários")
                    ? "◉"
                    : item.includes("Regras")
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
          <button
            className="profile"
            onClick={isRemoteSession ? handleSignOut : undefined}
            disabled={submitting || !isRemoteSession}
            title={isRemoteSession ? "Sair do Indica+" : "Conectado via Eva Clinic"}
          >
            <span className="avatar">{initials(profile.full_name)}</span>
            <span>
              <strong>{profile.full_name}</strong>
              <small>
                {role === "patient" ? "Paciente" : role === "admin" ? "Administrador" : "Equipe comercial"}
                {isRemoteSession ? " · Sair" : " · Eva Clinic"}
              </small>
            </span>
            <b>···</b>
          </button>
        </aside>
        <main>
          <header className="topbar">
            <button
              className="mobile-logo"
              onClick={() => setTab(role === "patient" ? "Início" : role === "admin" ? "Painel admin" : "Visão geral")}
            >
              <Brand />
            </button>
            <span className="secure-label">
              {role === "patient" ? "Área do Paciente" : role === "admin" ? "Administrador" : "Equipe Comercial"}
            </span>
            <button className="secondary" style={{ fontSize: 10, padding: "7px 12px" }} onClick={() => loadRoleData(profile)} disabled={dataLoading}>
              {dataLoading ? "Atualizando..." : "Atualizar"}
            </button>
            <span className="top-avatar">{initials(profile.full_name)}</span>
          </header>

          {errorBanner && (
            <div className="indica-alert error">
              <span>!</span>
              <div>{errorBanner}</div>
              <button onClick={() => setErrorBanner("")}>×</button>
            </div>
          )}

          {dataLoading && (
            <div className="indica-inline-loading">
              <div className="indica-spinner small" />
              <span>Sincronizando dados com o Supabase...</span>
            </div>
          )}

          {role === "patient" ? (
            <PatientView
              tab={tab}
              referrals={myReferrals}
              balance={balance}
              nextExpiration={wallet?.next_expiration || null}
              movements={movements}
              onNew={() => setModal("referral")}
              onUse={() => setModal("credit")}
              onSelect={setSelectedPublicReferral}
            />
          ) : role === "admin" ? (
            <AdminView
              tab={tab}
              profiles={profiles}
              rate={bonusRate}
              setRate={setBonusRate}
              leads={leads}
              referrals={staffReferrals}
              credits={adminCredits}
              onRenewRequest={setRenewTarget}
              onStatus={(u, status) => handleUpdateProfileAccess(u, { status })}
              onRole={(u, nextRole) => handleUpdateProfileAccess(u, { role: nextRole })}
            />
          ) : (
            <CommercialView
              tab={tab}
              profile={profile}
              referrals={filteredReferrals}
              leads={leads}
              metrics={metrics}
              search={search}
              setSearch={setSearch}
              onSelect={(r) => setSelectedReferralId(r.id)}
              onSelectLead={(l) => setSelectedLeadId(l.id)}
              onNewLead={() => setModal("lead")}
            />
          )}
        </main>

        {modal === "referral" && (
          <Modal title="Fazer uma nova indicação" subtitle="Nós cuidaremos do contato com todo o respeito." onClose={() => setModal(null)}>
            <form onSubmit={handleCreateReferral}>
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
              <button className="primary full" disabled={submitting}>
                {submitting ? "Enviando..." : "Enviar indicação"}
              </button>
              <small className="form-note">🔒 Usaremos estes dados somente para o contato solicitado.</small>
            </form>
          </Modal>
        )}

        {modal === "credit" && (
          <Modal title="Usar meus créditos" subtitle={`Saldo disponível: ${money(balance)}`} onClose={() => setModal(null)}>
            <form onSubmit={handleUseCredits}>
              <label>
                Tratamento
                <input name="treatment" required placeholder="Ex.: Clareamento dental" />
              </label>
              <label>
                Valor a utilizar
                <input name="value" required type="number" step="0.01" min="0.01" max={balance} placeholder="0,00" />
              </label>
              <label>
                Beneficiário
                <select name="relationship" defaultValue="self">
                  <option value="self">Uso próprio (titular)</option>
                  <option value="parent">Pai ou mãe (1º grau)</option>
                  <option value="child">Filho(a) (1º grau)</option>
                </select>
              </label>
              <label>
                Nome do beneficiário (se familiar de 1º grau)
                <input name="beneficiaryName" placeholder="Opcional se uso próprio" />
              </label>
              <button className="primary full" disabled={submitting || balance <= 0}>
                {submitting ? "Registrando..." : "Confirmar uso"}
              </button>
            </form>
          </Modal>
        )}

        {modal === "lead" && (
          <Modal title="Adicionar novo lead" subtitle="Cadastre uma nova oportunidade no CRM comercial." onClose={() => setModal(null)}>
            <form onSubmit={handleCreateLead}>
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
              <button className="primary full" disabled={submitting}>
                {submitting ? "Salvando..." : "Adicionar ao CRM"}
              </button>
            </form>
          </Modal>
        )}

        {renewTarget && role === "admin" && (
          <Modal
            title="Renovar crédito por 6 meses"
            subtitle={`Paciente: ${renewTarget.full_name} · Saldo restante: ${money(renewTarget.remaining_amount)}`}
            onClose={() => setRenewTarget(null)}
          >
            <form onSubmit={handleRenewCreditSubmit}>
              <label>
                Motivo da renovação (registrado em auditoria)
                <input name="reason" required placeholder="Ex.: Solicitação excepcional autorizada pelo Dr. Renato" />
              </label>
              <button className="primary full" disabled={submitting}>
                {submitting ? "Renovando..." : "Confirmar renovação por 6 meses"}
              </button>
            </form>
          </Modal>
        )}

        {selectedPublicReferral && role === "patient" && (
          <PublicReferralDrawer referral={selectedPublicReferral} onClose={() => setSelectedPublicReferral(null)} />
        )}

        {selectedReferral && (role === "commercial" || role === "admin") && (
          <StaffReferralDrawer
            title={selectedReferral.indicated_name}
            phone={selectedReferral.indicated_phone}
            stage={selectedReferral.internal_stage}
            response={selectedReferral.internal_response || ""}
            value={selectedReferral.treatment_value || 0}
            credited={Boolean(selectedReferral.credited_at)}
            interactions={selectedReferral.interactions || []}
            submitting={submitting}
            onClose={() => setSelectedReferralId(null)}
            onUpdateStage={(stage) => handleUpdateReferral(selectedReferral.id, { internal_stage: stage })}
            onUpdateValue={(val) => handleUpdateReferral(selectedReferral.id, { treatment_value: val })}
            onAddInteraction={(channel, note) => handleAddReferralInteraction(selectedReferral.id, channel, note)}
          />
        )}

        {selectedLead && (role === "commercial" || role === "admin") && (
          <StaffReferralDrawer
            leadMode
            title={selectedLead.full_name}
            phone={selectedLead.phone}
            interest={selectedLead.interest || undefined}
            stage={selectedLead.internal_stage}
            response={selectedLead.internal_response || ""}
            value={selectedLead.treatment_value || 0}
            credited={false}
            interactions={selectedLead.interactions || []}
            submitting={submitting}
            onClose={() => setSelectedLeadId(null)}
            onUpdateStage={(stage) => handleUpdateLead(selectedLead.id, { internal_stage: stage })}
            onUpdateValue={(val) => handleUpdateLead(selectedLead.id, { treatment_value: val })}
            onAddInteraction={(channel, note) => handleAddLeadInteraction(selectedLead.id, channel, note)}
          />
        )}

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

function AuthScreen({
  initialRecovery,
  externalError,
  onSuccess,
  onDoneRecovery,
}: {
  initialRecovery: boolean;
  externalError: string;
  onSuccess: () => void;
  onDoneRecovery: () => void;
}) {
  const [mode, setMode] = useState<"login" | "signup" | "forgot" | "reset">(initialRecovery ? "reset" : "login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const displayedError = error || externalError;

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setLoading(true);
    setError("");
    setInfo("");
    try {
      await signIn(String(data.get("email") || "").trim(), String(data.get("password") || ""));
      onSuccess();
    } catch (err) {
      setError(translateError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const fullName = String(data.get("fullName") || "").trim();
    const phone = String(data.get("phone") || "").trim();
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    setLoading(true);
    setError("");
    setInfo("");
    try {
      const res = await signUpPatient(email, password, fullName, phone);
      if (res.session) {
        onSuccess();
      } else {
        setInfo("Cadastro realizado! Enviamos um link de confirmação para o seu e-mail. Confirme antes de entrar.");
        setMode("login");
      }
    } catch (err) {
      setError(translateError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleForgot(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") || "").trim();
    setLoading(true);
    setError("");
    setInfo("");
    try {
      await resetPassword(email, `${window.location.origin}/indica-mais`);
      setInfo("Enviamos as instruções de redefinição de senha para o seu e-mail.");
    } catch (err) {
      setError(translateError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const password = String(data.get("password") || "");
    setLoading(true);
    setError("");
    try {
      const { error: updErr } = await supabase.auth.updateUser({ password });
      if (updErr) throw updErr;
      setInfo("Senha atualizada com sucesso!");
      onDoneRecovery();
    } catch (err) {
      setError(translateError(err));
    } finally {
      setLoading(false);
    }
  }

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
          <span className="demo-pill">PROGRAMA DE RELACIONAMENTO E BENEFÍCIOS</span>
          <h2>
            {mode === "login"
              ? "Boas-vindas"
              : mode === "signup"
              ? "Criar conta de paciente"
              : mode === "forgot"
              ? "Recuperar senha"
              : "Definir nova senha"}
          </h2>
          <p>
            {mode === "login"
              ? "Entre com seu e-mail e senha cadastrados."
              : mode === "signup"
              ? "Cadastre-se para indicar e acompanhar seus créditos."
              : mode === "forgot"
              ? "Informe seu e-mail para receber o link de redefinição."
              : "Escolha sua nova senha de acesso."}
          </p>

          {mode !== "reset" && (
            <div className="indica-auth-tabs">
              <button type="button" className={mode === "login" ? "picked" : ""} onClick={() => { setMode("login"); setError(""); }}>
                Entrar
              </button>
              <button type="button" className={mode === "signup" ? "picked" : ""} onClick={() => { setMode("signup"); setError(""); }}>
                Cadastrar paciente
              </button>
            </div>
          )}

          {displayedError && <div className="indica-auth-msg error">{displayedError}</div>}
          {info && <div className="indica-auth-msg info">{info}</div>}

          {mode === "login" && (
            <form onSubmit={handleLogin}>
              <label>
                E-mail
                <input name="email" type="email" required placeholder="voce@exemplo.com" />
              </label>
              <label>
                Senha
                <input name="password" type="password" required placeholder="••••••••" />
              </label>
              <button className="primary full" disabled={loading}>
                {loading ? "Entrando..." : "Entrar"} <span>→</span>
              </button>
              <button type="button" className="text-btn" style={{ marginTop: 12, display: "block" }} onClick={() => { setMode("forgot"); setError(""); setInfo(""); }}>
                Esqueci minha senha
              </button>
            </form>
          )}

          {mode === "signup" && (
            <form onSubmit={handleSignup}>
              <label>
                Nome completo
                <input name="fullName" required placeholder="Seu nome completo" />
              </label>
              <label>
                Telefone com DDD
                <input name="phone" required placeholder="(11) 99999-9999" />
              </label>
              <label>
                E-mail
                <input name="email" type="email" required placeholder="voce@exemplo.com" />
              </label>
              <label>
                Senha (mínimo 6 caracteres)
                <input name="password" type="password" minLength={6} required placeholder="••••••••" />
              </label>
              <button className="primary full" disabled={loading}>
                {loading ? "Cadastrando..." : "Criar conta"} <span>→</span>
              </button>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgot}>
              <label>
                E-mail cadastrado
                <input name="email" type="email" required placeholder="voce@exemplo.com" />
              </label>
              <button className="primary full" disabled={loading}>
                {loading ? "Enviando..." : "Enviar link de recuperação"}
              </button>
              <button type="button" className="text-btn" style={{ marginTop: 12, display: "block" }} onClick={() => setMode("login")}>
                ← Voltar para o login
              </button>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleResetPassword}>
              <label>
                Nova senha (mínimo 6 caracteres)
                <input name="password" type="password" minLength={6} required placeholder="••••••••" />
              </label>
              <button className="primary full" disabled={loading}>
                {loading ? "Salvando..." : "Salvar nova senha"}
              </button>
            </form>
          )}

          <small className="login-help">Seus dados são protegidos com autenticação segura e LGPD.</small>
        </div>
      </section>
    </div>
  );
}

function PatientView({
  tab,
  referrals,
  balance,
  nextExpiration,
  movements,
  onNew,
  onUse,
  onSelect,
}: {
  tab: string;
  referrals: PatientReferralRow[];
  balance: number;
  nextExpiration: string | null;
  movements: CreditMovement[];
  onNew: () => void;
  onUse: () => void;
  onSelect: (r: PatientReferralRow) => void;
}) {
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
          <button className="primary" onClick={onUse} disabled={balance <= 0}>
            Usar créditos
          </button>
        </div>
        <CreditExpiryNotice balance={balance} nextExpiration={nextExpiration} />
        <BenefitRules />
        <Wallet balance={balance} movements={movements} />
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
          {referrals.length === 0 ? (
            <div className="empty-history">Você ainda não enviou indicações. Clique em “+ Nova indicação” para começar.</div>
          ) : (
            referrals.map((r) => <PublicReferralRow key={r.id} referral={r} onClick={() => onSelect(r)} />)
          )}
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
        {referrals.length === 0 ? (
          <div className="empty-history">Nenhuma indicação registrada ainda.</div>
        ) : (
          referrals.slice(0, 5).map((r) => <PublicReferralRow key={r.id} referral={r} onClick={() => onSelect(r)} />)
        )}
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
  profile,
  referrals,
  leads,
  metrics,
  search,
  setSearch,
  onSelect,
  onSelectLead,
  onNewLead,
}: {
  tab: string;
  profile: Profile;
  referrals: StaffReferral[];
  leads: StaffLead[];
  metrics: { total: number; scheduled: number; converted: number; creditsGenerated: number };
  search: string;
  setSearch: (s: string) => void;
  onSelect: (r: StaffReferral) => void;
  onSelectLead: (l: StaffLead) => void;
  onNewLead: () => void;
}) {
  if (tab === "Leads") {
    return <CrmPipeline title="CRM de leads" subtitle="Organize contatos vindos de campanhas, site e outros canais." items={leads} onSelect={onSelectLead} onNew={onNewLead} />;
  }
  return (
    <Content>
      <div className="commercial-head">
        <div>
          <span className="eyebrow dark">PAINEL COMERCIAL</span>
          <h1>{tab === "Indicações" ? "Todas as indicações" : `Olá, ${profile.full_name.split(" ")[0]}`}</h1>
          <p className="lead">Acompanhe oportunidades e mantenha pacientes informados.</p>
        </div>
        <div className="live">
          <span /> Conectado ao Supabase
        </div>
      </div>
      <div className="metrics">
        <Metric label="Indicações ativas" value={metrics.total} note="registradas no sistema" />
        <Metric label="Agendamentos" value={metrics.scheduled} note="nas etapas avançadas" />
        <Metric label="Conversão" value={metrics.total ? `${Math.round((metrics.converted / metrics.total) * 100)}%` : "0%"} note="tratamentos fechados" />
        <Metric label="Créditos gerados" value={money(metrics.creditsGenerated)} note="após início confirmado" />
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
            {stageList.map((stage) => (
              <div className="column" key={stage.key}>
                <div className="column-title">
                  <span className={`dot s${stageIndex(stage.key)}`} />
                  <strong>{stage.label}</strong>
                  <b>{referrals.filter((r) => r.internal_stage === stage.key).length}</b>
                </div>
                {referrals
                  .filter((r) => r.internal_stage === stage.key)
                  .map((r) => (
                    <button className="lead-card" key={r.id} onClick={() => onSelect(r)}>
                      <div>
                        <span className="mini-avatar">{initials(r.indicated_name)}</span>
                        <strong>{r.indicated_name}</strong>
                      </div>
                      <small>{r.indicated_phone}</small>
                      <p>{r.internal_response || "Sem observação registrada."}</p>
                      <footer>
                        <span>{formatDate(r.created_at)}</span>
                        <span>{r.interactions?.length || 0} interações</span>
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

function CrmPipeline({
  title,
  subtitle,
  items,
  onSelect,
  onNew,
}: {
  title: string;
  subtitle: string;
  items: StaffLead[];
  onSelect: (l: StaffLead) => void;
  onNew: () => void;
}) {
  const scheduled = items.filter((i) => stageIndex(i.internal_stage) >= stageIndex("scheduled")).length;
  const attended = items.filter((i) => stageIndex(i.internal_stage) >= stageIndex("attended")).length;
  const open = items.filter((i) => i.internal_stage === "open_quote").length;
  const closed = items.filter((i) => stageIndex(i.internal_stage) >= stageIndex("closed")).length;
  const revenue = items.filter((i) => stageIndex(i.internal_stage) >= stageIndex("closed")).reduce((s, i) => s + Number(i.treatment_value || 0), 0);
  const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "0%");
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
        <Metric label="Faturamento por lead" value={money(perLead)} note={`${money(revenue)} fechados`} />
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
            {stageList.map((stage) => (
              <div className="column" key={stage.key}>
                <div className="column-title">
                  <span className={`dot s${stageIndex(stage.key)}`} />
                  <strong>{stage.label}</strong>
                  <b>{items.filter((i) => i.internal_stage === stage.key).length}</b>
                </div>
                {items
                  .filter((i) => i.internal_stage === stage.key)
                  .map((item) => (
                    <button className="lead-card" key={item.id} onClick={() => onSelect(item)}>
                      <div>
                        <span className="mini-avatar">{initials(item.full_name)}</span>
                        <strong>{item.full_name}</strong>
                      </div>
                      <small>{item.phone}</small>
                      {item.interest && <span className="interest-tag">{item.interest}</span>}
                      <p>{item.internal_response || `Origem: ${item.source}`}</p>
                      <footer>
                        <span>{item.interactions?.length || 0} interações</span>
                        <span>{item.source}</span>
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

function AdminView({
  tab,
  profiles,
  rate,
  setRate,
  leads,
  referrals,
  credits,
  onRenewRequest,
  onStatus,
  onRole,
}: {
  tab: string;
  profiles: Profile[];
  rate: number;
  setRate: (n: number) => void;
  leads: StaffLead[];
  referrals: StaffReferral[];
  credits: AdminCreditLot[];
  onRenewRequest: (lot: AdminCreditLot) => void;
  onStatus: (u: Profile, status: AccountStatus) => void;
  onRole: (u: Profile, role: AppRole) => void;
}) {
  if (tab === "Créditos dos pacientes") {
    const validTotal = credits.filter((c) => c.status !== "expired").reduce((s, c) => s + Number(c.remaining_amount || 0), 0);
    const expiredTotal = credits.filter((c) => c.status === "expired").reduce((s, c) => s + Number(c.remaining_amount || 0), 0);
    const patientsCount = new Set(credits.map((c) => c.patient_id)).size;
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
          <Metric label="Pacientes com lotes" value={patientsCount} note="cadastros com benefício" />
          <Metric label="Créditos válidos" value={money(validTotal)} note="saldo disponível ativo" />
          <Metric label="Créditos expirados" value={money(expiredTotal)} note="bloqueados automaticamente" />
          <Metric label="Regra de validade" value="6 meses" note="a partir da liberação" />
        </div>
        <div className="patient-credit-card">
          <div className="credit-lot-header">
            <span>Paciente</span>
            <span>Liberação</span>
            <span>Vencimento</span>
            <span>Saldo / Original</span>
            <span>Status / Renovação (Admin)</span>
          </div>
          {credits.length === 0 ? (
            <div className="empty-history">Nenhum lote de crédito registrado ainda.</div>
          ) : (
            credits.map((lot) => (
              <div className="credit-lot" key={lot.id}>
                <strong>{lot.full_name}</strong>
                <span>{formatDate(lot.released_at)}</span>
                <span>
                  {formatDate(lot.expires_at)}
                  {lot.status === "expiring" && <small>Vence em {Math.max(0, daysUntil(lot.expires_at))} dias</small>}
                </span>
                <strong>
                  {money(lot.remaining_amount)} / {money(lot.original_amount)}
                </strong>
                <div>
                  <span className={`credit-state ${lot.status === "expired" ? "expired" : lot.status === "expiring" ? "warning" : "active"}`}>
                    {lot.status === "expired" ? "Expirado" : lot.status === "expiring" ? "A vencer" : "Ativo"}
                  </span>
                  <button className="secondary" onClick={() => onRenewRequest(lot)}>
                    Renovar 6 meses
                  </button>
                  {lot.renewed_at && <small>Renovado em {formatDate(lot.renewed_at)}</small>}
                </div>
              </div>
            ))
          )}
        </div>
        <div className="admin-expiry-note">
          Ao atingir a data de vencimento, o lote deixa automaticamente de compor o saldo disponível. A renovação é uma ação exclusiva do administrador e registra motivo, responsável e auditoria.
        </div>
      </Content>
    );
  }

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
              <p>Percentual de referência aplicado sobre tratamentos fechados.</p>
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
            <p className="lead">Controle perfis, bloqueios e cancelamentos diretamente no banco.</p>
          </div>
        </div>
        <div className="owner-protection">
          <span>◆</span>
          <div>
            <strong>Administrador proprietário protegido</strong>
            <small>O administrador proprietário não pode ser bloqueado, cancelado, excluído ou rebaixado por nenhum administrador.</small>
          </div>
        </div>
        <div className="users-card">
          <div className="users-header">
            <span>Usuário</span>
            <span>Perfil / permissão</span>
            <span>Telefone</span>
            <span>Status</span>
            <span>Ações</span>
          </div>
          {profiles.map((u) => (
            <div className={`user-row ${u.is_owner ? "owner-row" : ""}`} key={u.id}>
              <div className="usage-patient">
                <span className="mini-avatar">{initials(u.full_name)}</span>
                <span>
                  <strong>
                    {u.full_name} {u.is_owner && <em>Proprietário</em>}
                  </strong>
                  <small>{u.id.slice(0, 8)}…</small>
                </span>
              </div>
              {u.is_owner ? (
                <span className="locked-role">Administrador 🔒</span>
              ) : (
                <select className="role-select" value={u.role} onChange={(e) => onRole(u, e.target.value as AppRole)}>
                  <option value="patient">Paciente</option>
                  <option value="commercial">Comercial</option>
                  <option value="admin">Administrador</option>
                </select>
              )}
              <span>{u.phone || "—"}</span>
              <span className={`user-status ${u.status === "active" ? "ativo" : u.status === "blocked" ? "bloqueado" : "cancelado"}`}>
                {u.status === "active" ? "Ativo" : u.status === "blocked" ? "Bloqueado" : "Cancelado"}
              </span>
              <div className="user-actions">
                {u.is_owner ? (
                  <span className="protected-access">Acesso permanente</span>
                ) : (
                  <>
                    <button onClick={() => onStatus(u, "active")}>Ativar</button>
                    <button onClick={() => onStatus(u, "blocked")}>Bloquear</button>
                    <button className="danger" onClick={() => onStatus(u, "cancelled")}>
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

  const closedRevenue = [...referrals, ...leads]
    .filter((item) => stageIndex(item.internal_stage) >= stageIndex("closed"))
    .reduce((s, item) => s + Number(item.treatment_value || 0), 0);
  const sources = [...new Set(leads.map((l) => l.source || "Não informado"))];

  return (
    <Content>
      <div className="commercial-head">
        <div>
          <span className="eyebrow dark">ADMINISTRADOR</span>
          <h1>Painel administrativo</h1>
          <p className="lead">Visão consolidada de leads, indicações e usuários ativos.</p>
        </div>
        <span className="admin-badge">Acesso exclusivo</span>
      </div>
      <div className="admin-metrics">
        <Metric label="Usuários ativos" value={profiles.filter((u) => u.status === "active").length} note={`${profiles.length} cadastrados`} />
        <Metric label="Oportunidades" value={leads.length + referrals.length} note={`${leads.length} leads · ${referrals.length} indicações`} />
        <Metric label="Faturamento fechado" value={money(closedRevenue)} note="tratamentos fechados/iniciados" />
        <Metric label="Bonificação vigente" value={`${rate}%`} note="configurada nas regras" />
      </div>
      <div className="admin-bottom-grid">
        <div className="source-panel">
          <div className="table-head">
            <div>
              <h2>Origem dos leads</h2>
              <p>Distribuição dos canais de aquisição.</p>
            </div>
          </div>
          {sources.length === 0 ? (
            <div className="empty-history">Nenhum lead cadastrado ainda.</div>
          ) : (
            sources.map((source) => {
              const count = leads.filter((l) => (l.source || "Não informado") === source).length;
              return (
                <div className="source-row" key={source}>
                  <span>{source}</span>
                  <div>
                    <i style={{ width: `${(count / (leads.length || 1)) * 100}%` }} />
                  </div>
                  <strong>{count}</strong>
                </div>
              );
            })
          )}
        </div>
        <div className="admin-panels">
          <div>
            <h2>Leads + indicações</h2>
            <p>Os fluxos são acompanhados separadamente com segurança em banco.</p>
            <span>{leads.length + referrals.length} oportunidades no banco</span>
          </div>
          <div>
            <h2>Lotes de crédito</h2>
            <p>Acompanhe validade de 6 meses e renovações excepcionais.</p>
            <span>{credits.length} lotes emitidos</span>
          </div>
        </div>
      </div>
    </Content>
  );
}

function PublicReferralRow({ referral: r, onClick }: { referral: PatientReferralRow; onClick: () => void }) {
  const idx = Math.max(0, publicStages.indexOf(r.public_status));
  return (
    <button className="referral-row" onClick={onClick}>
      <span className="person-avatar">{initials(r.indicated_name)}</span>
      <div className="person-info">
        <strong>{r.indicated_name}</strong>
        <small>Indicada em {formatDate(r.created_at)}</small>
      </div>
      <div className="progress">
        <div>
          {publicStages.map((_, i) => (
            <i className={i <= idx ? "done" : ""} key={i} />
          ))}
        </div>
        <small>{publicStageNotes[r.public_status]}</small>
      </div>
      <span className={`status p${idx}`}>{r.public_status}</span>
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

function CreditExpiryNotice({ balance, nextExpiration }: { balance: number; nextExpiration: string | null }) {
  if (!nextExpiration || balance <= 0) {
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
  const days = daysUntil(nextExpiration);
  return (
    <div className={`expiry-notice ${days <= 30 ? "urgent" : ""}`}>
      <span>◷</span>
      <div>
        <strong>Próximo vencimento em {formatDate(nextExpiration)}</strong>
        <small>{days > 0 ? `Faltam ${days} dias para utilizar este benefício.` : "Este benefício expira hoje."} O vencimento ocorre automaticamente.</small>
      </div>
    </div>
  );
}

function Wallet({ balance, movements }: { balance: number; movements: CreditMovement[] }) {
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
        {movements.length === 0 ? (
          <div className="empty-history">Nenhuma movimentação registrada ainda.</div>
        ) : (
          movements.map((m) => {
            const isCredit = m.kind === "release" || m.kind === "renewal" || m.amount > 0;
            return (
              <div className="transaction" key={m.id}>
                <span className={isCredit ? "credit" : "debit"}>{isCredit ? "+" : "−"}</span>
                <div>
                  <strong>{m.treatment || m.note || (m.kind === "release" ? "Crédito liberado" : "Movimentação")}</strong>
                  <small>
                    {formatDate(m.created_at)} · {isCredit ? "Crédito interno" : "Uso em tratamento"}
                  </small>
                </div>
                <b className={m.amount > 0 ? "positive" : ""}>
                  {m.amount > 0 ? "+" : ""}
                  {money(m.amount)}
                </b>
              </div>
            );
          })
        )}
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

function StaffReferralDrawer({
  title,
  phone,
  interest,
  stage,
  response,
  value,
  credited,
  interactions,
  leadMode = false,
  submitting,
  onClose,
  onUpdateStage,
  onUpdateValue,
  onAddInteraction,
}: {
  title: string;
  phone: string;
  interest?: string;
  stage: StageKey;
  response: string;
  value: number;
  credited: boolean;
  interactions: DbInteraction[];
  leadMode?: boolean;
  submitting: boolean;
  onClose: () => void;
  onUpdateStage: (stage: StageKey) => void;
  onUpdateValue: (value: number) => void;
  onAddInteraction: (channel: string, note: string) => Promise<void>;
}) {
  const [draftValue, setDraftValue] = useState(value || 0);
  const [channel, setChannel] = useState("Ligação");
  const [note, setNote] = useState("");

  async function handleInteractionSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!note.trim()) return;
    await onAddInteraction(channel, note.trim());
    setNote("");
  }

  const currentIdx = stageIndex(stage);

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
        <span className="mini-avatar large">{initials(title)}</span>
        <h2>{title}</h2>
        <p>{phone}</p>
        {interest && <span className="interest-tag large-tag">Interesse: {interest}</span>}
        <div className="drawer-section">
          <small>ETAPA ATUAL</small>
          <select value={stage} disabled={submitting} onChange={(e) => onUpdateStage(e.target.value as StageKey)}>
            {stageList.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div className="timeline compact">
          {stageList.map((s, i) => (
            <div className={i <= currentIdx ? "reached" : ""} key={s.key}>
              <i>{i < currentIdx ? "✓" : i === currentIdx ? "●" : ""}</i>
              <span>
                <strong>{s.label}</strong>
                {i === currentIdx && response && <small>{response}</small>}
              </span>
            </div>
          ))}
        </div>
        <section className="interaction-section">
          <div className="drawer-title">
            <div>
              <small>HISTÓRICO DE INTERAÇÕES</small>
              <strong>{interactions.length} registros</strong>
            </div>
          </div>
          <form className="interaction-form" onSubmit={handleInteractionSubmit}>
            <div>
              <label>
                Tipo de contato
                <select value={channel} onChange={(e) => setChannel(e.target.value)}>
                  <option>Ligação</option>
                  <option>WhatsApp</option>
                  <option>E-mail</option>
                  <option>Consulta</option>
                  <option>Retorno</option>
                </select>
              </label>
            </div>
            <label>
              Observação da interação
              <textarea required value={note} onChange={(e) => setNote(e.target.value)} placeholder="Registre o que foi conversado e o próximo passo..." />
            </label>
            <button className="secondary interaction-button" disabled={submitting}>
              {submitting ? "Salvando..." : "+ Salvar interação com data e hora"}
            </button>
          </form>
          <div className="interaction-history">
            {interactions.map((item) => (
              <div className="interaction-item" key={item.id}>
                <i />
                <div>
                  <div>
                    <strong>{item.channel}</strong>
                    <span>{formatDateTime(item.created_at)}</span>
                  </div>
                  <p>{item.note}</p>
                </div>
              </div>
            ))}
            {interactions.length === 0 && <div className="empty-history">Nenhuma interação registrada. Adicione o primeiro contato acima.</div>}
          </div>
        </section>
        <label>
          Valor do tratamento
          <input
            type="number"
            value={draftValue || ""}
            onChange={(e) => setDraftValue(Number(e.target.value))}
            onBlur={() => {
              if (draftValue !== value) onUpdateValue(draftValue);
            }}
            placeholder="R$ 0,00"
          />
        </label>
        {!leadMode && (
          <div className="credit-rule">
            <span>{credited ? "✓" : "5%"}</span>
            <div>
              <strong>{credited ? "Crédito já liberado" : `Crédito previsto: ${money(draftValue * 0.05)}`}</strong>
              <small>Liberado automaticamente uma única vez em “Iniciou tratamento”.</small>
            </div>
          </div>
        )}
        {leadMode && <div className="lead-note">Ao fechar o tratamento, este valor entra nas métricas de faturamento.</div>}
        <div className="data-note">🔒 Informações visíveis somente para pessoas autorizadas.</div>
      </aside>
    </div>
  );
}

function PublicReferralDrawer({ referral: r, onClose }: { referral: PatientReferralRow; onClose: () => void }) {
  const current = Math.max(0, publicStages.indexOf(r.public_status));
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
        <span className="mini-avatar large">{initials(r.indicated_name)}</span>
        <h2>{r.indicated_name}</h2>
        <p>Indicada em {formatDate(r.created_at)}</p>
        <div className="confidential-banner">
          <strong>Acompanhamento protegido</strong>
          <span>Para preservar o sigilo, exibimos somente o andamento geral da indicação. Nenhuma informação clínica, financeira ou de atendimento do indicado é compartilhada.</span>
        </div>
        <div className="drawer-section">
          <small>STATUS DO PROGRAMA</small>
          <span className={`status p${current}`}>{r.public_status}</span>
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
        <BenefitRules />
        <div className="data-note">🔒 Programa de relacionamento e benefícios, com respeito ao sigilo profissional e à LGPD.</div>
      </aside>
    </div>
  );
}
