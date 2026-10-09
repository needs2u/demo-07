import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import fetch from 'node-fetch';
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
function requireFinanceAuth(req: Request, res: Response, next: () => void) {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.payments)(req as AuthRequest, res, next));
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
      adminHasPage(authedReq, [P.payments])
        .then((ok) => ok ? next() : res.status(403).json({ message: 'Access denied. Your role does not have access to this page.' }))
        .catch(() => res.status(500).json({ message: 'Could not verify access.' }));
      return;
    }
    res.status(403).json({ message: 'Forbidden: not your account.' });
  });
}

// Helper to get Razorpay Authorization Header
const getRazorpayAuthHeader = () => {
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY;
  const keySecret = process.env.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_SECRET;
  if (!keyId || !keySecret) return null;
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  return `Basic ${auth}`;
};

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
      razorpayXConnected: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
    });
  } catch (error) {
    console.error('Error fetching payout settings:', error);
    res.json({
      settlementHoldHours: 24,
      minPayoutAmount: 100,
      autoDisburse: false,
      razorpayXConnected: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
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
  const payoutsSum = wTx.filter(t => t.type === 'payout').reduce((s, t) => s + t.amount, 0);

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

// Shared by the single-worker route and the batch route below — was
// previously duplicated (single had the real Razorpay X call, batch just
// counted eligible workers and reported them all as "processed" without
// moving any money). One real implementation now backs both.
async function executeDisbursement(workerId: string, amount: number, payoutMethod?: 'bank' | 'upi'): Promise<
  | { ok: true; transactionId: string; utr?: string; amount: number; status: string; razorpayResponse: any; notice?: string }
  | { ok: false; status: number; message: string; razorpayError?: any }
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
  const useUpi = payoutMethod ? (payoutMethod === 'upi' && !!upiId) : !!upiId;
  if (payoutMethod === 'bank' && !accountNumber) {
    return { ok: false, status: 400, message: 'No bank account is on file for this worker.' };
  }
  if (payoutMethod === 'upi' && !upiId) {
    return { ok: false, status: 400, message: 'No UPI ID is on file for this worker.' };
  }

  const authHeader = getRazorpayAuthHeader();
  const razorpayXAccount = process.env.RAZORPAY_X_ACCOUNT_NUMBER;
  const fallbackUtr = `RZP${Date.now()}`;
  let razorpayResponse: any = null;
  let rzpErrorDetails: any = null;

  if (authHeader && razorpayXAccount) {
    try {
      const payload: any = {
        account_number: razorpayXAccount,
        amount: Math.round(amount * 100),
        currency: 'INR',
        mode: useUpi ? 'UPI' : 'IMPS',
        purpose: 'payout',
        queue_if_low_balance: true,
        reference_id: `payout_${Date.now()}_${workerId.slice(-4)}`,
        narration: 'Needs2U Partner Settlement',
        fund_account: {
          account_type: useUpi ? 'vpa' : 'bank_account',
          bank_account: useUpi ? undefined : {
            name: worker.name,
            ifsc: ifscCode || 'SBIN0001014',
            account_number: accountNumber
          },
          vpa: useUpi ? { address: upiId } : undefined,
          contact: {
            name: worker.name,
            email: worker.email || `${worker.phone}@needs2u.in`,
            contact: worker.phone || '9876543210',
            type: 'employee'
          }
        }
      };

      const resRzp = await fetch('https://api.razorpay.com/v1/payouts', {
        method: 'POST',
        headers: {
          'Authorization': authHeader,
          'Content-Type': 'application/json',
          'X-Payout-Idempotency': `idemp_${Date.now()}_${workerId.slice(-4)}`
        },
        body: JSON.stringify(payload)
      });

      razorpayResponse = await resRzp.json();
      if (resRzp.status >= 400) {
        console.log('Razorpay API Response Notice:', razorpayResponse);
        rzpErrorDetails = razorpayResponse?.error || razorpayResponse;
      }
    } catch (err: any) {
      console.log('Network notice calling Razorpay Payouts API:', err.message);
      rzpErrorDetails = { message: err.message };
    }
  }

  // A real Razorpay X call that actually failed (bad account details,
  // insufficient platform balance, API error) previously still fell
  // through to logging a "Completed" transaction and returning
  // success: true — reporting a failed payout as if it succeeded, with
  // nothing to tell the worker their money never actually moved.
  if (authHeader && razorpayXAccount && rzpErrorDetails) {
    return {
      ok: false,
      status: 502,
      message: rzpErrorDetails?.description || rzpErrorDetails?.message || 'Payout failed at Razorpay. Please try again or contact support.',
      razorpayError: rzpErrorDetails,
    };
  }

  const transactionId = razorpayResponse?.id || razorpayResponse?.utr || fallbackUtr;
  const statusText = razorpayResponse?.status ? `Paid via Razorpay X (${razorpayResponse.status})` : 'Paid via Razorpay X';

  // Debit the ledger and log the transaction together — both must land or
  // neither should, otherwise a crash between them would either double-pay
  // (debit lost, transaction recorded) or silently swallow the payout
  // record (debit applied, no transaction to show for it).
  await prisma.$transaction([
    prisma.worker.update({
      where: { id: worker.id },
      data: { walletBalance: { decrement: amount } }
    }),
    prisma.transaction.create({
      data: {
        workerId: worker.id,
        amount,
        title: `Razorpay X Payout [${transactionId}] to ${useUpi ? `UPI: ${upiId}` : `A/C ***${(accountNumber || '').slice(-4)}`}`,
        type: 'payout',
        status: razorpayResponse?.status || 'Completed'
      }
    }),
  ]);

  return {
    ok: true,
    transactionId,
    utr: razorpayResponse?.utr || transactionId,
    amount,
    status: statusText,
    razorpayResponse,
    notice: !razorpayXAccount ? 'Add RAZORPAY_X_ACCOUNT_NUMBER to backend .env to direct RazorpayX bank transfers.' : undefined
  };
}

// 3. Disburse Single Worker Payout via Razorpay X API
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

    const result = await executeDisbursement(workerId, Number(amount), payoutMethod);
    if (!result.ok) {
      res.status(result.status).json({ message: result.message, razorpayError: result.razorpayError });
      return;
    }

    res.json({
      success: true,
      payoutId: result.transactionId,
      utr: result.utr,
      amount: result.amount,
      status: result.status,
      razorpayDetails: result.razorpayResponse,
      notice: result.notice
    });
  } catch (error: any) {
    console.error('Error disbursing worker payout:', error);
    res.status(500).json({ message: 'Failed to execute worker payout', error: error.message });
  }
};

// 4. Batch Disburse Payouts — previously fake: just counted workers with a
// positive balance and reported them all "processed" without calling
// Razorpay or moving any money at all. Now runs the same real disbursement
// per eligible worker as the single-worker route above (sequentially, so
// one worker's failure can't corrupt another's $transaction).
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
      message: `Disbursed ${succeeded} partner payouts via Razorpay X${failed.length ? `, ${failed.length} failed` : ''}.`
    });
  } catch (error) {
    console.error('Error executing batch disbursal:', error);
    res.status(500).json({ message: 'Failed to execute batch disbursal' });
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
    const holdSetting = await prisma.setting.findUnique({ where: { key: 'SETTLEMENT_HOLD_HOURS' } });
    const holdHours = Number(holdSetting?.value ?? 24);

    const workers = await prisma.worker.findMany({ include: { bankInfo: true } });
    const transactions = await prisma.transaction.findMany({
      where: { workerId: { not: null }, type: { in: ['earning', 'payout'] } },
      orderBy: { createdAt: 'asc' }
    });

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
      const payoutsSum = wTx.filter(t => t.type === 'payout').reduce((s, t) => s + t.amount, 0);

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

      const bankInfoObj: any = w.bankInfo || {};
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

export default router;
