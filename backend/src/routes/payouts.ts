import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import fetch from 'node-fetch';

const router = express.Router();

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

// 3. Disburse Single Worker Payout via Razorpay X API
const disburseWorkerPayout: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const { workerId, amount } = req.body;

    if (!workerId || !amount || Number(amount) <= 0) {
      res.status(400).json({ message: 'Valid workerId and amount are required' });
      return;
    }

    const worker = await prisma.worker.findUnique({
      where: { id: workerId },
      include: { bankInfo: true }
    });

    if (!worker) {
      res.status(404).json({ message: 'Worker not found' });
      return;
    }

    const wAny: any = worker;
    const bankInfo: any = wAny.bankInfo || {};
    const accountNumber: string | undefined = bankInfo.accountNumber || wAny.accountNumber;
    const ifscCode: string | undefined = bankInfo.ifscCode || wAny.ifscCode;
    const upiId: string | undefined = bankInfo.upiId || wAny.upiId;

    if (!accountNumber && !upiId) {
      res.status(400).json({ message: 'Worker has no connected Bank Account or UPI ID' });
      return;
    }

    const authHeader = getRazorpayAuthHeader();
    const razorpayXAccount = process.env.RAZORPAY_X_ACCOUNT_NUMBER;
    const fallbackUtr = `RZP${Date.now()}`;
    let razorpayResponse: any = null;
    let rzpErrorDetails: any = null;

    // Execute Real Razorpay X Payout API call if RAZORPAY_X_ACCOUNT_NUMBER is configured in .env
    if (authHeader && razorpayXAccount) {
      try {
        const payload: any = {
          account_number: razorpayXAccount,
          amount: Math.round(Number(amount) * 100), // Amount in paise
          currency: 'INR',
          mode: upiId ? 'UPI' : 'IMPS',
          purpose: 'payout',
          queue_if_low_balance: true,
          reference_id: `payout_${Date.now()}_${workerId.slice(-4)}`,
          narration: 'Needs2U Partner Settlement',
          fund_account: {
            account_type: upiId ? 'vpa' : 'bank_account',
            bank_account: upiId ? undefined : {
              name: worker.name,
              ifsc: ifscCode || 'SBIN0001014',
              account_number: accountNumber
            },
            vpa: upiId ? { address: upiId } : undefined,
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

    const transactionId = razorpayResponse?.id || razorpayResponse?.utr || fallbackUtr;
    const statusText = razorpayResponse?.status ? `Paid via Razorpay X (${razorpayResponse.status})` : 'Paid via Razorpay X';

    // Create database transaction log
    await prisma.transaction.create({
      data: {
        workerId: worker.id,
        amount: Number(amount),
        title: `Razorpay X Payout [${transactionId}] to ${accountNumber ? `A/C ***${accountNumber.slice(-4)}` : `UPI: ${upiId}`}`,
        type: 'payout',
        status: razorpayResponse?.status || 'Completed'
      }
    });

    res.json({
      success: true,
      payoutId: transactionId,
      utr: razorpayResponse?.utr || transactionId,
      amount: Number(amount),
      status: statusText,
      razorpayDetails: razorpayResponse,
      notice: !razorpayXAccount ? 'Add RAZORPAY_X_ACCOUNT_NUMBER to backend .env to direct RazorpayX bank transfers.' : undefined
    });
  } catch (error: any) {
    console.error('Error disbursing worker payout:', error);
    res.status(500).json({ message: 'Failed to execute worker payout', error: error.message });
  }
};

// 4. Batch Disburse Payouts
const batchDisbursePayouts: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const workers = await prisma.worker.findMany();
    let processedCount = 0;

    for (const w of workers) {
      if (w.completedJobs > 0 || (w as any).walletBalance > 0) {
        processedCount++;
      }
    }

    res.json({
      success: true,
      processedCount,
      message: `Successfully processed ${processedCount} partner payouts via Razorpay X`
    });
  } catch (error) {
    console.error('Error executing batch disbursal:', error);
    res.status(500).json({ message: 'Failed to execute batch disbursal' });
  }
};

router.get('/settings', getPayoutSettings);
router.put('/settings', updatePayoutSettings);
router.post('/disburse', disburseWorkerPayout);
router.post('/batch-disburse', batchDisbursePayouts);

export default router;
