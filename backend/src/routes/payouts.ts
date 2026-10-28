import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission, adminHasPage, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import { getPartnerMinWalletBalance } from '../lib/walletSettings';

const router = express.Router();

// Was completely unauthenticated — every route here either moves real money
// (disburse) or configures payout policy (settings, batch-disburse), and
// none of them checked who was calling at all. A worker could request a
// payout for ANY workerId at ANY amount; anyone could read/rewrite the
// platform's payout settings.
// Payout settings — Payments and Settings pages.
function requireAdminAuth(req: Request, res: Response, next: () => void) {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.payments, P.settings)(req as AuthRequest, res, next));
}

// Payout settings and batch disbursal are finance actions with their own
// permission key ('finance.refunds' in PERMISSION_GROUPS) — narrower than
// generic admin auth so an admin without finance access can't redirect
// payout policy or trigger disbursals.
// The Payments page and the Withdraw Requests page both work on payouts.
function requireFinanceAuth(req: Request, res: Response, next: () => void) {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.payments, P.withdrawRequests)(req as AuthRequest, res, next));
}

// A worker withdrawing their own earnings only needs to be that worker (or
// an admin acting on their behalf) — unlike the admin-only routes below,
// this doesn't require requireAdmin. workerId comes from the request BODY
// here (not a URL param, unlike workers.ts's own requireSelfOrAdmin), so it
// needs its own check rather than reusing that one.
function requireSelfOrAdminBody(req: Request, res: Response, next: () => void) {
  authenticateToken(req as AuthRequest, res, () => {
    const authedReq = req as AuthRequest;
    if (authedReq.user?.id === req.body?.workerId && authedReq.user?.role !== 'admin') {
      next();
      return;
    }
    // Admin disbursals — Payments page only.
    if (authedReq.user?.role === 'admin') {
      adminHasPage(authedReq, [P.payments, P.withdrawRequests])
        .then((ok) => ok ? next() : res.status(403).json({ message: 'Access denied. Your role does not have access to this page.' }))
        .catch(() => res.status(500).json({ message: 'Could not verify access.' }));
      return;
    }
    res.status(403).json({ message: 'Forbidden: not your account.' });
  });
}

// How payouts work.
//
// A payout is a Transaction of type 'payout'. Money does not leave through
// any payment company's API: the transfers are made at the bank from a file
// admin downloads on the Payments page, and each payout is then marked.
//
//   Pending     asked for (by the partner in the app, or created by admin).
//               The amount is taken out of the partner's wallet at this
//               point and set aside, so it cannot be spent or asked for twice.
//   Processing  included in a bank file admin has downloaded.
//   Paid        admin confirmed the bank transfer, with the bank's reference.
//   Failed      the transfer did not go through; the amount is put back in
//               the partner's wallet.
//
// Rows written before this (when a payout was recorded as done the moment
// it was asked for, with no transfer) carry other status words; they are
// reported as 'Legacy' and can be marked Paid or Failed like the rest.
export const PAYOUT_OPEN = ['Pending', 'Processing'];
export const PAYOUT_STATUSES = ['Pending', 'Processing', 'Paid', 'Failed'];
export const payoutStatusOf = (status: string | null | undefined): string =>
  PAYOUT_STATUSES.includes(String(status)) ? String(status) : 'Legacy';

// 1. Get Payout Settings
const getPayoutSettings: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const settings = await prisma.setting.findMany({
      where: { key: { in: ['SETTLEMENT_HOLD_HOURS', 'MIN_PAYOUT_AMOUNT', 'AUTO_DISBURSE'] } }
    });

    const settingsMap: Record<string, any> = {};
    settings.forEach(s => {
      settingsMap[s.key] = s.value;
    });

    res.json({
      settlementHoldHours: Number(settingsMap['SETTLEMENT_HOLD_HOURS'] || 24),
      minPayoutAmount: Number(settingsMap['MIN_PAYOUT_AMOUNT'] || 100),
      autoDisburse: settingsMap['AUTO_DISBURSE'] === 'true',
    });
  } catch (error) {
    console.error('Error fetching payout settings:', error);
    res.json({
      settlementHoldHours: 24,
      minPayoutAmount: 100,
      autoDisburse: false,
    });
  }
};

// 2. Update Payout Settings
const updatePayoutSettings: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const { settlementHoldHours, minPayoutAmount, autoDisburse } = req.body;

    if (settlementHoldHours !== undefined) {
      await prisma.setting.upsert({
        where: { key: 'SETTLEMENT_HOLD_HOURS' },
        update: { value: String(settlementHoldHours) },
        create: { key: 'SETTLEMENT_HOLD_HOURS', value: String(settlementHoldHours) }
      });
    }

    if (minPayoutAmount !== undefined) {
      await prisma.setting.upsert({
        where: { key: 'MIN_PAYOUT_AMOUNT' },
        update: { value: String(minPayoutAmount) },
        create: { key: 'MIN_PAYOUT_AMOUNT', value: String(minPayoutAmount) }
      });
    }

    if (autoDisburse !== undefined) {
      await prisma.setting.upsert({
        where: { key: 'AUTO_DISBURSE' },
        update: { value: String(autoDisburse) },
        create: { key: 'AUTO_DISBURSE', value: String(autoDisburse) }
      });
    }

    res.json({ success: true, message: 'Payout settings updated' });
  } catch (error) {
    console.error('Error updating payout settings:', error);
    res.status(500).json({ message: 'Failed to update payout settings' });
  }
};

// Same FIFO settlement-hold logic getWorkerPayoutSummary uses to show admin
// an "eligible vs hold" split — extracted so executeDisbursement can enforce
// the exact same number instead of only checking the raw walletBalance
// (which previously let a worker withdraw funds the admin summary was
// simultaneously labeling "pending"/not yet settled).
async function computeEligibleBalance(workerId: string, walletBalance: number): Promise<number> {
  const holdSetting = await prisma.setting.findUnique({ where: { key: 'SETTLEMENT_HOLD_HOURS' } });
  const holdHours = Number(holdSetting?.value ?? 24);

  const wTx = await prisma.transaction.findMany({
    where: { workerId, type: { in: ['earning', 'payout'] } },
    orderBy: { createdAt: 'asc' }
  });

  const earnings = wTx.filter(t => t.type === 'earning');
  // A failed payout was put back in the wallet, so it has not used up any earnings.
  const payoutsSum = wTx.filter(t => t.type === 'payout' && t.status !== 'Failed').reduce((s, t) => s + t.amount, 0);

  let toConsume = payoutsSum;
  let eligible = 0;
  const now = Date.now();
  for (const e of earnings) {
    let remaining = e.amount;
    if (toConsume > 0) {
      const consumed = Math.min(toConsume, remaining);
      toConsume -= consumed;
      remaining -= consumed;
    }
    if (remaining <= 0) continue;
    const ageHours = (now - e.createdAt.getTime()) / (1000 * 60 * 60);
    if (holdHours === 0 || ageHours >= holdHours) {
      eligible += remaining;
    }
  }

  const net = Math.round(walletBalance * 100) / 100;
  return Math.min(Math.round(eligible * 100) / 100, Math.max(0, net));
}

// Records a payout as Pending and sets the money aside. Shared by the
// partner's own withdrawal, admin's single payout and admin's "all eligible".
// Nothing is transferred here; see the note at the top of this file.
async function executeDisbursement(workerId: string, amount: number, payoutMethod?: 'bank' | 'upi', requestedBy: 'partner' | 'admin' = 'admin'): Promise<
  | { ok: true; transactionId: string; amount: number; status: string }
  | { ok: false; status: number; message: string }
> {
  const worker = await prisma.worker.findUnique({
    where: { id: workerId },
    include: { bankInfo: true }
  });

  if (!worker) {
    return { ok: false, status: 404, message: 'Worker not found' };
  }

  // The only gate on this used to be the CLIENT's own `walletBalance`
  // check (workerapp's EarningsScreen) — trivially bypassable by anyone
  // calling this endpoint directly. worker.walletBalance is now a real,
  // server-maintained ledger (credited on job completion — see
  // workers.ts's status-update route), so it's authoritative here too.
  if (amount > worker.walletBalance) {
    return { ok: false, status: 400, message: `Insufficient balance. Available: ₹${worker.walletBalance.toFixed(2)}` };
  }

  // Admin can require partners to keep a minimum balance (Settings >
  // Wallet). A withdrawal may not take the wallet below it.
  const minBalance = await getPartnerMinWalletBalance();
  if (minBalance > 0 && amount > worker.walletBalance - minBalance + 0.001) {
    const withdrawable = Math.max(0, worker.walletBalance - minBalance);
    return {
      ok: false,
      status: 400,
      message: `A minimum balance of ₹${minBalance.toFixed(2)} must stay in your wallet. You can withdraw up to ₹${withdrawable.toFixed(2)}.`
    };
  }

  // Funds still inside the settlement hold window aren't withdrawable yet —
  // this used to only be checked for display (admin's worker-summary tile),
  // never enforced here, so a worker could withdraw money the UI was
  // simultaneously labeling "Pending Settlement".
  const eligible = await computeEligibleBalance(workerId, worker.walletBalance);
  if (amount > eligible) {
    return {
      ok: false,
      status: 400,
      message: `₹${(amount - eligible).toFixed(2)} of that is still within the settlement hold window. Eligible for withdrawal right now: ₹${eligible.toFixed(2)}.`
    };
  }

  const minPayoutSetting = await prisma.setting.findUnique({ where: { key: 'MIN_PAYOUT_AMOUNT' } });
  const minPayout = Number(minPayoutSetting?.value || 100);
  if (amount < minPayout) {
    return { ok: false, status: 400, message: `Minimum withdrawal amount is ₹${minPayout.toFixed(2)}.` };
  }

  const wAny: any = worker;
  const bankInfo: any = wAny.bankInfo || {};
  const accountNumber: string | undefined = bankInfo.accountNumber || wAny.accountNumber;
  const ifscCode: string | undefined = bankInfo.ifscCode || wAny.ifscCode;
  const upiId: string | undefined = bankInfo.upiId || wAny.upiId;

  if (!accountNumber && !upiId) {
    return { ok: false, status: 400, message: 'Worker has no connected Bank Account or UPI ID' };
  }

  // WorkerBankInfo.status exists specifically so admin can review payout
  // details before they're used for real money movement (Pending, Verified,
  // Rejected — see schema.prisma) — previously never checked here, so a
  // worker could add unverified/just-submitted details and withdraw to them
  // immediately, bypassing that review entirely.
  const bankStatus: string = bankInfo.status || 'Pending';
  if (bankStatus !== 'Verified') {
    return {
      ok: false,
      status: 400,
      message: bankStatus === 'Rejected'
        ? 'Your bank/UPI details were rejected by admin. Please update them before withdrawing.'
        : 'Your bank/UPI details are still pending admin verification. You can withdraw once they\'re approved.'
    };
  }

  // Honor the worker's chosen payout channel when they picked one and it's
  // actually on file — previously always preferred UPI whenever any UPI ID
  // existed, silently ignoring a worker who explicitly picked "Bank Account"
  // in the UI while also having a UPI ID saved.
  if (payoutMethod === 'bank' && !accountNumber) {
    return { ok: false, status: 400, message: 'No bank account is on file for this worker.' };
  }
  if (payoutMethod === 'upi' && !upiId) {
    return { ok: false, status: 400, message: 'No UPI ID is on file for this worker.' };
  }
  // With no choice made, a bank account is used when there is one: the bank
  // file is a list of account transfers.
  const useUpi = payoutMethod ? payoutMethod === 'upi' : !accountNumber;

  // Take the money out of the wallet and record the payout together — both
  // must land or neither should. The decrement is conditional on the balance
  // still being there, so two requests at once cannot both take it.
  const transactionId = await prisma.$transaction(async (tx) => {
    const taken = await tx.worker.updateMany({
      where: { id: worker.id, walletBalance: { gte: amount } },
      data: { walletBalance: { decrement: amount } }
    });
    if (taken.count === 0) return null;
    const row = await tx.transaction.create({
      data: {
        workerId: worker.id,
        amount,
        title: `Payout to ${useUpi ? `UPI: ${upiId}` : `A/C ***${(accountNumber || '').slice(-4)}`}`,
        type: 'payout',
        status: 'Pending',
        // Where the money is to go, as it stood now: a later change to the
        // partner's bank details must not redirect a payout already asked for.
        details: {
          // Who asked: the partner (a withdrawal request from the app) or
          // admin (a payout created on the Payments page).
          requestedBy,
          method: useUpi ? 'upi' : 'bank',
          name: bankInfo.accountHolderName || bankInfo.holderName || worker.name,
          phone: worker.phone || null,
          bankName: bankInfo.bankName || null,
          accountNumber: accountNumber || null,
          ifsc: ifscCode || null,
          upiId: upiId || null,
        },
      }
    });
    return row.id;
  });
  if (!transactionId) {
    return { ok: false, status: 400, message: 'Insufficient balance.' };
  }

  return { ok: true, transactionId, amount, status: 'Pending' };
}

// 3. Ask for one partner's payout (the partner in the app, or admin for them)
const disburseWorkerPayout: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const { workerId, amount, payoutMethod } = req.body;

    if (!workerId || !amount || Number(amount) <= 0) {
      res.status(400).json({ message: 'Valid workerId and amount are required' });
      return;
    }
    if (payoutMethod !== undefined && payoutMethod !== 'bank' && payoutMethod !== 'upi') {
      res.status(400).json({ message: "payoutMethod must be 'bank' or 'upi' if provided" });
      return;
    }

    const askedBy = (req as AuthRequest).user?.role === 'admin' ? 'admin' : 'partner';
    const result = await executeDisbursement(workerId, Number(amount), payoutMethod, askedBy);
    if (!result.ok) {
      res.status(result.status).json({ message: result.message });
      return;
    }

    res.json({
      success: true,
      payoutId: result.transactionId,
      // Older builds of the partner app read `utr` as the reference to show.
      utr: result.transactionId,
      amount: result.amount,
      status: result.status,
    });
  } catch (error: any) {
    console.error('Error disbursing worker payout:', error);
    res.status(500).json({ message: 'Failed to execute worker payout', error: error.message });
  }
};

// 4. Create a payout for every partner with money that is ready to go.
const batchDisbursePayouts: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const minPayoutSetting = await prisma.setting.findUnique({ where: { key: 'MIN_PAYOUT_AMOUNT' } });
    const minPayout = Number(minPayoutSetting?.value || 100);
    const minWalletBalance = await getPartnerMinWalletBalance();

    const workers = await prisma.worker.findMany({ where: { walletBalance: { gte: minPayout } } });
    let succeeded = 0;
    const failed: { workerId: string; name: string; message: string }[] = [];

    for (const w of workers) {
      // Only the settled (non-hold-window) portion is actually disbursable —
      // paying out the full walletBalance here would now be rejected by
      // executeDisbursement's own hold check whenever some of it is still
      // within SETTLEMENT_HOLD_HOURS.
      // ...and never the minimum balance the partner has to keep.
      const eligible = Math.min(
        await computeEligibleBalance(w.id, w.walletBalance),
        Math.max(0, Math.round((w.walletBalance - minWalletBalance) * 100) / 100)
      );
      if (eligible < minPayout) {
        failed.push({ workerId: w.id, name: w.name, message: `Eligible balance ₹${eligible.toFixed(2)} is below the ₹${minPayout.toFixed(2)} minimum (rest is within the settlement hold window).` });
        continue;
      }
      const result = await executeDisbursement(w.id, eligible);
      if (result.ok) {
        succeeded++;
      } else {
        failed.push({ workerId: w.id, name: w.name, message: result.message });
      }
    }

    res.json({
      success: true,
      processedCount: succeeded,
      failedCount: failed.length,
      failed,
      message: `Created ${succeeded} payouts${failed.length ? `, ${failed.length} could not be created` : ''}.`
    });
  } catch (error) {
    console.error('Error executing batch disbursal:', error);
    res.status(500).json({ message: 'Failed to execute batch disbursal' });
  }
};

// A day given as YYYY-MM-DD, as the start (or the end) of that day in India,
// which is where every payout and the admin looking at them are.
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
export const dayBoundary = (value: unknown, end: boolean): Date | null => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const utcMidnight = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(utcMidnight)) return null;
  return new Date(utcMidnight - IST_OFFSET_MS + (end ? 24 * 60 * 60 * 1000 - 1 : 0));
};

// 6. Payouts in a period, for the list, the calendar and the bank file.
const listPayouts: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const from = dayBoundary(req.query.from, false);
    const to = dayBoundary(req.query.to, true);
    const rows = await prisma.transaction.findMany({
      where: {
        type: 'payout',
        workerId: { not: null },
        ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
      },
      include: { worker: { include: { bankInfo: true } } },
      orderBy: { createdAt: 'desc' },
      take: 5000,
    });

    const wanted = typeof req.query.status === 'string' && req.query.status !== 'All' ? req.query.status : null;
    const payouts = rows.map((t) => {
      const saved: any = t.details || {};
      const bank: any = (t.worker as any)?.bankInfo || {};
      return {
        id: t.id,
        workerId: t.workerId,
        partner: t.worker?.name || 'Partner',
        phone: saved.phone || t.worker?.phone || '',
        amount: t.amount,
        status: payoutStatusOf(t.status),
        requestedBy: saved.requestedBy === 'partner' ? 'partner' : saved.requestedBy === 'admin' ? 'admin' : '',
        requestedAt: t.createdAt,
        settledAt: t.settledAt,
        reference: t.reference || '',
        note: t.note || '',
        // Rows from before the destination was kept with the payout fall
        // back to the partner's bank details as they are now.
        method: saved.method || (bank.accountNumber ? 'bank' : bank.upiId ? 'upi' : ''),
        beneficiary: saved.name || bank.accountHolderName || t.worker?.name || '',
        bankName: saved.bankName ?? bank.bankName ?? '',
        accountNumber: saved.accountNumber ?? bank.accountNumber ?? '',
        ifsc: saved.ifsc ?? bank.ifscCode ?? '',
        upiId: saved.upiId ?? bank.upiId ?? '',
      };
    }).filter((p) => !wanted || p.status === wanted)
      // ?requestedBy=partner: only what partners asked for themselves.
      .filter((p) => req.query.requestedBy !== 'partner' || p.requestedBy === 'partner');

    res.json({ payouts });
  } catch (error) {
    console.error('Error listing payouts:', error);
    res.status(500).json({ message: 'Failed to load payouts' });
  }
};

// 7. Mark payouts after the bank has been dealt with.
//    Processing: put in a bank file.   Paid: transferred (needs the bank's
//    reference).   Failed: not transferred; the money goes back to the wallet.
const markPayouts: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids.filter((x: unknown) => typeof x === 'string').slice(0, 2000) : [];
    const status = String(req.body?.status || '');
    const reference = typeof req.body?.reference === 'string' ? req.body.reference.trim().slice(0, 120) : '';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 500) : '';
    const settledAt = req.body?.settledAt ? new Date(req.body.settledAt) : new Date();

    if (ids.length === 0 || !['Processing', 'Paid', 'Failed', 'Pending'].includes(status)) {
      res.status(400).json({ message: 'Choose the payouts and what to mark them as.' });
      return;
    }
    if (status === 'Paid' && !reference) {
      res.status(400).json({ message: 'Enter the bank reference for the transfer.' });
      return;
    }
    if (Number.isNaN(settledAt.getTime())) {
      res.status(400).json({ message: 'The transfer date is not a valid date.' });
      return;
    }

    const rows = await prisma.transaction.findMany({ where: { id: { in: ids }, type: 'payout' } });
    let changed = 0;
    const skipped: { id: string; reason: string }[] = [];

    for (const row of rows) {
      const current = payoutStatusOf(row.status);
      // A payout that is Paid or Failed is finished and is not changed again.
      if (current === 'Paid' || current === 'Failed') {
        skipped.push({ id: row.id, reason: `Already ${current}` });
        continue;
      }
      if (current === status) {
        skipped.push({ id: row.id, reason: `Already ${current}` });
        continue;
      }
      if ((status === 'Processing' || status === 'Pending') && current === 'Legacy') {
        skipped.push({ id: row.id, reason: 'An old record can only be marked Paid or Failed' });
        continue;
      }

      if (status === 'Failed') {
        // Guarded on the status it was read with, so marking the same payout
        // failed twice at once can only return the money once.
        const done = await prisma.$transaction(async (tx) => {
          const flipped = await tx.transaction.updateMany({
            where: { id: row.id, status: row.status },
            data: { status: 'Failed', note: note || 'Transfer failed', settledAt },
          });
          if (flipped.count === 0) return false;
          if (row.workerId) await tx.worker.update({ where: { id: row.workerId }, data: { walletBalance: { increment: row.amount } } });
          return true;
        });
        if (done) changed++; else skipped.push({ id: row.id, reason: 'Changed by someone else just now' });
        continue;
      }

      const flipped = await prisma.transaction.updateMany({
        where: { id: row.id, status: row.status },
        data: status === 'Paid'
          ? { status: 'Paid', reference, settledAt, ...(note ? { note } : {}) }
          : { status, ...(note ? { note } : {}) },
      });
      if (flipped.count > 0) changed++; else skipped.push({ id: row.id, reason: 'Changed by someone else just now' });
    }

    res.json({ success: true, changed, skipped, notFound: ids.length - rows.length });
  } catch (error) {
    console.error('Error marking payouts:', error);
    res.status(500).json({ message: 'Failed to update payouts' });
  }
};

// 5. Worker Payout Summary — replaces admin's old client-side calc (fuzzy
// substring-matching bookings to workers by id/name/phone, then fabricating
// an estimate from completedJobs*450 for any worker that match missed). Uses
// the real per-worker Transaction ledger (type 'earning' credited on job
// completion, type 'payout' debited on disbursement — see workers.ts and
// executeDisbursement above) so every figure traces to an actual row instead
// of a guess.
//
// NOTE: the eligible/hold FIFO split below intentionally duplicates
// computeEligibleBalance's logic rather than calling it per-worker — this
// runs over every worker in one bulk Transaction query instead of N+1 (one
// query per worker), which matters for an admin listing. Keep both in sync
// if the settlement logic ever changes.
const getWorkerPayoutSummary: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    // All at once: each query is a round trip to the database, which in
    // production is far from the server, and they ran one after another.
    const [holdSetting, workers, banks, transactions] = await Promise.all([
      prisma.setting.findUnique({ where: { key: 'SETTLEMENT_HOLD_HOURS' } }),
      prisma.worker.findMany({ select: { id: true, name: true, walletBalance: true } }),
      prisma.workerBankInfo.findMany(),
      prisma.transaction.findMany({
        where: { workerId: { not: null }, type: { in: ['earning', 'payout'] } },
        select: { workerId: true, type: true, status: true, amount: true, createdAt: true },
        orderBy: { createdAt: 'asc' }
      }),
    ]);
    const holdHours = Number(holdSetting?.value ?? 24);
    const bankByWorker = new Map(banks.map((b) => [b.workerId, b]));

    const txByWorker = new Map<string, typeof transactions>();
    for (const t of transactions) {
      if (!t.workerId) continue;
      const list = txByWorker.get(t.workerId) || [];
      list.push(t);
      txByWorker.set(t.workerId, list);
    }

    const now = Date.now();
    const summary = workers.map((w) => {
      const wTx = txByWorker.get(w.id) || [];
      const earnings = wTx.filter(t => t.type === 'earning');
      // A failed payout was put back in the wallet, so it has not used up any earnings.
      const payoutsSum = wTx.filter(t => t.type === 'payout' && t.status !== 'Failed').reduce((s, t) => s + t.amount, 0);
      // Asked for and set aside, but not yet transferred at the bank.
      const awaitingTransfer = wTx.filter(t => t.type === 'payout' && PAYOUT_OPEN.includes(t.status)).reduce((s, t) => s + t.amount, 0);

      // FIFO settlement: the oldest earnings are the ones already paid out.
      // What's left unconsumed is split into eligible/hold by age, so the
      // breakdown always traces back to real, timestamped ledger rows
      // rather than an approximation.
      let toConsume = payoutsSum;
      let eligible = 0;
      let hold = 0;
      for (const e of earnings) {
        let remaining = e.amount;
        if (toConsume > 0) {
          const consumed = Math.min(toConsume, remaining);
          toConsume -= consumed;
          remaining -= consumed;
        }
        if (remaining <= 0) continue;
        const ageHours = (now - e.createdAt.getTime()) / (1000 * 60 * 60);
        if (holdHours === 0 || ageHours >= holdHours) {
          eligible += remaining;
        } else {
          hold += remaining;
        }
      }

      // worker.walletBalance is the authoritative running ledger (kept in
      // sync by the same increment/decrement calls that create these
      // transactions) — used as the net figure, with eligible/hold capped
      // to it so a settings change mid-flight (or a manual balance
      // adjustment) can't report more than the worker actually has.
      const net = Math.round(w.walletBalance * 100) / 100;
      eligible = Math.min(Math.round(eligible * 100) / 100, Math.max(0, net));
      hold = Math.max(0, Math.round((net - eligible) * 100) / 100);

      const bankInfoObj: any = bankByWorker.get(w.id) || {};
      return {
        id: w.id,
        name: w.name || 'Partner Worker',
        bank: bankInfoObj.bankName || null,
        accountLast4: bankInfoObj.accountNumber ? bankInfoObj.accountNumber.slice(-4) : null,
        upiId: bankInfoObj.upiId || null,
        ifsc: bankInfoObj.ifscCode || null,
        net,
        eligible,
        hold,
        awaitingTransfer: Math.round(awaitingTransfer * 100) / 100,
        bankVerified: bankInfoObj.status === 'Verified',
      };
    });

    res.json({ holdHours, workers: summary });
  } catch (error) {
    console.error('Error building worker payout summary:', error);
    res.status(500).json({ message: 'Failed to load payout summary' });
  }
};

router.get('/settings', requireAdminAuth, getPayoutSettings);
router.put('/settings', requireAdminAuth, updatePayoutSettings);
router.get('/worker-summary', requireFinanceAuth, getWorkerPayoutSummary);
router.post('/disburse', requireSelfOrAdminBody, disburseWorkerPayout);
router.post('/batch-disburse', requireFinanceAuth, batchDisbursePayouts);
router.get('/list', requireFinanceAuth, listPayouts);
router.post('/mark', requireFinanceAuth, markPayouts);

export default router;
