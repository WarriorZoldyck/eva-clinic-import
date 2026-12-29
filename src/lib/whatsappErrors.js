// Keep Meta's useful explanation; older Eva OS endpoints return only the generic message.
export function whatsappErrorMessage(data, fallback, { templates = false } = {}) {
  const meta = data?.metaError || data?.details?.error || {};
  if (Number(meta.error_subcode) === 2388339) {
    return 'A Meta informou que esta conta WhatsApp Business não permite gerenciar modelos pela API. Verifique a situação da conta no Gerenciador do WhatsApp.';
  }
  const explanation = meta.error_user_msg || meta.error_data?.details;
  if (explanation) return String(explanation);
  const message = String(data?.error || meta.message || '').trim();
  if (templates && /^invalid parameter[.]?$/i.test(message)) {
    return 'A Meta recusou a consulta de modelos desta conta. Verifique no Gerenciador do WhatsApp se o WABA ID está correto e se a conta permite gerenciar modelos pela API.';
  }
  return message || fallback;
}