import { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';
import { getDurations, createPaymentIntent, confirmPayment, cancelSubscription } from '../api/subscriptionApi';
import PaymentForm from './PaymentForm';
import './SubscriptionForm.css';

const STEP = { ENTER_DETAILS: 1, SELECT_PLAN: 2, PAYMENT: 3, SUCCESS: 4 };

export default function SubscriptionForm() {
  const [pharmacyId, setPharmacyId] = useState('');
  const [durationId, setDurationId] = useState('');
  const [duration, setDuration] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [step, setStep] = useState(STEP.ENTER_DETAILS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [clientSecret, setClientSecret] = useState(null);
  const [publishableKey, setPublishableKey] = useState(null);
  const [planFromIntent, setPlanFromIntent] = useState(null);
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [successMessage, setSuccessMessage] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelSuccess, setCancelSuccess] = useState(null);

  // Handle return from 3D Secure redirect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentIntent = params.get('payment_intent');
    const redirectStatus = params.get('redirect_status');

    if (paymentIntent && redirectStatus === 'succeeded') {
      setConfirmingPayment(true);
      setError(null);
      confirmPayment(paymentIntent)
        .then((res) => {
          setSuccessMessage(res.message || 'Payment confirmed and subscription activated');
          setStep(STEP.SUCCESS);
          window.history.replaceState({}, '', window.location.pathname);
        })
        .catch((err) => {
          setError(err.message || 'Failed to confirm payment');
        })
        .finally(() => {
          setConfirmingPayment(false);
        });
    }
  }, []);

  const handleGetPlans = async (e) => {
    e.preventDefault();
    setError(null);
    setDuration(null);
    setSelectedPlan(null);

    const id = durationId.trim();
    if (!id) {
      setError('Please enter Duration ID.');
      return;
    }

    setLoading(true);

    try {
      const res = await getDurations(id);
      const durationData = res?.success ? res.data : null;
      setDuration(durationData);
      setStep(STEP.SELECT_PLAN);
    } catch (err) {
      setError(err.message || 'Failed to fetch plans');
    } finally {
      setLoading(false);
    }
  };

  const handleProceed = async (e) => {
    e.preventDefault();
    if (!selectedPlan || !pharmacyId.trim()) {
      setError(pharmacyId.trim() ? 'Please select a plan.' : 'Please enter Pharmacy ID.');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const returnUrl = `${window.location.origin}${window.location.pathname || '/'}`;
      const res = await createPaymentIntent({
        pharmacy_id: pharmacyId.trim(),
        plan_id: selectedPlan.id,
        return_url: returnUrl,
      });

      // Support both { client_secret, publishable_key } and { data: { client_secret, publishable_key } }
      const payload = res.data ?? res;
      const clientSecretVal = payload.client_secret;
      const pk = payload.publishable_key;
      const planVal = payload.plan ?? res.plan;

      if (!clientSecretVal) {
        console.error('create-payment-intent response:', res);
        throw new Error('Backend must return client_secret');
      }
      if (!pk) {
        console.error('create-payment-intent response:', res);
        throw new Error('Backend must return publishable_key (must match the Stripe account that created the PaymentIntent)');
      }

      setClientSecret(clientSecretVal);
      setPublishableKey(pk);
      setPlanFromIntent(planVal);
      setStep(STEP.PAYMENT);
    } catch (err) {
      setError(err.message || 'Failed to start checkout');
    } finally {
      setLoading(false);
    }
  };

  const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

  if (confirmingPayment) {
    return (
      <div className="subscription-form-wrapper">
        <p className="subtitle">Confirming your payment...</p>
      </div>
    );
  }

  if (step === STEP.SUCCESS) {
    const handleCancelSubscription = async () => {
      if (!pharmacyId.trim()) {
        setError('Pharmacy ID required');
        return;
      }
      if (!confirm('Cancel your subscription?')) return;

      setCancelLoading(true);
      setError(null);
      setCancelSuccess(null);
      try {
        const token = import.meta.env.VITE_AUTH_TOKEN || null;
        await cancelSubscription({ pharmacy_id: pharmacyId.trim() }, token);
        setCancelSuccess('Subscription cancelled successfully');
      } catch (err) {
        setError(err.message || 'Failed to cancel subscription');
      } finally {
        setCancelLoading(false);
      }
    };

    return (
      <div className="subscription-form-wrapper">
        <div className="message success" role="status">
          <strong>{successMessage}</strong>
        </div>
        {cancelSuccess && (
          <div className="message success" role="status">
            {cancelSuccess}
          </div>
        )}
        <button
          type="button"
          className="cancel-btn"
          onClick={handleCancelSubscription}
          disabled={cancelLoading}
        >
          {cancelLoading ? 'Cancelling...' : 'Cancel subscription'}
        </button>
      </div>
    );
  }

  if (step === STEP.PAYMENT && clientSecret && stripePromise) {
    return (
      <div className="subscription-form-wrapper">
        <h2>Complete Payment</h2>
        <Elements
          stripe={stripePromise}
          options={{
            clientSecret,
            appearance: {
              theme: 'stripe',
              variables: {
                borderRadius: '4px',
              },
            },
          }}
        >
          <PaymentForm plan={planFromIntent} returnUrl={`${window.location.origin}${window.location.pathname || '/'}`} />
        </Elements>
      </div>
    );
  }

  return (
    <div className="subscription-form-wrapper">
      <h2>Subscription Payment</h2>
      <p className="subtitle">Enter pharmacy and duration ID to load plans</p>

      <div className="manage-subscription">
        <button
          type="button"
          className="cancel-btn secondary"
          onClick={async () => {
            const id = pharmacyId.trim();
            if (!id) {
              setError('Enter Pharmacy ID above to cancel subscription.');
              return;
            }
            if (!confirm('Cancel your subscription?')) return;

            setCancelLoading(true);
            setError(null);
            try {
              const token = import.meta.env.VITE_AUTH_TOKEN || null;
              await cancelSubscription({ pharmacy_id: id }, token);
              setError(null);
              setDuration(null);
              setSelectedPlan(null);
              alert('Subscription cancelled successfully');
            } catch (err) {
              setError(err.message || 'Failed to cancel subscription');
            } finally {
              setCancelLoading(false);
            }
          }}
          disabled={cancelLoading}
        >
          {cancelLoading ? 'Cancelling...' : 'Cancel subscription'}
        </button>
      </div>

      <form onSubmit={handleGetPlans} className="subscription-form">
        <div className="form-group">
          <label htmlFor="pharmacy_id">Pharmacy ID</label>
          <input
            id="pharmacy_id"
            type="text"
            placeholder="e.g. 1"
            value={pharmacyId}
            onChange={(e) => setPharmacyId(e.target.value)}
            disabled={loading}
          />
        </div>

        <div className="form-group">
          <label htmlFor="duration_id">Duration ID</label>
          <div className="input-row">
            <input
              id="duration_id"
              type="text"
              placeholder="e.g. 1"
              value={durationId}
              onChange={(e) => setDurationId(e.target.value)}
              disabled={loading}
            />
            <button
              type="submit"
              className="action-btn"
              disabled={loading}
            >
              {loading ? 'Loading...' : 'Get Plans'}
            </button>
          </div>
        </div>

        {error && (
          <div className="message error" role="alert">
            {error}
          </div>
        )}

        {duration && duration.all_plans_details?.length > 0 && (
          <>
            <div className="duration-info">
              <h3>{duration.name}</h3>
              <p className="duration-time">{duration.duration_time}</p>
              {duration.description && (
                <p className="duration-desc">{duration.description}</p>
              )}
            </div>

            <div className="form-group">
              <label>Select Plan</label>
              <div className="plan-cards">
                {duration.all_plans_details.map((plan) => {
                  const isSelected = selectedPlan?.id === plan.id;

                  return (
                    <button
                      key={plan.id}
                      type="button"
                      className={`plan-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedPlan(plan)}
                      disabled={loading}
                    >
                      <span className="plan-name">{plan.plan_name}</span>
                      <span className="plan-price">{plan.price}</span>
                      <span className="plan-connects">{plan.connect} connects</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              className="submit-btn"
              disabled={!selectedPlan || !pharmacyId.trim() || loading}
              onClick={handleProceed}
            >
              Proceed
            </button>
          </>
        )}

        {duration && (!duration.all_plans_details || duration.all_plans_details.length === 0) && (
          <div className="message" role="status">
            No plans available.
          </div>
        )}
      </form>
    </div>
  );
}
