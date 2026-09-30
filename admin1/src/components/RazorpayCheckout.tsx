import { useState } from 'react';
import { Button } from './ui/button';

// Extend the Window interface for Razorpay
declare global {
  interface Window {
    Razorpay: any;
  }
}

export function RazorpayCheckout() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => {
        resolve(true);
      };
      script.onerror = () => {
        resolve(false);
      };
      document.body.appendChild(script);
    });
  };

  const handlePayment = async () => {
    setLoading(true);
    setMessage('');

    try {
      // 1. Load the script
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        setMessage('Failed to load Razorpay SDK. Please check your connection.');
        setLoading(false);
        return;
      }

      // 2. Call backend to create order
      const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
      const orderResponse = await fetch(`${BACKEND_URL}/api/razorpay/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: 50000, currency: 'INR' }), // 500.00 INR
      });

      if (!orderResponse.ok) {
        throw new Error('Failed to create order');
      }

      const orderData = await orderResponse.json();

      // 3. Initialize Razorpay Checkout
      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID, // Enter the Key ID generated from the Dashboard
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Needs2U',
        description: 'Wallet Recharge',
        order_id: orderData.id,
        handler: async function (response: any) {
          try {
            setMessage('Verifying payment...');
            // 4. Verify payment on backend
            const verifyResponse = await fetch(`${BACKEND_URL}/api/razorpay/verify-payment`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyResponse.json();

            if (verifyData.success) {
              setMessage('Payment successful! Your wallet has been recharged.');
            } else {
              setMessage('Payment verification failed.');
            }
          } catch (error) {
            console.error('Verification error', error);
            setMessage('Error verifying payment.');
          }
        },
        prefill: {
          name: 'Customer Name',
          email: 'customer@example.com',
          contact: '9999999999',
        },
        theme: {
          color: '#4f46e5',
        },
      };

      const paymentObject = new window.Razorpay(options);
      
      paymentObject.on('payment.failed', function (response: any) {
        console.error('Payment failed', response.error);
        setMessage(`Payment failed: ${response.error.description}`);
      });
      
      paymentObject.open();
    } catch (error: any) {
      console.error('Payment Error', error);
      setMessage(error.message || 'An error occurred during payment setup.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-4 p-4 border rounded-xl bg-white shadow-sm max-w-sm">
      <h3 className="font-semibold text-lg">Razorpay Checkout</h3>
      <p className="text-sm text-gray-500">Test integrating Razorpay Web Checkout into the application.</p>
      
      <Button onClick={handlePayment} disabled={loading} className="w-full">
        {loading ? 'Processing...' : 'Pay ₹500'}
      </Button>
      
      {message && (
        <div className={`text-sm mt-2 p-2 rounded flex-wrap max-w-full ${message.includes('success') ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
          {message}
        </div>
      )}
    </div>
  );
}
