import React from 'react';
import { HeartHandshake, ExternalLink, CheckCircle2, Plus } from 'lucide-react';
import { BRL } from '../../lib/utils';
import { REFERRAL_BONUS_STATUS, STAGE_BY_ID } from '../../lib/crm/constants';

export default function ReferralsTab({
  leads = [],
  onOpenLead,
  onMarkBonusPaid,
  onAddReferralLead,
  onOpenIndicaMais,
}) {
  const referrals = leads.filter((l) => l.source === 'Indicação');
  const totalEligible = referrals
    .filter((l) => l.referral?.bonusStatus === 'elegivel')
    .reduce((s, l) => s + (Number(l.referral?.bonusValue) || 0), 0);
  const totalPaid = referrals
    .filter((l) => l.referral?.bonusStatus === 'pago')
    .reduce((s, l) => s + (Number(l.referral?.bonusValue) || 0), 0);

  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card row between wrap" style={{ padding: '14px 18px', gap: 12 }}>
        <div className="row" style={{ gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: 'rgba(132, 204, 22, 0.16)',
              display: 'grid',
              placeItems: 'center',
              color: '#4d7c0f',
            }}
          >
            <HeartHandshake size={20} />
          </div>
          <div>
            <b style={{ fontSize: 15 }}>Indicações no Pipeline (Indica+)</b>
            <div className="small faint">
              {referrals.length} leads indicados · <b>{BRL(totalEligible)}</b> em bônus liberados ·{' '}
              <b>{BRL(totalPaid)}</b> já pagos.
            </div>
          </div>
        </div>

        <div className="row wrap" style={{ gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={onOpenIndicaMais}>
            Abrir Portal Indica+ <ExternalLink size={13} />
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={onAddReferralLead}>
            <Plus size={14} /> Nova Indicação
          </button>
        </div>
      </div>

      <div className="card table-wrap" style={{ padding: 0 }}>
        <table className="table">
          <thead>
            <tr>
              <th>Lead Indicado</th>
              <th>Indicado por</th>
              <th>Etapa no Kanban</th>
              <th>Receita</th>
              <th>Bônus Indica+</th>
              <th style={{ textAlign: 'right' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {referrals.length === 0 ? (
              <tr>
                <td colSpan={6} className="empty">
                  Nenhum lead com origem "Indicação" ainda. Clique em <b>Nova Indicação</b> para cadastrar.
                </td>
              </tr>
            ) : (
              referrals.map((l) => {
                const st = STAGE_BY_ID[l.stage];
                const bStatus = l.referral?.bonusStatus || 'pendente';
                const bInfo = REFERRAL_BONUS_STATUS[bStatus] || REFERRAL_BONUS_STATUS.pendente;
                const val = Number(l.closedValue) || Number(l.proposalValue) || Number(l.value) || 0;

                return (
                  <tr key={l.id} className="clickable" onClick={() => onOpenLead(l)}>
                    <td>
                      <b>{l.name}</b>
                      <div className="small faint">
                        {l.phone || 'Sem telefone'} · {l.interest || 'Avaliação'}
                      </div>
                    </td>
                    <td>
                      <b>{l.referral?.referrerName || 'Não informado'}</b>
                      {l.referral?.referrerPhone && (
                        <div className="small faint">{l.referral.referrerPhone}</div>
                      )}
                    </td>
                    <td>
                      <span
                        className="crm-pill"
                        style={{ background: `${st?.color}22`, color: st?.color }}
                      >
                        {st?.label || l.stage}
                      </span>
                    </td>
                    <td>
                      <b>{BRL(val)}</b>
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        <b>{BRL(l.referral?.bonusValue || 0)}</b>
                        <span className={`badge small ${bInfo.tone}`}>{bInfo.label}</span>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                      <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                        {bStatus === 'elegivel' && (
                          <button
                            type="button"
                            className="btn btn-xs btn-primary"
                            onClick={() => onMarkBonusPaid(l)}
                          >
                            <CheckCircle2 size={12} /> Pagar Bônus
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost"
                          onClick={() => onOpenLead(l)}
                        >
                          Abrir Card
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
