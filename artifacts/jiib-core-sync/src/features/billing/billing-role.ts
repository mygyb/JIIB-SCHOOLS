// Teachers cannot pay for the school; the administrator, head teacher and bursar can open Billing.
export function useBillingRole(): boolean {
  try { return localStorage.getItem('jiib.role') !== 'Teacher'; } catch { return true; }
}
