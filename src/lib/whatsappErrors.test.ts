import { describe, expect, it } from 'vitest';
import { whatsappErrorMessage } from './whatsappErrors';

describe('WhatsApp provider failures', () => {
  it('explains the account restriction confirmed by Meta, without calling it a token failure', () => {
    const message = whatsappErrorMessage({ error: 'Invalid parameter', metaError: { code: 100, error_subcode: 2388339 } }, 'Falha');
    expect(message).toContain('não permite gerenciar modelos pela API');
    expect(message).not.toContain('token');
  });
  it('does not invent an account restriction when the old endpoint omits details', () => {
    const message = whatsappErrorMessage({ error: 'Invalid parameter' }, 'Falha', { templates: true });
    expect(message).toContain('Verifique');
    expect(message).toContain('WABA ID');
    expect(message).not.toContain('informou que');
  });
  it('preserves the actionable provider explanation instead of the generic message', () => {
    expect(whatsappErrorMessage({ error: 'Invalid parameter', metaError: { error_user_msg: 'Informe um nome válido.' } }, 'Falha')).toBe('Informe um nome válido.');
  });
  it('does not mislabel other send failures as template account failures', () => {
    expect(whatsappErrorMessage({ error: 'Invalid parameter' }, 'Falha')).toBe('Invalid parameter');
    expect(whatsappErrorMessage({ error: 'Token expirado' }, 'Falha', { templates: true })).toBe('Token expirado');
  });
  it('retains HTTP fallback when the response has no explanation', () => {
    expect(whatsappErrorMessage({}, 'Erro HTTP 503')).toBe('Erro HTTP 503');
  });
});