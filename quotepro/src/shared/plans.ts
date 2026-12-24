export type Feature = 'branding' | 'pro_templates' | 'no_brand' | 'crm' | 'finance' | 'esign' | 'invoicing' | 'team' | 'automations' | 'stats' | 'catalog_pro' | 'branches' | 'permissions' | 'reports'
export const FEATURES: Feature[] = ['branding', 'pro_templates', 'no_brand', 'crm', 'finance', 'esign', 'invoicing', 'team', 'automations', 'stats', 'catalog_pro', 'branches', 'permissions', 'reports']
export interface Plan { id: string; name: string; price_month: number; price_year: number; limits: { quotes: number; users: number; branches: number; storage_mb: number; catalog: number }; features: Feature[]; active: number; sort: number }

export type Perm = 'quotes' | 'send' | 'clients' | 'catalog' | 'costs' | 'invoices' | 'payments' | 'stats' | 'settings' | 'team' | 'billing' | 'all_records' | 'export'
export const PERMS: Perm[] = ['quotes', 'send', 'clients', 'catalog', 'costs', 'invoices', 'payments', 'stats', 'settings', 'team', 'billing', 'all_records', 'export']
export type Role = 'owner' | 'admin' | 'manager' | 'sales' | 'viewer'
export const ROLES: Record<Role, Perm[]> = {
  owner: PERMS,
  admin: PERMS.filter((p) => p !== 'billing'),
  manager: ['quotes', 'send', 'clients', 'catalog', 'costs', 'invoices', 'payments', 'stats', 'all_records'],
  sales: ['quotes', 'send', 'clients', 'catalog'],
  viewer: ['all_records'],
}
export const permsOf = (role: Role, custom?: string | null): Perm[] => {
  if (role === 'owner' || !custom) return ROLES[role] ?? []
  try { const c = JSON.parse(custom); return Array.isArray(c) ? PERMS.filter((p) => c.includes(p) && p !== 'billing') : ROLES[role] } catch { return ROLES[role] ?? [] }
}
