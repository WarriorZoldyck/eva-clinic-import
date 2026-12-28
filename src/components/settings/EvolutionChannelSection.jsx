import React, { useState } from 'react';
import { QrCode, Radio, Save, CheckCircle2, Smartphone } from 'lucide-react';
import { formatPhoneBR } from '../../lib/crm/model';

export default function EvolutionChannelSection({
  activeChannel,
  metaStatus,
  evolutionConfig = {},
  onChangeActiveChannel,
  onSaveEvolution,
}) {
  const [serverUrl, setServerUrl] = useState(evolutionConfig.serverUrl || '');
  const [apiKey, setApiKey] = useState(evolutionConfig.apiKey || '');
  const [instanceName, setInstanceName] = useState(evolutionConfig.instanceName || '');
  const [displayPhone, setDisplayPhone] = useState(evolutionConfig.displayPhone || '');

  const handleSave = (e) => {
    e.preventDefault();
    onSaveEvolution({
      serverUrl: serverUrl.trim().replace(/\/$/, ''),
      apiKey: apiKey.trim(),
      instanceName: instanceName.trim(),
      displayPhone: displayPhone.trim(),
      connected: Boolean(serverUrl.trim() && apiKey.trim() && instanceName.trim()),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="col" style={{ gap: 16 }}>
      {/* Seletor de Canal Ativo Padrão da Clínica */}
      <div className="card col" style={{ gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Radio size={17} color="var(--brand)" />
            Canal Padrão de Atendimento no Chat
          </h3>
          <span className="sub">
            Escolha por qual conexão as conversas do CRM saem por padrão. O atendente sempre vê no topo do Chat o número e o canal ativo (e pode alternar por conversa).
          </span>
        </div>

        <div className="grid g-2">
          <button
            type="button"
            className="card"
            onClick={() => onChangeActiveChannel('meta_cloud_api')}
            style={{
              textAlign: 'left',
              padding: 14,
              cursor: 'pointer',
              borderColor: activeChannel === 'meta_cloud_api' ? '#25d366' : 'var(--border)',
              background: activeChannel === 'meta_cloud_api' ? 'rgba(37, 211, 102, 0.08)' : 'var(--surface-2)',
            }}
          >
            <div className="row between" style={{ marginBottom: 4 }}>
              <b style={{ fontSize: 14 }}>WhatsApp Oficial (Meta Cloud API)</b>
              {activeChannel === 'meta_cloud_api' && <CheckCircle2 size={16} color="#25d366" />}
            </div>
            <div className="small faint">
              {metaStatus.displayPhone
                ? `Número: ${metaStatus.displayPhone}`
                : 'Número ainda não verificado'}
              {' · '}
              {metaStatus.connected ? 'Conectado' : 'Em configuração'}
            </div>
            <div className="small faint" style={{ marginTop: 4 }}>
              100% oficial, sem risco de bloqueio, com Templates aprovados fora da janela de 24h.
            </div>
          </button>

          <button
            type="button"
            className="card"
            onClick={() => onChangeActiveChannel('evolution_api')}
            style={{
              textAlign: 'left',
              padding: 14,
              cursor: 'pointer',
              borderColor: activeChannel === 'evolution_api' ? '#8b5cf6' : 'var(--border)',
              background: activeChannel === 'evolution_api' ? 'rgba(139, 92, 246, 0.08)' : 'var(--surface-2)',
            }}
          >
            <div className="row between" style={{ marginBottom: 4 }}>
              <b style={{ fontSize: 14 }}>Evolution API (WhatsApp Web / QR Code)</b>
              {activeChannel === 'evolution_api' && <CheckCircle2 size={16} color="#8b5cf6" />}
            </div>
            <div className="small faint">
              {evolutionConfig.displayPhone || evolutionConfig.instanceName
                ? `Instância: ${evolutionConfig.displayPhone || evolutionConfig.instanceName}`
                : 'Aguardando configuração do servidor Evolution'}
            </div>
            <div className="small faint" style={{ marginTop: 4 }}>
              Conexão via QR Code no aparelho da clínica, sem restrição de janela de 24h.
            </div>
          </button>
        </div>
      </div>

      {/* Configuração Evolution API */}
      <form className="card col" style={{ gap: 14 }} onSubmit={handleSave}>
        <div className="card-head" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <QrCode size={18} color="#8b5cf6" />
              Configuração Evolution API (Em breve / Pré-configuração)
            </h3>
            <span className="sub">
              Quando o servidor Evolution API estiver no ar, informe a URL, API Key e Nome da Instância abaixo para conectar o segundo canal por QR Code.
            </span>
          </div>
          <span className={`badge ${evolutionConfig.connected ? 'b-ok' : 'b-muted'}`}>
            {evolutionConfig.connected ? 'Configurado' : 'Em breve'}
          </span>
        </div>

        <div className="grid g-2">
          <div className="field">
            <label>URL do Servidor Evolution API</label>
            <input
              className="input"
              placeholder="https://evolution.suaclinica.com.br"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Nome da Instância</label>
            <input
              className="input"
              placeholder="Ex.: recepcao-evaclinic"
              value={instanceName}
              onChange={(e) => setInstanceName(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Global API Key / Token da Instância</label>
            <input
              type="password"
              className="input"
              placeholder="Chave da API Evolution"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label>Número conectado na Instância (exibição no Chat)</label>
            <div className="row" style={{ gap: 6 }}>
              <Smartphone size={16} color="var(--muted)" />
              <input
                className="input grow"
                placeholder="(11) 99999-9999"
                value={displayPhone}
                onChange={(e) => setDisplayPhone(formatPhoneBR(e.target.value))}
                maxLength={15}
              />
            </div>
          </div>
        </div>

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="submit" className="btn btn-primary btn-sm">
            <Save size={14} /> Salvar Dados da Evolution API
          </button>
        </div>
      </form>
    </div>
  );
}
