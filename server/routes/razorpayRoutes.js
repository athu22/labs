const express = require('express');
const router = express.Router();
const {
  getRazorpayClient,
  isRazorpayConfigured,
  verifyRazorpaySignature,
} = require('../config/razorpay');

// POST /api/create-order
router.post('/create-order', async (req, res) => {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(401).json({ error: 'Razorpay credentials are not configured.' });
    }

    const { amount, currency = 'INR', receipt } = req.body;
    const amountPaise = Math.round(Number(amount));

    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      return res.status(400).json({ error: 'Amount must be at least 100 paise (₹1).' });
    }

    const razorpay = getRazorpayClient();
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency,
      receipt: receipt || `rcpt_${Date.now()}`,
    });

    return res.status(201).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error('[POST /api/create-order]', err);
    if (err?.statusCode === 401) {
      return res.status(401).json({ error: 'Razorpay authentication failed.' });
    }
    return res.status(500).json({ error: err?.error?.description || err.message || 'Failed to create Razorpay order.' });
  }
});

// POST /api/verify-payment
router.post('/verify-payment', (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: 'Missing required payment verification fields.' });
  }

  const isValid = verifyRazorpaySignature(
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature
  );

  if (!isValid) {
    return res.status(400).json({ verified: false, error: 'Invalid payment signature.' });
  }

  return res.json({ verified: true, message: 'Payment signature verified successfully.' });
});

module.exports = router;
