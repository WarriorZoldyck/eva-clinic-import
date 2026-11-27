import { supabase } from '../lib/supabase'

export type AppRole = 'patient' | 'commercial' | 'admin'
export type AccountStatus = 'active' | 'blocked' | 'cancelled'

export type Profile = {
  id: string
  full_name: string
  phone: string | null
  role: AppRole
  status: AccountStatus
  is_owner: boolean
  created_at: string
  updated_at: string
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signUpPatient(email: string, password: string, fullName: string, phone: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, phone } },
  })
  if (error) throw error
  return data
}

export async function resetPassword(email: string, redirectTo: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
  if (error) throw error
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function getMyProfile(): Promise<Profile> {
  const { data: authData } = await supabase.auth.getUser()
  const userId = authData.user?.id
  let query = supabase.from('profiles').select('*')
  if (userId) {
    query = query.eq('id', userId)
  }
  const { data, error } = await query.single()
  if (error) throw error
  return data as Profile
}

export async function createReferral(name: string, phone: string) {
  const { data, error } = await supabase
    .from('referrals')
    .insert({
      indicated_name: name,
      indicated_phone: phone,
      consent_confirmed: true,
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function getMyReferrals() {
  const { data, error } = await supabase
    .from('patient_referral_status')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export async function getMyWallet() {
  const { data: authData } = await supabase.auth.getUser()
  const userId = authData.user?.id
  let walletQuery = supabase.from('patient_wallets').select('*')
  if (userId) walletQuery = walletQuery.eq('patient_id', userId)

  const [wallet, movements] = await Promise.all([
    walletQuery.maybeSingle(),
    supabase.from('credit_movements').select('*').order('created_at', { ascending: false }),
  ])
  if (wallet.error) throw wallet.error
  if (movements.error) throw movements.error
  return { wallet: wallet.data, movements: movements.data || [] }
}

export async function getCommercialReferrals() {
  const { data, error } = await supabase.rpc('get_staff_referrals')
  if (error) throw error
  return data || []
}

export async function updateReferral(id: string, values: Record<string, unknown>) {
  const { data, error } = await supabase.from('referrals').update(values).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function addInteraction(referralId: string, channel: string, note: string) {
  const { data, error } = await supabase
    .from('interactions')
    .insert({ referral_id: referralId, channel, note })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function getStaffLeads() {
  const { data, error } = await supabase
    .from('leads')
    .select('*, interactions(*)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export async function createLead(payload: {
  full_name: string
  phone: string
  source: string
  interest?: string
}) {
  const { data, error } = await supabase.from('leads').insert(payload).select().single()
  if (error) throw error
  return data
}

export async function updateLead(id: string, values: Record<string, unknown>) {
  const { data, error } = await supabase.from('leads').update(values).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function addLeadInteraction(leadId: string, channel: string, note: string) {
  const { data, error } = await supabase
    .from('interactions')
    .insert({ lead_id: leadId, channel, note })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function getAllProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: true })
  if (error) throw error
  return (data || []) as Profile[]
}

export async function updateProfileAccess(id: string, values: { role?: AppRole; status?: AccountStatus }) {
  const { data, error } = await supabase.from('profiles').update(values).eq('id', id).select().single()
  if (error) throw error
  return data as Profile
}

export async function getAdminCreditControl() {
  const { data, error } = await supabase.from('admin_credit_control').select('*').order('expires_at')
  if (error) throw error
  return data || []
}

export async function renewCredit(creditLotId: string, reason: string) {
  const { data, error } = await supabase.rpc('admin_renew_credit', {
    p_credit_lot_id: creditLotId,
    p_reason: reason,
  })
  if (error) throw error
  return data
}

export async function useCredits(amount: number, treatment: string, beneficiaryName?: string, relationship?: string) {
  const { data, error } = await supabase.rpc('use_internal_credits', {
    p_amount: amount,
    p_treatment: treatment,
    p_beneficiary_name: beneficiaryName || null,
    p_relationship: relationship || 'self',
  })
  if (error) throw error
  return data
}

export function subscribeToMyUpdates(userId: string, onChange: () => void) {
  return supabase
    .channel(`patient-${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'referrals', filter: `referrer_id=eq.${userId}` }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'credit_lots', filter: `patient_id=eq.${userId}` }, onChange)
    .subscribe()
}
