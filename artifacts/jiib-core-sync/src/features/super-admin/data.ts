// Data the Super Admin pages share. Every hook is cached under ['hq', …], so the refresh button reloads them all.
import { useQuery } from '@tanstack/react-query';
import { jiibApi } from '@/lib/jiib-api';

export type Row = Record<string, any>;
export type PlanInfo = { label: string; learners: number; teachers: number | null; termFee: number; yearFee: number };
export type SchoolBilling = {
  id: string; name: string; active: boolean; termKey: string; usage: { learners: number; teachers: number };
  billing: null | { school_code: string | null; plan: string; cycle: string; status: string; trial_ends_at: string | null; expires_at: string | null; note: string | null };
};
export type BillingOverview = { ready: boolean; trialDays: number; plans: Record<string, PlanInfo>; schools: SchoolBilling[] };

export const useBillingOverview = () => useQuery({ queryKey: ['hq', 'billing'], queryFn: () => jiibApi<BillingOverview>('/api/storage-admin/billing'), retry: 1 });
export const useRegistrations = () => useQuery({ queryKey: ['hq', 'registrations'], queryFn: async () => (await jiibApi<{ registrations: Row[] }>('/api/storage-admin/registrations')).registrations, retry: 1 });
export const usePayments = (status: 'pending' | 'approved' | 'rejected') => useQuery({ queryKey: ['hq', 'payments', status], queryFn: async () => (await jiibApi<{ payments: Row[] }>(`/api/storage-admin/payments?status=${status}`)).payments, retry: 1, refetchInterval: status === 'pending' ? 60_000 : false });
export const useInvoices = () => useQuery({ queryKey: ['hq', 'invoices'], queryFn: async () => (await jiibApi<{ invoices: Row[] }>('/api/storage-admin/invoices')).invoices, retry: 1 });

export const STATUS_TONE: Record<string, 'green' | 'blue' | 'amber' | 'red' | 'muted'> = { active: 'green', trial: 'blue', overdue: 'amber', read_only: 'amber', suspended: 'red', approved: 'green', pending: 'amber', rejected: 'red', paid: 'green', void: 'muted', unpaid: 'amber' };
