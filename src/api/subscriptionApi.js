/**
 * API base - uses Vite proxy to localhost:4000
 */
const API_BASE = import.meta.env.VITE_API_URL || '/api';

export async function getDurations(durationId) {
  const res = await fetch(`${API_BASE}/admin/get_durations/${durationId}`);
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || data.error || 'Failed to fetch plans');
  }

  if (!data.success) {
    throw new Error(data.message || 'Failed to fetch plans');
  }

  return data;
}

export async function createPaymentIntent({ pharmacy_id, plan_id, amount, currency = 'usd', return_url, metadata }) {
  const res = await fetch(`${API_BASE}/create-payment-intent`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pharmacy_id: Number(pharmacy_id),
      plan_id: Number(plan_id),
      amount,
      currency,
      return_url,
      metadata,
    }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || data.error || 'Failed to create payment intent');
  }

  if (!data.success) {
    throw new Error(data.message || 'Failed to create payment intent');
  }

  return data;
}

export async function cancelSubscription({ pharmacy_id, subscription_id }, token) {
  const headers = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const body = {};
  if (pharmacy_id != null) body.pharmacy_id = Number(pharmacy_id);
  if (subscription_id != null) body.subscription_id = Number(subscription_id);

  const res = await fetch(`${API_BASE}/cancel-subscription`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const data = await res.json();

  if (!res.ok) {
    const msg = data.message || data.error || 'Failed to cancel subscription';
    if (res.status === 404) throw new Error('No active subscription found');
    if (res.status === 403) throw new Error('You do not have permission to cancel this subscription');
    throw new Error(msg);
  }

  if (!data.success) {
    throw new Error(data.message || 'Failed to cancel subscription');
  }

  return data;
}

export async function confirmPayment(paymentIntentId) {
  const res = await fetch(`${API_BASE}/confirm-payment`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ payment_intent_id: paymentIntentId }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || data.error || 'Failed to confirm payment');
  }

  if (!data.success) {
    throw new Error(data.message || 'Failed to confirm payment');
  }

  return data;
}
