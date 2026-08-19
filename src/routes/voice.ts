import express, { Request, Response } from 'express';
import twilio from 'twilio';
import prisma from '../prismaClient';

const router = express.Router();

const accountSid = process.env.TWILIO_ACCOUNT_SID || 'dummy_account_sid';
const authToken = process.env.TWILIO_AUTH_TOKEN || 'dummy_auth_token';
const twimlAppSid = process.env.TWILIO_TWIML_APP_SID || 'dummy_twiml_app_sid';
const apiKey = process.env.TWILIO_API_KEY || 'dummy_api_key';
const apiSecret = process.env.TWILIO_API_SECRET || 'dummy_api_secret';

const VoiceResponse = twilio.twiml.VoiceResponse;
const AccessToken = twilio.jwt.AccessToken;
const VoiceGrant = AccessToken.VoiceGrant;

router.post('/token', async (req: Request, res: Response): Promise<void> => {
  try {
    const { identity } = req.body;
    if (!identity) {
      res.status(400).json({ error: 'identity is required' });
      return;
    }

    const token = new AccessToken(accountSid, apiKey, apiSecret, {
      identity,
      ttl: 3600
    });

    const voiceGrant = new VoiceGrant({
      outgoingApplicationSid: twimlAppSid,
      incomingAllow: true
    });
    token.addGrant(voiceGrant);

    res.json({ token: token.toJwt(), identity });
  } catch (error) {
    console.error('Error generating token:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.post('/twiml', async (req: Request, res: Response): Promise<void> => {
  try {
    const { To, From, bookingId } = req.body;
    const response = new VoiceResponse();
    
    if (To) {
      const dial = response.dial({
        callerId: From,
        record: 'record-from-answer',
        recordingStatusCallback: `${req.protocol}://${req.get('host')}/api/voice/recording${bookingId ? '?bookingId='+bookingId : ''}`,
        recordingStatusCallbackEvent: ['completed'],
      });
      dial.client(To);
    } else {
      response.say('We are sorry, the call could not be completed.');
    }

    res.set('Content-Type', 'text/xml');
    res.send(response.toString());
  } catch (error) {
    console.error('Error generating TwiML:', error);
    res.status(500).send('Error');
  }
});

router.post('/recording', async (req: Request, res: Response): Promise<void> => {
  try {
    const { RecordingUrl, CallDuration, ParentCallSid } = req.body;
    const { bookingId } = req.query;
    
    console.log(`Recording available at: ${RecordingUrl} for call ${ParentCallSid}`);
    
    if (bookingId && typeof bookingId === 'string') {
      const existingLog = await prisma.callLog.findFirst({
        where: { bookingId: bookingId },
        orderBy: { createdAt: 'desc' }
      });
      
      if (existingLog) {
        await prisma.callLog.update({
          where: { id: existingLog.id },
          data: {
            recordingUrl: RecordingUrl,
            duration: parseInt(CallDuration || '0'),
          }
        });
      }
    }

    res.status(200).send('OK');
  } catch (error) {
    console.error('Error in recording webhook:', error);
    res.status(500).send('Error');
  }
});

router.post('/log-call', async (req: Request, res: Response): Promise<void> => {
  try {
    const { bookingId, callerId, receiverId, callerRole, duration, status } = req.body;

    const callLog = await prisma.callLog.create({
      data: {
        bookingId,
        callerId,
        receiverId,
        callerRole,
        duration: duration || 0,
        status: status || 'Completed'
      }
    });

    res.json(callLog);
  } catch (error) {
    console.error('Error logging call:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.get('/logs/:bookingId', async (req: Request, res: Response): Promise<void> => {
  try {
    const { bookingId } = req.params;
    const logs = await prisma.callLog.findMany({
      where: { bookingId: bookingId as string },
      orderBy: { createdAt: 'desc' }
    });
    res.json(logs);
  } catch (error) {
    console.error('Error fetching logs:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

export default router;
