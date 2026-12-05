import React from 'react';
import { Link } from 'react-router-dom';
import { Stethoscope, CalendarDays, FileText, Smile, Box, Kanban, Wallet, Package, Sparkles, ArrowRight } from 'lucide-react';
import './landing.css';

const FEATURES = [
  { icon: CalendarDays, title: 'Agenda inteligente', text: 'Consultas por profissional e cadeira, com aviso de conflito de horário.' },
  { icon: FileText, title: 'Prontuário completo', text: 'Histórico, evoluções e documentos de cada paciente em um só lugar.' },
  { icon: Smile, title: 'Odontograma interativo', text: 'Marque procedimentos dente a dente, em 2D e no modelo 3D.' },
  { icon: Box, title: 'Guia cirúrgico 3D', text: 'Abra a tomografia, alinhe o escaneamento e planeje implantes nos cortes axial, coronal e sagital.' },
  { icon: Kanban, title: 'Pipeline de pacientes', text: 'Acompanhe cada contato do primeiro atendimento até o orçamento fechado.' },
  { icon: Wallet, title: 'Orçamentos e financeiro', text: 'Planos de tratamento, recebimentos e fluxo de caixa da clínica.' },
  { icon: Package, title: 'Estoque', text: 'Controle de materiais com alerta de itens acabando.' },
  { icon: Sparkles, title: 'Assistente EVA', text: 'Uma assistente que ajuda no dia a dia da clínica.' },
];

export default function Landing() {
  return (
    <div className="lp">
      <div className="lp-wrap">
        <nav className="lp-nav">
          <Link to="/" className="lp-logo"><i><Stethoscope size={20} color="#070b16" /></i>Eva Clinic</Link>
          <Link to="/login" className="lp-btn lp-btn-ghost">Entrar</Link>
        </nav>

        <header className="lp-hero">
          <span className="lp-pill">Grátis para assinantes Eva OS</span>
          <h1>Sua clínica odontológica <span>inteira em um só lugar</span></h1>
          <p>Agenda, prontuário, odontograma, planejamento de implantes em 3D, orçamentos e financeiro. Feito para cirurgiões-dentistas.</p>
          <div className="lp-ctas">
            <Link to="/cadastro" className="lp-btn lp-btn-primary">Ativar minha conta <ArrowRight size={16} /></Link>
            <Link to="/login" className="lp-btn lp-btn-ghost">Já tenho conta</Link>
          </div>
        </header>

        <h2 className="lp-h2">Tudo o que a clínica precisa</h2>
        <p className="lp-sub">Do primeiro contato do paciente ao implante planejado.</p>
        <section className="lp-grid">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div className="lp-card" key={title}><Icon size={26} /><h3>{title}</h3><p>{text}</p></div>
          ))}
        </section>

        <section className="lp-final">
          <h2>Já é assinante do Eva OS?</h2>
          <p>Seu acesso ao Eva Clinic está incluso. Ative a conta e comece com a clínica zerada.</p>
          <Link to="/cadastro" className="lp-btn lp-btn-primary">Ativar minha conta <ArrowRight size={16} /></Link>
        </section>
      </div>
      <footer className="lp-foot">© {new Date().getFullYear()} Eva Clinic · Gestão odontológica</footer>
    </div>
  );
}
