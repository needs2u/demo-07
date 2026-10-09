import prisma from '../prismaClient';

// Recharge plans for Delivery & Logistics partners (admin: Settings >
// Delivery Plans). A partner on a plan keeps the whole fare of every
// delivery job completed while it runs: no commission is taken.
//
// The plans themselves live in the key/value Setting table as JSON. What a
// partner bought is on the Worker row (deliveryPlanName / ...ExpiresAt).
export const DELIVERY_RECHARGE_PLANS_KEY = 'DELIVERY_RECHARGE_PLANS';

export interface DeliveryPlan {
  id: string;
  name: string;
  // How long it runs, in days (1, 3, 5, 7, 30 ...).
  days: number;
  price: number;
  active: boolean;
}

// The delivery vehicles, by the service name admin keeps for each. The same
// names decide a delivery booking's fare check in routes/bookings.ts.
const DELIVERY_VEHICLE_NAMES = new Set([
  '2 wheeler',
  '3 wheeler',
  'mini truck',
  'truck',
  '14ft truck (pro)',
  '20ft container (max)',
]);

export const isDeliveryServiceName = (name: string | null | undefined): boolean =>
  !!name && DELIVERY_VEHICLE_NAMES.has(name.trim().toLowerCase());

// Read defensively: the settings endpoint stores any text it is given.
export const parseDeliveryPlans = (raw: string | null | undefined): DeliveryPlan[] => {
  if (!raw) return [];
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  const plans: DeliveryPlan[] = [];
  for (const row of list as any[]) {
    if (!row || typeof row !== 'object') continue;
    const days = Math.floor(Number(row.days));
    const price = Number(row.price);
    const name = String(row.name || '').trim();
    if (!row.id || !name || !Number.isFinite(days) || days < 1 || days > 3650) continue;
    if (!Number.isFinite(price) || price < 0) continue;
    plans.push({ id: String(row.id), name, days, price: Math.round(price * 100) / 100, active: row.active !== false });
  }
  return plans;
};

export const loadDeliveryPlans = async (): Promise<DeliveryPlan[]> => {
  const setting = await prisma.setting.findUnique({ where: { key: DELIVERY_RECHARGE_PLANS_KEY } });
  return parseDeliveryPlans(setting?.value);
};

export const hasActiveDeliveryPlan = (worker: { deliveryPlanExpiresAt?: Date | null } | null | undefined, at: Date = new Date()): boolean =>
  !!worker?.deliveryPlanExpiresAt && worker.deliveryPlanExpiresAt.getTime() > at.getTime();

// What the partner app shows about the partner's own plan.
export const deliveryPlanStatus = (worker: { deliveryPlanName?: string | null; deliveryPlanExpiresAt?: Date | null } | null | undefined) => ({
  active: hasActiveDeliveryPlan(worker),
  name: worker?.deliveryPlanName || null,
  expiresAt: worker?.deliveryPlanExpiresAt || null,
});

const DAY_MS = 24 * 60 * 60 * 1000;

// Buys a plan with the partner's wallet balance. A plan bought while one is
// still running starts when that one ends, so no paid days are lost.
export const purchaseDeliveryPlan = async (
  workerId: string,
  planId: string,
): Promise<
  | { ok: true; walletBalance: number; plan: DeliveryPlan; expiresAt: Date }
  | { ok: false; status: number; message: string }
> => {
  const plan = (await loadDeliveryPlans()).find((p) => p.id === planId && p.active);
  if (!plan) return { ok: false, status: 404, message: 'This plan is no longer available. Please choose another.' };

  return prisma.$transaction(async (tx) => {
    const worker = await tx.worker.findUnique({ where: { id: workerId } });
    if (!worker) return { ok: false as const, status: 404, message: 'Partner not found' };
    if (worker.walletBalance < plan.price) {
      const short = Math.round((plan.price - worker.walletBalance) * 100) / 100;
      return { ok: false as const, status: 400, message: `Your wallet is ₹${short.toFixed(2)} short for this plan. Add money to your wallet and try again.` };
    }

    const now = new Date();
    const startsAt = hasActiveDeliveryPlan(worker, now) ? worker.deliveryPlanExpiresAt! : now;
    const expiresAt = new Date(startsAt.getTime() + plan.days * DAY_MS);

    // The balance is checked again in the same statement that takes the
    // money, so two taps at once cannot both go through on one balance.
    const paid = plan.price > 0
      ? await tx.worker.updateMany({
          where: { id: workerId, walletBalance: { gte: plan.price } },
          data: { walletBalance: { decrement: plan.price } },
        })
      : { count: 1 };
    if (paid.count !== 1) return { ok: false as const, status: 400, message: 'Your wallet balance is too low for this plan.' };

    const updated = await tx.worker.update({
      where: { id: workerId },
      data: { deliveryPlanName: plan.name, deliveryPlanExpiresAt: expiresAt },
    });
    await tx.transaction.create({
      data: {
        workerId,
        amount: plan.price,
        title: `Delivery plan: ${plan.name} (${plan.days} ${plan.days === 1 ? 'day' : 'days'})`,
        // Named so the partner app's wallet history lists it as money out.
        type: 'plan_debit',
        status: 'Completed',
      },
    });
    return { ok: true as const, walletBalance: updated.walletBalance, plan, expiresAt };
  });
};
