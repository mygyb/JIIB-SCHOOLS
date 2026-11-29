// Shown whenever the server refuses an action because the school's trial or subscription has ended.
import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { Link } from 'wouter';
import { useBillingRole } from './billing-role';

export const SUBSCRIBE_EVENT = 'jiib:subscribe-required';
export const askToSubscribe = (message?: string) => window.dispatchEvent(new CustomEvent(SUBSCRIBE_EVENT, { detail: { message } }));

export function SubscribeDialog() {
  const [message, setMessage] = useState<string | null>(null);
  const canPay = useBillingRole();
  useEffect(() => {
    const on = (event: Event) => setMessage((event as CustomEvent<{ message?: string }>).detail?.message || 'Your free trial or subscription has ended. Subscribe to continue.');
    window.addEventListener(SUBSCRIBE_EVENT, on);
    return () => window.removeEventListener(SUBSCRIBE_EVENT, on);
  }, []);
  if (!message) return null;
  return <div className="fixed inset-0 z-[90] grid place-items-center bg-black/50 p-4" role="alertdialog" aria-modal="true" aria-label="Subscription required" onClick={() => setMessage(null)}>
    <div className="glass w-full max-w-sm rounded-3xl p-6 text-center" onClick={(event) => event.stopPropagation()}>
      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary"><Lock size={22} /></div>
      <h2 className="font-display text-lg font-semibold">Subscription required</h2>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      {canPay
        ? <Link href="/billing" onClick={() => setMessage(null)} className="mt-5 flex h-11 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground" data-testid="subscribe-link">Go to Billing</Link>
        : <p className="mt-4 rounded-xl bg-muted p-3 text-xs">Please ask your school administrator or bursar to subscribe on the Billing page.</p>}
      <button type="button" onClick={() => setMessage(null)} className="mt-3 text-sm font-medium text-muted-foreground">Not now</button>
    </div>
  </div>;
}
