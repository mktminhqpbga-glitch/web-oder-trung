export const warrantyDurationMs = 15 * 24 * 60 * 60 * 1000;

export function warrantySnapshot(order, now = Date.now()) {
  const remaining = order.warranty_expires_at
    ? Math.max(0, new Date(order.warranty_expires_at).getTime() - Number(now))
    : 0;
  return {
    warranty_status: order.warranty_started_at ? (remaining ? 'active' : 'expired') : 'not_started',
    warranty_started_at: order.warranty_started_at ?? null,
    warranty_expires_at: order.warranty_expires_at ?? null,
    remaining_seconds: Math.ceil(remaining / 1000),
    remaining_days: Math.ceil(remaining / (24 * 60 * 60 * 1000)),
  };
}
