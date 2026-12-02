/**
 * HoneyChain — Ledger Routes (sql.js)
 */
const express = require('express');
const { queryAll } = require('../database');
const { authenticateToken, requireRole } = require('../auth');
const { verifyBlockchain, simulateTampering } = require('../blockchain');

const router = express.Router();

// GET /api/ledger
router.get('/', authenticateToken, (req, res) => {
  const blocks = queryAll('SELECT * FROM blockchain_ledger ORDER BY block_number ASC');
  res.json(blocks);
});

// GET /api/ledger/verify
router.get('/verify', authenticateToken, (req, res) => {
  const result = verifyBlockchain();
  res.json(result);
});

// GET /api/ledger/batch/:batchId
router.get('/batch/:batchId', authenticateToken, (req, res) => {
  const blocks = queryAll('SELECT * FROM blockchain_ledger WHERE batch_id = ? ORDER BY block_number ASC', [req.params.batchId]);
  res.json(blocks);
});

// POST /api/admin/simulate-tampering
router.post('/simulate-tampering', authenticateToken, requireRole('admin'), (req, res) => {
  const { block_number } = req.body;

  if (!block_number) {
    const blocks = queryAll('SELECT * FROM blockchain_ledger ORDER BY block_number ASC');
    if (blocks.length < 2) return res.status(400).json({ error: 'Not enough blocks to tamper.' });
    const targetBlock = blocks[Math.floor(blocks.length / 2)];
    try {
      const result = simulateTampering(Number(targetBlock.block_number));
      return res.json(result);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  try {
    const result = simulateTampering(Number(block_number));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/restore-demo
router.post('/restore-demo', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const { restoreDemo } = require('../seed');
    restoreDemo();
    res.json({ message: 'Demo data restored successfully. Blockchain ledger rebuilt.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
