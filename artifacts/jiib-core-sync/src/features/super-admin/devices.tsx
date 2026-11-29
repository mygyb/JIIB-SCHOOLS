import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { jiibApi } from '@/lib/jiib-api';
import type { Device } from './shared';

/** Accounts that appear on three or more devices in the last week. */
export function suspiciousAccounts(devices: Device[]) {
  const weekAgo = Date.now() - 7 * 86_400_000;
  const byEmail = new Map<string, Device[]>();
  for (const device of devices) {
    if (!device.email || new Date(device.lastSeen).getTime() < weekAgo) continue;
    byEmail.set(device.email, [...(byEmail.get(device.email) ?? []), device]);
  }
  return [...byEmail.entries()].filter(([, list]) => list.length >= 3).map(([email, list]) => ({ email, devices: list }));
}

export function useDeviceActions() {
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const run = async (action: () => Promise<unknown>) => {
    setError('');
    try { await action(); await Promise.all([queryClient.invalidateQueries({ queryKey: ['hq', 'devices'] }), queryClient.invalidateQueries({ queryKey: ['hq', 'blocked'] }), queryClient.invalidateQueries({ queryKey: ['hq', 'audit'] })]); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'That did not work.'); }
  };
  return {
    error,
    signOut: (id: string) => run(() => jiibApi(`/api/hq/devices/${encodeURIComponent(id)}/revoke`, { method: 'POST' })),
    blockDevice: (id: string) => run(() => jiibApi(`/api/hq/devices/${encodeURIComponent(id)}/block`, { method: 'POST' })),
    unblockDevice: (id: string) => run(() => jiibApi(`/api/hq/devices/${encodeURIComponent(id)}/unblock`, { method: 'POST' })),
    blockAccount: (email: string, reason = '') => run(() => jiibApi('/api/hq/accounts/block', { method: 'POST', body: JSON.stringify({ email, reason }) })),
    deleteDevices: (ids: string[]) => run(() => jiibApi('/api/hq/devices/delete', { method: 'POST', body: JSON.stringify({ deviceIds: ids }) })),
    deleteLogins: (body: { ids?: Array<string | number>; olderThanDays?: number; all?: boolean }) => run(async () => { await jiibApi('/api/hq/logins/delete', { method: 'POST', body: JSON.stringify(body) }); await queryClient.invalidateQueries({ queryKey: ['hq', 'logins'] }); }),
    unblockAccount: (email: string) => run(() => jiibApi(`/api/hq/accounts/${encodeURIComponent(email)}/block`, { method: 'DELETE' })),
  };
}
