const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5001;

// Middleware
app.use(
  cors({
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

// Razorpay Webhook requires raw request body for HMAC signature verification
const { handleRazorpayWebhook } = require('./controllers/eventPaymentController');
app.get(['/api/events/webhook/razorpay', '/api/razorpay/webhook'], (req, res) => {
  res.json({ ok: true, message: 'Razorpay Webhook endpoint is active (expects POST from Razorpay)' });
});
app.post(
  ['/api/events/webhook/razorpay', '/api/razorpay/webhook'],
  express.raw({ type: 'application/json' }),
  handleRazorpayWebhook
);

app.use(express.json());
app.use(morgan('dev'));
app.use(express.urlencoded({ extended: true }));

// Routes
const registrationRoutes = require('./routes/registrationRoutes');
const setupRoutes = require('./routes/setupRoutes');
const accountingRoutes = require('./routes/accountingRoutes');
const eventRoutes = require('./routes/eventRoutes');
const razorpayRoutes = require('./routes/razorpayRoutes');

app.use('/api/registrations', registrationRoutes);
app.use('/api/setup', setupRoutes);
app.use('/api/accounting', accountingRoutes);
app.use('/api/events', eventRoutes);
app.use('/api', razorpayRoutes);

// Basic Route
app.get('/', (req, res) => {
  res.json({ message: 'Association Management System API is running' });
});



app.post("/api/account/register", async (req, res) => {

  const { data } = req.body;
  console.log(data);
  if (!data) {
    return res.json({ success: false, message: "No data provided" });
  }
  const user = await Account.create(data);
  if (user) {
    return res.json({ success: true, message: "User registered successfully", user });
  } else {
    return res.json({ success: false, message: "Failed to register user" });
  }
})

// Start Server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
