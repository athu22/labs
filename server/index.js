const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5001;

// Trust reverse proxy (Render / Cloudflare / Nginx) for accurate client IPs in rate limiting
app.set('trust proxy', 1);

// Security headers & response compression
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(compression({ threshold: 1024 }));

// Lightweight in-process telemetry for /health and /metrics
const metrics = {
  startedAt: Date.now(),
  totalRequests: 0,
  error5xx: 0,
  activeConnections: 0,
  latenciesMs: [],
};

app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  metrics.totalRequests += 1;
  metrics.activeConnections += 1;
  res.on('finish', () => {
    metrics.activeConnections = Math.max(0, metrics.activeConnections - 1);
    if (res.statusCode >= 500) metrics.error5xx += 1;
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    metrics.latenciesMs.push(ms);
    if (metrics.latenciesMs.length > 2000) metrics.latenciesMs.shift();
  });
  next();
});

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

app.use(express.json({ limit: '2mb' }));
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Rate limiting & abuse protection (can be bypassed in isolated synthetic load benchmarks via DISABLE_RATE_LIMIT=true)
if (process.env.DISABLE_RATE_LIMIT !== 'true') {
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === '/health' || req.path === '/metrics' || req.path.includes('webhook'),
    message: { error: 'Too many requests, please slow down.' },
  });
  const writeLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many submissions from this IP, please try again shortly.' },
  });
  app.use('/api', apiLimiter);
  app.use('/api/events/verify-member', writeLimiter);
  app.use('/api/events/:id/register', writeLimiter);
}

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

// Basic, Health & Metrics Routes
app.get('/', (req, res) => {
  res.json({ message: 'Association Management System API is running' });
});

app.get('/health', (req, res) => {
  const mem = process.memoryUsage();
  res.json({
    status: 'ok',
    pid: process.pid,
    uptimeSec: Math.round(process.uptime()),
    activeConnections: metrics.activeConnections,
    memoryMB: {
      rss: Math.round(mem.rss / 1048576),
      heapUsed: Math.round(mem.heapUsed / 1048576),
    },
  });
});

app.get('/metrics', (req, res) => {
  const sorted = [...metrics.latenciesMs].sort((a, b) => a - b);
  const pct = (p) => (sorted.length ? Number(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))].toFixed(2)) : 0);
  const avg = sorted.length ? Number((sorted.reduce((a, b) => a + b, 0) / sorted.length).toFixed(2)) : 0;
  const mem = process.memoryUsage();
  res.json({
    pid: process.pid,
    uptimeSec: Math.round(process.uptime()),
    totalRequests: metrics.totalRequests,
    error5xx: metrics.error5xx,
    activeConnections: metrics.activeConnections,
    latencyMs: { avg, p95: pct(95), p99: pct(99) },
    memoryMB: {
      rss: Math.round(mem.rss / 1048576),
      heapUsed: Math.round(mem.heapUsed / 1048576),
    },
  });
});

// Start Server with tuned timeouts & graceful shutdown
const server = app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT} (pid=${process.pid})`);
});

server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
server.requestTimeout = 30000;

const gracefulShutdown = (signal) => {
  console.log(`[Server] Received ${signal}, draining connections...`);
  server.close(() => {
    console.log('[Server] Closed cleanly.');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
