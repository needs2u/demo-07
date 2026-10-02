// Shared Expo push helpers for single and batch mobile notifications.
export interface PushMessagePayload {
  to: string;
  title: string;
  body: string;
  sound?: 'default' | null;
  priority?: 'default' | 'normal' | 'high';
  channelId?: string;
  data?: Record<string, unknown>;
  // Shown as the big picture on Android; iOS needs a notification service extension.
  richContent?: { image: string };
}

export interface PushTicketRef {
  id: string;
  to: string;
}

export interface PushSendResult {
  successCount: number;
  failureCount: number;
  // Expo error code (DeviceNotRegistered, InvalidCredentials, ...) -> count
  errors: Record<string, number>;
  // Tokens Expo says can never receive a push again — callers should clear them.
  invalidTokens: string[];
  // Accepted tickets, for checkExpoPushReceipts() once FCM/APNs has responded.
  tickets: PushTicketRef[];
}

const EXPO_SEND_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
const EXPO_HEADERS = {
  'Accept': 'application/json',
  'Accept-encoding': 'gzip, deflate',
  'Content-Type': 'application/json',
};

export const sendExpoPushNotification = async (
  to: string,
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<void> => {
  if (!to || typeof to !== 'string' || !to.trim()) return;
  try {
    const payload = [
      {
        to: to.trim(),
        sound: 'default',
        title,
        body,
        channelId: 'default',
        priority: 'high',
        data: data || {},
      },
    ];
    const res = await fetch(EXPO_SEND_URL, {
      method: 'POST',
      headers: EXPO_HEADERS,
      body: JSON.stringify(payload),
    });
    const result = await res.json().catch(() => null);
    console.log(`[Expo Push] To ${to.slice(0, 25)}... HTTP ${res.status}:`, JSON.stringify(result));
  } catch (err) {
    console.error('Error sending push notification:', err);
  }
};

const recordError = (result: PushSendResult, code: string, count = 1) => {
  result.errors[code] = (result.errors[code] || 0) + count;
  result.failureCount += count;
};

// Tickets come back in the same order as the messages that were sent.
const recordTickets = (result: PushSendResult, chunk: PushMessagePayload[], tickets: any[]) => {
  chunk.forEach((msg, idx) => {
    const ticket = tickets[idx];
    if (ticket?.status === 'ok') {
      result.successCount++;
      if (ticket.id) result.tickets.push({ id: ticket.id, to: msg.to });
      return;
    }
    const code = ticket?.details?.error || 'UnknownError';
    console.warn('[Expo Push Ticket Error]:', code, ticket?.message);
    if (code === 'DeviceNotRegistered') result.invalidTokens.push(msg.to);
    recordError(result, code);
  });
};

export const sendBatchExpoPushNotifications = async (
  messages: PushMessagePayload[]
): Promise<PushSendResult> => {
  const result: PushSendResult = { successCount: 0, failureCount: 0, errors: {}, invalidTokens: [], tickets: [] };
  if (!messages || messages.length === 0) {
    return result;
  }

  // Filter valid tokens and ensure default channel and priority
  const validMessages = messages
    .filter((m) => m.to && typeof m.to === 'string' && m.to.trim().length > 0)
    .map((m) => ({
      ...m,
      to: m.to.trim(),
      sound: m.sound !== undefined ? m.sound : 'default',
      channelId: m.channelId || 'default',
      priority: m.priority || 'high',
    }));

  const CHUNK_SIZE = 100; // Expo maximum messages per HTTP batch

  for (let i = 0; i < validMessages.length; i += CHUNK_SIZE) {
    const chunk = validMessages.slice(i, i + CHUNK_SIZE);
    try {
      const response = await fetch(EXPO_SEND_URL, {
        method: 'POST',
        headers: EXPO_HEADERS,
        body: JSON.stringify(chunk),
      });

      if (response.ok) {
        const ticketData = await response.json().catch(() => null);
        console.log(`[Expo Batch Chunk] HTTP ${response.status}:`, JSON.stringify(ticketData));
        if (Array.isArray(ticketData?.data)) {
          recordTickets(result, chunk, ticketData.data);
        } else {
          recordError(result, ticketData?.errors?.[0]?.code || 'UnknownError', chunk.length);
        }
      } else {
        const errorText = await response.text();
        console.error('Expo push API non-200 response:', errorText);

        // If batch was rejected due to mixed experience IDs or batch constraints,
        // fallback to individual delivery so every token from any project is delivered
        if (errorText.includes('PUSH_TOO_MANY_EXPERIENCE_IDS') || chunk.length > 1) {
          console.log(`[Push] Falling back to individual delivery for ${chunk.length} messages...`);
          for (const msg of chunk) {
            try {
              const singleRes = await fetch(EXPO_SEND_URL, {
                method: 'POST',
                headers: EXPO_HEADERS,
                body: JSON.stringify([msg]),
              });
              const singleTicket = await singleRes.json().catch(() => null);
              console.log(`[Expo Single Push] To ${msg.to.slice(0, 25)}... HTTP ${singleRes.status}:`, JSON.stringify(singleTicket));
              if (singleRes.ok && Array.isArray(singleTicket?.data)) {
                recordTickets(result, [msg], singleTicket.data);
              } else {
                recordError(result, singleTicket?.errors?.[0]?.code || `HTTP_${singleRes.status}`);
              }
            } catch {
              recordError(result, 'NetworkError');
            }
          }
        } else {
          recordError(result, `HTTP_${response.status}`, chunk.length);
        }
      }
    } catch (err) {
      console.error('Error sending batch push notifications chunk:', err);
      recordError(result, 'NetworkError', chunk.length);
    }
  }

  return result;
};

// A ticket only means Expo accepted the message. Whether FCM/APNs actually
// took it (missing FCM credentials, uninstalled app, ...) only shows up in the
// receipt, which is available a few seconds after sending.
export const checkExpoPushReceipts = async (
  tickets: PushTicketRef[]
): Promise<{ delivered: number; failed: number; pending: number; errors: Record<string, number>; invalidTokens: string[] }> => {
  const summary = { delivered: 0, failed: 0, pending: 0, errors: {} as Record<string, number>, invalidTokens: [] as string[] };
  const CHUNK_SIZE = 1000; // Expo maximum receipt ids per request

  for (let i = 0; i < tickets.length; i += CHUNK_SIZE) {
    const chunk = tickets.slice(i, i + CHUNK_SIZE);
    try {
      const response = await fetch(EXPO_RECEIPTS_URL, {
        method: 'POST',
        headers: EXPO_HEADERS,
        body: JSON.stringify({ ids: chunk.map((t) => t.id) }),
      });
      const receipts = (await response.json().catch(() => null))?.data || {};
      for (const ticket of chunk) {
        const receipt = receipts[ticket.id];
        if (!receipt) {
          summary.pending++;
        } else if (receipt.status === 'ok') {
          summary.delivered++;
        } else {
          const code = receipt.details?.error || 'UnknownError';
          console.warn('[Expo Push Receipt Error]:', code, receipt.message);
          if (code === 'DeviceNotRegistered') summary.invalidTokens.push(ticket.to);
          summary.errors[code] = (summary.errors[code] || 0) + 1;
          summary.failed++;
        }
      }
    } catch (err) {
      console.error('Error fetching push receipts:', err);
      summary.pending += chunk.length;
    }
  }

  return summary;
};
