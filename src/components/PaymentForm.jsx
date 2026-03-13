import { useState } from 'react';
import { PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import './PaymentForm.css';

export default function PaymentForm({ plan, returnUrl }) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setError(null);
    setLoading(true);

    try {
      const { error: stripeError } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: returnUrl,
        },
      });

      if (stripeError) {
        setError(stripeError.message || 'Payment failed');
        setLoading(false);
        return;
      }

      // If we get here, user may have been redirected for 3DS
      // confirmPayment will redirect, so we don't need to call onSuccess here
    } catch (err) {
      setError(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="payment-form">
      {plan && (
        <div className="plan-summary">
          <h3>{plan.name}</h3>
          <p className="plan-price">{plan.price_display ?? plan.price}</p>
          {plan.connects != null && (
            <p className="plan-connects">{plan.connects} connects</p>
          )}
        </div>
      )}

      <PaymentElement
        options={{
          layout: 'tabs',
        }}
      />

      {error && (
        <div className="message error" role="alert">
          {error}
        </div>
      )}

      <button
        type="submit"
        className="submit-btn"
        disabled={!stripe || !elements || loading}
      >
        {loading ? 'Processing...' : 'Pay now'}
      </button>
    </form>
  );
}
