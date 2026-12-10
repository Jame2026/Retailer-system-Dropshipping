import { prisma } from '../database/client.js';
import { CONSTANTS } from '../config/constants.js';

/** How long the hold buffer runs once an order is paid. */
export async function resolveHoldMinutes(): Promise<number> {
  const fallback = CONSTANTS.HOLD_BUFFER_HOURS * 60;
  try {
    const setting = await prisma.appSetting.findUnique({
      where: { key: 'orders.holdDurationMinutes' },
    });
    if (setting?.value) return Number(JSON.parse(setting.value)) || fallback;
  } catch {
    // Fall through to the default.
  }
  return fallback;
}

export function newOrderNumber(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const noise = Math.floor(Math.random() * 46_656)
    .toString(36)
    .toUpperCase()
    .padStart(3, '0');
  return `VS-${stamp}-${noise}`;
}
