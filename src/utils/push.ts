// Shared Expo push helper — the existing inline fetch call in workers.ts's
// booking-cancellation notification duplicated this exact request shape;
// pulled out so the KYC/bank/vehicle approval notifications below don't
// duplicate it a third and fourth time.
export const sendExpoPushNotification = async (
  to: string,
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<void> => {
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([{ to, sound: 'default', title, body, data: data || {} }]),
    });
  } catch (err) {
    console.error('Error sending push notification:', err);
  }
};
