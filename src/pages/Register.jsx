import React, { useEffect, useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { useApp } from '../store/AppContext';
import {
  Stethoscope,
  Lock,
  User,
  Mail,
  Phone,
  Building,
  Award,
  ArrowRight,
  Sparkles,
  CheckCircle,
  AlertCircle,
  Search,
  KeyRound,
  Users,
} from 'lucide-react';

export default function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { register, registerTeamMember, verifyEvaSubscriber, verifyStaffInvite } = useAuth();
  const { toast } = useApp();

  const urlMode = searchParams.get('modo');
  const urlCode = searchParams.get('codigo') || '';
  const urlEmail = searchParams.get('email') || '';

  // 'owner' (Assinante Eva OS / Dono da Clínica) | 'team' (Membro convidado: Recepção / Dentista / Gestor)
  const [accountType, setAccountType] = useState(
    urlMode === 'equipe' || urlCode ? 'team' : 'owner'
  );

  const [email, setEmail] = useState(urlEmail);
  const [clinicCode, setClinicCode] = useState(urlCode.toUpperCase());
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [cro, setCro] = useState('CRO-SP ');
  const [phone, setPhone] = useState('');

  const [isCheckingSub, setIsCheckingSub] = useState(false);
  const [subStatus, setSubStatus] = useState(null);
  const [inviteStatus, setInviteStatus] = useState(null); // { verified, invite, error }
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const formatPhone = (val) => {
    if (!val) return '';
    const digits = val.replace(/\D/g, '').slice(0, 11);
    if (digits.length === 0) return '';
    if (digits.length <= 2) return `(${digits}`;
    if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    if (digits.length <= 10) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
  };

  const inputStyle = {
    background: 'rgba(255, 255, 255, 0.08)',
    border: '1px solid rgba(255, 255, 255, 0.18)',
    color: '#ffffff',
    borderRadius: 11,
    height: 42,
    fontSize: 13,
    paddingLeft: 38,
    width: '100%',
    outline: 'none',
    transition: 'all 0.2s ease',
  };

  const labelStyle = {
    fontSize: 12,
    fontWeight: 600,
    color: '#e2e8f0',
    marginBottom: 6,
    display: 'block',
    letterSpacing: '0.01em',
  };

  // Se veio por link de convite (?codigo=...&email=...), valida automaticamente
  useEffect(() => {
    if (urlCode && urlEmail) {
      verifyStaffInvite({ email: urlEmail, inviteCode: urlCode }).then((res) => {
        if (res.found && res.codeMatched) {
          setInviteStatus({ verified: true, invite: res.invite });
          if (res.invite.name) setName(res.invite.name);
          if (res.invite.phone) setPhone(res.invite.phone);
        }
      });
    }
  }, [urlCode, urlEmail, verifyStaffInvite]);

  // Validação de Código da Clínica + E-mail para Membro da Equipe
  const handleCheckTeamInvite = async () => {
    if (!email || !email.includes('@')) {
      setError('Informe o e-mail que foi convidado pela clínica.');
      return;
    }
    if (!clinicCode.trim()) {
      setError('Informe o Código da Clínica enviado pelo gestor.');
      return;
    }
    setError('');
    setIsCheckingSub(true);
    setInviteStatus(null);
    try {
      const res = await verifyStaffInvite({ email, inviteCode: clinicCode });
      if (res.found && res.codeMatched) {
        setInviteStatus({ verified: true, invite: res.invite });
        if (res.invite.name && !name) setName(res.invite.name);
        if (res.invite.phone && !phone) setPhone(res.invite.phone);
      } else {
        setInviteStatus({
          verified: false,
          error: res.error || 'Código da clínica ou e-mail não encontrado.',
        });
      }
    } finally {
      setIsCheckingSub(false);
    }
  };

  // Verificação de assinatura Eva OS (detecta automaticamente se o e-mail na verdade é um membro convidado!)
  const handleCheckSubscriber = async () => {
    if (!email || !email.includes('@')) {
      setError('Por favor, informe um e-mail válido para verificar a assinatura.');
      return;
    }

    setError('');
    setIsCheckingSub(true);
    setSubStatus(null);

    try {
      // 1. Primeiro verifica se este e-mail foi convidado como membro da equipe de alguma clínica!
      const inviteCheck = await verifyStaffInvite({ email });
      if (inviteCheck.hasPendingInvite) {
        setIsCheckingSub(false);
        setAccountType('team');
        setInviteStatus({
          verified: false,
          error: `Detectamos um convite de equipe para este e-mail (${inviteCheck.invite?.roleLabel || inviteCheck.roleLabel} na clínica "${inviteCheck.invite?.clinicName || inviteCheck.clinicName}"). Informe o Código da Clínica abaixo para confirmar seu cargo e acesso!`,
        });
        return;
      }

      // 2. Caso contrário, verifica assinatura Eva OS
      const res = await verifyEvaSubscriber(email);
      setIsCheckingSub(false);

      if (res.isSubscriber) {
        setSubStatus({
          verified: true,
          plan: res.plan || 'Eva OS',
          name: res.name || '',
          message: 'Assinatura ativa confirmada! Acesso gratuito liberado.',
        });
        if (res.name && !name) setName(res.name);
      } else {
        setSubStatus({
          verified: false,
          message:
            res.message ||
            'Não localizamos uma assinatura ativa no Eva OS para este e-mail. Se você faz parte da equipe de uma clínica, selecione "Sou Membro da Equipe" acima e informe o Código da Clínica.',
        });
      }
    } catch {
      setIsCheckingSub(false);
      setError('Erro ao verificar assinatura no momento. Tente novamente.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('As senhas digitadas não coincidem.');
      return;
    }

    if (password.length < 4) {
      setError('A senha deve ter no mínimo 4 caracteres.');
      return;
    }

    setIsLoading(true);

    try {
      if (accountType === 'team') {
        if (!clinicCode.trim()) {
          setIsLoading(false);
          setError('Informe o Código da Clínica fornecido pelo gestor para validar seu cargo.');
          return;
        }
        const res = await registerTeamMember({
          email,
          inviteCode: clinicCode,
          name,
          phone,
          cro: inviteStatus?.invite?.roleKey === 'dentist' ? cro : '',
          password,
        });
        setIsLoading(false);
        if (res.success) {
          toast(`Acesso de ${res.user.role} ativado na clínica ${res.user.clinicName}!`);
          navigate('/');
        } else {
          setError(res.error || 'Não foi possível validar o convite da clínica.');
        }
        return;
      }

      // Antes de criar clínica nova, garante que o e-mail não tem convite de equipe pendente
      const pending = await verifyStaffInvite({ email });
      if (pending.hasPendingInvite) {
        setIsLoading(false);
        setAccountType('team');
        setError(
          `Este e-mail foi convidado como ${pending.invite?.roleLabel || 'Membro da Equipe'} na clínica "${pending.invite?.clinicName || ''}". Informe o Código da Clínica para ativar seu acesso correto.`
        );
        return;
      }

      const res = await register({
        name,
        email,
        password,
        clinicName,
        cro,
        phone,
      });

      setIsLoading(false);

      if (res.success) {
        toast(`Bem-vindo(a) ao Eva Clinic, ${res.user.name}! Seu espaço exclusivo está pronto.`);
        navigate('/');
      } else {
        setError(res.error || 'Não foi possível concluir o cadastro.');
      }
    } catch {
      setIsLoading(false);
      setError('Ocorreu um erro ao criar a conta. Tente novamente.');
    }
  };

  const invitedRoleKey = inviteStatus?.invite?.roleKey;

  return (
    <div
      style={{
        height: '100%',
        minHeight: '100vh',
        overflowY: 'auto',
        display: 'grid',
        placeItems: 'center',
        padding: '32px 20px',
        position: 'relative',
        background: 'radial-gradient(ellipse at 50% 20%, #111a38 0%, #070b16 75%)',
      }}
    >
      <div
        style={{
          position: 'absolute',
          width: 500,
          height: 500,
          borderRadius: '50%',
          background: 'rgba(46, 230, 197, 0.1)',
          filter: 'blur(100px)',
          top: '5%',
          left: '15%',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 500,
          height: 500,
          borderRadius: '50%',
          background: 'rgba(124, 92, 255, 0.14)',
          filter: 'blur(100px)',
          bottom: '5%',
          right: '15%',
          pointerEvents: 'none',
        }}
      />

      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 590,
          padding: 36,
          background: 'rgba(15, 21, 40, 0.88)',
          backdropFilter: 'blur(24px)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.8), 0 0 35px rgba(124, 92, 255, 0.18)',
          position: 'relative',
          zIndex: 2,
        }}
      >
        {/* Cabeçalho */}
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 16,
              background: 'var(--brand-grad)',
              display: 'grid',
              placeItems: 'center',
              margin: '0 auto 14px',
              boxShadow: '0 8px 25px rgba(46, 230, 197, 0.35)',
            }}
          >
            <Stethoscope size={28} color="#0d1117" strokeWidth={2.4} />
          </div>

          <h2 style={{ fontSize: 24, fontWeight: 700, color: '#ffffff', margin: '0 0 8px', letterSpacing: '-0.02em' }}>
            {accountType === 'team' ? 'Ativar Acesso da Equipe' : 'Ativar Conta no Eva Clinic'}
          </h2>
          <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>
            {accountType === 'team'
              ? 'Informe o e-mail convidado e o Código da Clínica para entrar com o seu cargo.'
              : 'Incluso gratuitamente para todos os assinantes ativos do ecossistema Eva OS'}
          </p>
        </div>

        {/* Seletor de Tipo de Cadastro: Dono/Eva OS vs Membro da Equipe */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 8,
            padding: 4,
            borderRadius: 12,
            background: 'rgba(255, 255, 255, 0.06)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            marginBottom: 20,
          }}
        >
          <button
            type="button"
            onClick={() => {
              setAccountType('owner');
              setError('');
            }}
            style={{
              padding: '9px 10px',
              borderRadius: 9,
              border: 'none',
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: 12.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              background: accountType === 'owner' ? 'rgba(46, 230, 197, 0.18)' : 'transparent',
              color: accountType === 'owner' ? '#2ee6c5' : '#94a3b8',
            }}
          >
            <Building size={14} /> Dono de Clínica (Eva OS)
          </button>
          <button
            type="button"
            onClick={() => {
              setAccountType('team');
              setError('');
            }}
            style={{
              padding: '9px 10px',
              borderRadius: 9,
              border: 'none',
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: 12.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              background: accountType === 'team' ? 'rgba(46, 230, 197, 0.18)' : 'transparent',
              color: accountType === 'team' ? '#2ee6c5' : '#94a3b8',
            }}
          >
            <Users size={14} /> Membro da Equipe (Código)
          </button>
        </div>

        {error && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 10,
              background: 'rgba(239, 68, 68, 0.18)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#fca5a5',
              fontSize: 13,
              marginBottom: 18,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <AlertCircle size={18} color="#f87171" style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* =================== FLUXO MEMBRO DA EQUIPE (CÓDIGO DA CLÍNICA) =================== */}
          {accountType === 'team' ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div>
                  <label style={labelStyle}>
                    Código da Clínica <span style={{ color: '#2ee6c5' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <KeyRound
                      size={16}
                      color="#2ee6c5"
                      style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="text"
                      value={clinicCode}
                      onChange={(e) => {
                        setClinicCode(e.target.value.toUpperCase());
                        setInviteStatus(null);
                      }}
                      placeholder="Ex.: EVA-7K9P2M"
                      style={{ ...inputStyle, textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>
                    E-mail Convidado <span style={{ color: '#2ee6c5' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Mail
                      size={16}
                      color="#94a3b8"
                      style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setInviteStatus(null);
                      }}
                      placeholder="seuemail@dominio.com"
                      style={inputStyle}
                      required
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCheckTeamInvite}
                disabled={isCheckingSub || !email || !clinicCode.trim()}
                className="btn btn-secondary"
                style={{
                  fontSize: 12.5,
                  padding: '9px 16px',
                  justifyContent: 'center',
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#ffffff',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                }}
              >
                <Search size={14} color="#2ee6c5" />
                {isCheckingSub ? 'Validando código da clínica...' : 'Validar Código da Clínica e Identificar Cargo'}
              </button>

              {inviteStatus?.verified && (
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: 'rgba(46, 230, 197, 0.15)',
                    border: '1px solid rgba(46, 230, 197, 0.4)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    fontSize: 13,
                    color: '#2ee6c5',
                  }}
                >
                  <CheckCircle size={18} color="#2ee6c5" style={{ flexShrink: 0 }} />
                  <span>
                    <strong>Convite confirmado!</strong> Clínica:{' '}
                    <b>{inviteStatus.invite.clinicName}</b> · Cargo:{' '}
                    <b>{inviteStatus.invite.roleLabel}</b>.
                  </span>
                </div>
              )}

              {inviteStatus && !inviteStatus.verified && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 10,
                    background: 'rgba(245, 158, 11, 0.15)',
                    border: '1px solid rgba(245, 158, 11, 0.4)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    fontSize: 12.5,
                    color: '#fcd34d',
                  }}
                >
                  <AlertCircle size={18} color="#f59e0b" style={{ flexShrink: 0 }} />
                  <span>{inviteStatus.error}</span>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div>
                  <label style={labelStyle}>
                    Seu Nome Completo <span style={{ color: '#2ee6c5' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <User
                      size={16}
                      color="#94a3b8"
                      style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Seu nome completo"
                      style={inputStyle}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>WhatsApp / Telefone</label>
                  <div style={{ position: 'relative' }}>
                    <Phone
                      size={16}
                      color="#94a3b8"
                      style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(formatPhone(e.target.value))}
                      placeholder="(00) 00000-0000"
                      maxLength={15}
                      style={inputStyle}
                    />
                  </div>
                </div>
              </div>

              {/* Só pede CRO se o cargo convidado for Dentista */}
              {invitedRoleKey === 'dentist' && (
                <div>
                  <label style={labelStyle}>Registro Profissional (CRO)</label>
                  <div style={{ position: 'relative' }}>
                    <Award
                      size={16}
                      color="#94a3b8"
                      style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="text"
                      value={cro}
                      onChange={(e) => setCro(e.target.value)}
                      placeholder="ex: CRO-SP 123.456"
                      style={inputStyle}
                    />
                  </div>
                </div>
              )}
            </>
          ) : (
            /* =================== FLUXO DONO DE CLÍNICA / EVA OS =================== */
            <>
              <div>
                <label style={labelStyle}>
                  E-mail da sua Conta Eva OS <span style={{ color: '#2ee6c5' }}>*</span>
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ position: 'relative', flex: 1 }}>
                    <Mail
                      size={16}
                      color="#94a3b8"
                      style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setSubStatus(null);
                      }}
                      placeholder="ex: seuemail@dominio.com"
                      style={inputStyle}
                      required
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCheckSubscriber}
                    disabled={isCheckingSub || !email}
                    className="btn btn-secondary"
                    style={{
                      fontSize: 12,
                      padding: '8px 16px',
                      whiteSpace: 'nowrap',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      background: 'rgba(255, 255, 255, 0.08)',
                      color: '#ffffff',
                      border: '1px solid rgba(255, 255, 255, 0.16)',
                    }}
                  >
                    {isCheckingSub ? <span className="spin">⏳</span> : <Search size={14} color="#2ee6c5" />}
                    Verificar Assinatura
                  </button>
                </div>

                {subStatus?.verified && (
                  <div
                    style={{
                      marginTop: 10,
                      padding: '10px 14px',
                      borderRadius: 10,
                      background: 'rgba(46, 230, 197, 0.15)',
                      border: '1px solid rgba(46, 230, 197, 0.4)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      fontSize: 13,
                      color: '#2ee6c5',
                    }}
                  >
                    <CheckCircle size={18} color="#2ee6c5" />
                    <span>
                      <strong>Assinante Eva OS Confirmado!</strong> Acesso completo ao Eva Clinic liberado.
                    </span>
                  </div>
                )}

                {subStatus && !subStatus.verified && (
                  <div
                    style={{
                      marginTop: 10,
                      padding: '10px 14px',
                      borderRadius: 10,
                      background: 'rgba(239, 68, 68, 0.15)',
                      border: '1px solid rgba(239, 68, 68, 0.4)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      fontSize: 12,
                      color: '#fca5a5',
                    }}
                  >
                    <AlertCircle size={18} color="#f87171" />
                    <span>{subStatus.message}</span>
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div>
                  <label style={labelStyle}>
                    Nome do Cirurgião-Dentista <span style={{ color: '#2ee6c5' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <User
                      size={16}
                      color="#94a3b8"
                      style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="ex: Dr. Lucas Silva"
                      style={inputStyle}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>
                    Nome da Clínica <span style={{ color: '#2ee6c5' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Building
                      size={16}
                      color="#94a3b8"
                      style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="text"
                      value={clinicName}
                      onChange={(e) => setClinicName(e.target.value)}
                      placeholder="ex: Clínica Sorriso & Arte"
                      style={inputStyle}
                      required
                    />
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div>
                  <label style={labelStyle}>Registro Profissional (CRO)</label>
                  <div style={{ position: 'relative' }}>
                    <Award
                      size={16}
                      color="#94a3b8"
                      style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="text"
                      value={cro}
                      onChange={(e) => setCro(e.target.value)}
                      placeholder="ex: CRO-SP 123.456"
                      style={inputStyle}
                    />
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>WhatsApp / Telefone da Clínica</label>
                  <div style={{ position: 'relative' }}>
                    <Phone
                      size={16}
                      color="#94a3b8"
                      style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(formatPhone(e.target.value))}
                      placeholder="(00) 00000-0000"
                      maxLength={15}
                      style={inputStyle}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Senha e Confirmação */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div>
              <label style={labelStyle}>
                Crie sua Senha do Eva Clinic <span style={{ color: '#2ee6c5' }}>*</span>
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  color="#94a3b8"
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 4 caracteres"
                  style={inputStyle}
                  required
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>
                Confirmar Senha <span style={{ color: '#2ee6c5' }}>*</span>
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  color="#94a3b8"
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  style={inputStyle}
                  required
                />
              </div>
            </div>
          </div>

          {/* Nota informativa */}
          <div
            style={{
              padding: '14px 16px',
              borderRadius: 12,
              background: 'rgba(46, 230, 197, 0.09)',
              border: '1px solid rgba(46, 230, 197, 0.35)',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              marginTop: 4,
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'rgba(46, 230, 197, 0.18)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              <Sparkles size={20} color="#2ee6c5" />
            </div>
            <div style={{ fontSize: 13, color: '#f1f5f9', lineHeight: 1.45 }}>
              {accountType === 'team' ? (
                <>
                  Seu acesso será vinculado automaticamente à clínica do convite com o seu{' '}
                  <strong style={{ color: '#2ee6c5' }}>cargo e permissões</strong> configurados pelo gestor.
                </>
              ) : (
                <>
                  Sua conta iniciará com uma clínica{' '}
                  <strong style={{ color: '#2ee6c5', fontWeight: 700 }}>100% limpa e zerada</strong>, pronta para cadastrar seus pacientes e atendimentos reais.
                </>
              )}
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={isLoading}
            style={{
              width: '100%',
              justifyContent: 'center',
              padding: '13px 20px',
              fontSize: 14,
              fontWeight: 700,
              marginTop: 8,
              background: 'linear-gradient(135deg, #2ee6c5 0%, #7c5cff 100%)',
              color: '#070b16',
              border: 'none',
              boxShadow: '0 6px 20px rgba(46, 230, 197, 0.35)',
            }}
          >
            {isLoading
              ? 'Ativando Acesso...'
              : accountType === 'team'
              ? 'Validar Código e Entrar na Clínica'
              : 'Ativar e Acessar Eva Clinic'}
            <ArrowRight size={16} strokeWidth={2.4} />
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 22, paddingTop: 16, borderTop: '1px solid rgba(255, 255, 255, 0.1)' }}>
          <span style={{ fontSize: 13, color: '#94a3b8' }}>Já possui conta no Eva Clinic? </span>
          <Link
            to="/login"
            style={{
              fontSize: 13,
              color: '#2ee6c5',
              fontWeight: 700,
              textDecoration: 'none',
              marginLeft: 4,
            }}
          >
            Fazer login →
          </Link>
        </div>
      </div>
    </div>
  );
}
