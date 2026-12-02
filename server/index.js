/**
 * HoneyChain — Express Server
 * SIH 2026 Prototype
 */
const express = require('express');
const path = require('path');
const cors = require('cors');
const { initDb, queryOne } = require('./database');
const { seed } = require('./seed');
const { startIotBridge } = require('./iotBridge');

// ── Import Routes ──────────────────────────────────────────────
const authRoutes = require('./routes/authRoutes');
const hiveRoutes = require('./routes/hiveRoutes');
const batchRoutes = require('./routes/batchRoutes');
const ledgerRoutes = require('./routes/ledgerRoutes');
const adminRoutes = require('./routes/adminRoutes');
const verifyRoutes = require('./routes/verifyRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ─────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '..', 'public')));

// ── API Routes ─────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/hives', hiveRoutes);
app.use('/api/batches', batchRoutes);
app.use('/api/ledger', ledgerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin', ledgerRoutes);  // simulate-tampering and restore-demo
app.use('/api/verify', verifyRoutes);

// Farmer profile endpoints
const { authenticateToken, requireRole } = require('./auth');

app.get('/api/farmers/me', authenticateToken, (req, res) => {
  const farmer = queryOne('SELECT * FROM farmers WHERE user_id = ?', [req.user.id]);
  if (!farmer) return res.status(404).json({ error: 'Farmer profile not found.' });
  res.json(farmer);
});

app.get('/api/farmers', authenticateToken, requireRole('admin'), (req, res) => {
  const { queryAll } = require('./database');
  const farmers = queryAll(`
    SELECT f.*, u.name, u.email FROM farmers f JOIN users u ON f.user_id = u.id
  `);
  res.json(farmers);
});

// QR code image generation endpoint
app.get('/api/qr/:qr_token', authenticateToken, async (req, res) => {
  try {
    const QRCode = require('qrcode');
    const url = `${req.protocol}://${req.get('host')}/verify/${req.params.qr_token}`;
    const qrDataUrl = await QRCode.toDataURL(url, { width: 200, margin: 2 });
    res.json({ qr: qrDataUrl, url });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate QR code.' });
  }
});

// ── Frontend page routes ────────────────────────────────────────
app.get('/verify/:token', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'verify.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'login.html'));
});

app.get('/dashboard/farmer', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'dashboard', 'farmer.html'));
});
app.get('/dashboard/lab', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'dashboard', 'lab.html'));
});
app.get('/dashboard/processor', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'dashboard', 'processor.html'));
});
app.get('/dashboard/distributor', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'dashboard', 'distributor.html'));
});
app.get('/dashboard/retailer', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'dashboard', 'retailer.html'));
});
app.get('/dashboard/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'dashboard', 'admin.html'));
});

// 404 handler
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found.' });
  }
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// ── Error handler ──────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

// ── Async Startup ──────────────────────────────────────────────
async function startServer() {
  try {
    console.log('🔧 Initializing database...');
    await initDb();           // wait for sql.js WASM to load + schema created
    console.log('✅ Database ready.');

    seed();                   // seed demo data (sync, db is now ready)

    await startIotBridge();   // connect to AWS IoT Core (if configured)

    app.listen(PORT, () => {
      console.log('');
      console.log('╔══════════════════════════════════════════════════════╗');
      console.log('║        🍯 HONEYCHAIN — SIH 2026 Prototype            ║');
      console.log('║        From Hive to Shelf — Verified.                ║');
      console.log('╠══════════════════════════════════════════════════════╣');
      console.log(`║  Server: http://localhost:${PORT}                       ║`);
      console.log('║                                                      ║');
      console.log('║  Demo Credentials (password: Demo@1234):             ║');
      console.log('║    farmer@demo.com      → Farmer Dashboard           ║');
      console.log('║    lab@demo.com         → Laboratory Dashboard       ║');
      console.log('║    processor@demo.com   → Processor Dashboard        ║');
      console.log('║    distributor@demo.com → Distributor Dashboard      ║');
      console.log('║    retailer@demo.com    → Retailer Dashboard         ║');
      console.log('║    admin@demo.com       → Admin Dashboard            ║');
      console.log('╚══════════════════════════════════════════════════════╝');
      console.log('');
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
