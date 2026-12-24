import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './store/AppContext';
import { AuthProvider, useAuth } from './store/AuthContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Agenda from './pages/Agenda';
import Patients from './pages/Patients';
import PatientDetails from './pages/PatientDetails';
import TreatmentPlans from './pages/TreatmentPlans';
import Financial from './pages/Financial';
import Inventory from './pages/Inventory';
import AssistantEVA from './pages/AssistantEVA';
import Login from './pages/Login';
import Register from './pages/Register';
import SurgicalGuide from './pages/ScanPlanner';
import Pipeline from './pages/Pipeline';
import IndicaMais from './pages/IndicaMais';
import Docs from './pages/Docs';
import Settings from './pages/Settings';
import Landing from './pages/landing/Landing';

function HomeRoute() {
  const { isAuthenticated, authReady } = useAuth();
  if (!authReady) return <p role="status">Carregando sua sessão…</p>;
  if (!isAuthenticated) return <Landing />;
  return <Layout><Dashboard /></Layout>;
}

function ProtectedRoute({ children, perm }) {
  const { isAuthenticated, currentUser, authReady } = useAuth();
  if (!authReady) return <p role="status">Carregando sua sessão…</p>;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (
    perm &&
    currentUser?.isTeamMember &&
    currentUser?.permissions &&
    currentUser.permissions[perm] === false
  ) {
    return (
      <Layout>
        <div className="page" style={{ maxWidth: 560, margin: '48px auto', textAlign: 'center' }}>
          <div className="card col" style={{ padding: 28, gap: 10 }}>
            <h2 style={{ margin: 0 }}>Acesso restrito pelo gestor</h2>
            <p className="small faint">
              Seu perfil ({currentUser.role}) não possui permissão para acessar este módulo. Solicite a liberação ao administrador da clínica em Agenda → Equipe & Recepção.
            </p>
          </div>
        </div>
      </Layout>
    );
  }
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* Rotas Públicas de Acesso */}
            <Route path="/login" element={<Login />} />
            <Route path="/cadastro" element={<Register />} />

            {/* Rotas Protegidas do Sistema */}
            <Route path="/" element={<HomeRoute />} />
            <Route
              path="/agenda"
              element={
                <ProtectedRoute perm="agenda_view">
                  <Agenda />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pacientes"
              element={
                <ProtectedRoute perm="patients">
                  <Patients />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pacientes/:id"
              element={
                <ProtectedRoute perm="patients">
                  <PatientDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tratamentos"
              element={
                <ProtectedRoute perm="plans">
                  <TreatmentPlans />
                </ProtectedRoute>
              }
            />
            <Route
              path="/financeiro"
              element={
                <ProtectedRoute perm="financial">
                  <Financial />
                </ProtectedRoute>
              }
            />
            <Route
              path="/estoque"
              element={
                <ProtectedRoute perm="inventory">
                  <Inventory />
                </ProtectedRoute>
              }
            />
            <Route
              path="/assistente-eva"
              element={
                <ProtectedRoute>
                  <AssistantEVA />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pipeline"
              element={
                <ProtectedRoute perm="crm_chat">
                  <Pipeline />
                </ProtectedRoute>
              }
            />
            <Route
              path="/indica-mais"
              element={
                <ProtectedRoute perm="indica_mais">
                  <IndicaMais />
                </ProtectedRoute>
              }
            />
            <Route
              path="/guia-cirurgico"
              element={
                <ProtectedRoute perm="patients">
                  <SurgicalGuide />
                </ProtectedRoute>
              }
            />
            <Route
              path="/docs"
              element={
                <ProtectedRoute>
                  <Docs />
                </ProtectedRoute>
              }
            />
            <Route
              path="/configuracoes"
              element={
                <ProtectedRoute perm="settings">
                  <Settings />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </AuthProvider>
  );
}
