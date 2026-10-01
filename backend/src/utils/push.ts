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
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([{ to: to.trim(), sound: 'default', title, body, data: data || {} }]),
    });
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

  // Filter valid tokens
  const validMessages = messages.filter(
    (m) => m.to && typeof m.to === 'string' && m.to.trim().length > 0
  );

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
        successCount += chunk.length;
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
