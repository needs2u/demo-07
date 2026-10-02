// Shared Expo push helpers for single and batch mobile notifications.
export interface PushMessagePayload {
  to: string;
  title: string;
  body: string;
  sound?: 'default' | null;
  priority?: 'default' | 'normal' | 'high';
  channelId?: string;
  data?: Record<string, unknown>;
}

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
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const result = await res.json().catch(() => null);
    console.log(`[Expo Push] To ${to.slice(0, 25)}... HTTP ${res.status}:`, JSON.stringify(result));
  } catch (err) {
    console.error('Error sending push notification:', err);
  }
};

export const sendBatchExpoPushNotifications = async (
  messages: PushMessagePayload[]
): Promise<{ successCount: number; failureCount: number }> => {
  if (!messages || messages.length === 0) {
    return { successCount: 0, failureCount: 0 };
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

  let successCount = 0;
  let failureCount = 0;
  const CHUNK_SIZE = 100; // Expo maximum messages per HTTP batch

  for (let i = 0; i < validMessages.length; i += CHUNK_SIZE) {
    const chunk = validMessages.slice(i, i + CHUNK_SIZE);
    try {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(chunk),
      });

      if (response.ok) {
        const ticketData = await response.json().catch(() => null);
        console.log(`[Expo Batch Chunk Success] HTTP ${response.status}:`, JSON.stringify(ticketData));
        if (ticketData?.data && Array.isArray(ticketData.data)) {
          ticketData.data.forEach((ticket: any) => {
            if (ticket.status === 'ok') {
              successCount++;
            } else {
              console.warn('[Expo Push Ticket Error]:', ticket.message, ticket.details);
              failureCount++;
            }
          });
        } else {
          successCount += chunk.length;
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
              const singleRes = await fetch('https://exp.host/--/api/v2/push/send', {
                method: 'POST',
                headers: {
                  'Accept': 'application/json',
                  'Accept-encoding': 'gzip, deflate',
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify([msg]),
              });
              const singleTicket = await singleRes.json().catch(() => null);
              console.log(`[Expo Single Push] To ${msg.to.slice(0, 25)}... HTTP ${singleRes.status}:`, JSON.stringify(singleTicket));
              if (singleRes.ok) {
                successCount++;
              } else {
                failureCount++;
              }
            } catch {
              failureCount++;
            }
          }
        } else {
          failureCount += chunk.length;
        }
      }
    } catch (err) {
      console.error('Error sending batch push notifications chunk:', err);
      failureCount += chunk.length;
    }
  }

  return { successCount, failureCount };
};
