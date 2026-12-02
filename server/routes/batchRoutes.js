/**
 * HoneyChain — Honey Batch Routes (sql.js version)
 */
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { queryAll, queryOne, run, saveDb } = require('../database');
const { authenticateToken, requireRole } = require('../auth');
const { createLedgerBlock } = require('../blockchain');

const router = express.Router();

function addSupplyEvent(batchId, actorId, eventType, location, description, timestamp) {
  const ts = timestamp || new Date().toISOString();
  run(
    `INSERT INTO supply_chain_events (batch_id, actor_id, event_type, location, description, timestamp)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [batchId, actorId, eventType, location || null, description || null, ts]
  );
}

function getBatchFull(batchId) {
  return queryOne(`
    SELECT b.*,
      h.hive_code, h.latitude, h.longitude, h.colony_status,
      f.farmer_code, f.location as farm_location,
      u.name as farmer_name
    FROM honey_batches b
    JOIN hives h ON b.hive_id = h.id
    JOIN farmers f ON b.farmer_id = f.id
    JOIN users u ON f.user_id = u.id
    WHERE b.id = ?
  `, [batchId]);
}

// GET /api/batches
router.get('/', authenticateToken, (req, res) => {
  const { status } = req.query;
  let where = '';
  let params = [];

  if (req.user.role === 'farmer') {
    const farmer = queryOne('SELECT * FROM farmers WHERE user_id = ?', [req.user.id]);
    if (!farmer) return res.json([]);
    where = `WHERE b.farmer_id = ?`;
    params = [farmer.id];
    if (status) { where += ` AND b.status = ?`; params.push(status); }
  } else if (req.user.role === 'lab') {
    where = `WHERE b.status IN ('LAB_PENDING')`;
    if (status) { where = `WHERE b.status = ?`; params = [status]; }
  } else if (req.user.role === 'processor') {
    where = `WHERE b.status IN ('LAB_VERIFIED','PROCESSING')`;
    if (status) { where = `WHERE b.status = ?`; params = [status]; }
  } else if (req.user.role === 'distributor') {
    where = `WHERE b.status IN ('PROCESSED')`;
    if (status) { where = `WHERE b.status = ?`; params = [status]; }
  } else if (req.user.role === 'retailer') {
    where = `WHERE b.status IN ('DISTRIBUTED')`;
    if (status) { where = `WHERE b.status = ?`; params = [status]; }
  } else {
    // admin
    if (status) { where = `WHERE b.status = ?`; params = [status]; }
  }

  const batches = queryAll(`
    SELECT b.*,
      h.hive_code, h.latitude, h.longitude,
      f.farmer_code, f.location as farm_location,
      u.name as farmer_name
    FROM honey_batches b
    JOIN hives h ON b.hive_id = h.id
    JOIN farmers f ON b.farmer_id = f.id
    JOIN users u ON f.user_id = u.id
    ${where}
    ORDER BY b.id DESC
  `, params);

  res.json(batches);
});

// POST /api/batches
router.post('/', authenticateToken, requireRole('farmer', 'admin'), (req, res) => {
  const { hive_id, honey_type, flower_source, harvest_date, quantity } = req.body;

  if (!hive_id || !honey_type || !flower_source || !harvest_date || !quantity) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  const farmer = queryOne('SELECT * FROM farmers WHERE user_id = ?', [req.user.id]);
  if (!farmer && req.user.role !== 'admin') {
    return res.status(400).json({ error: 'Farmer profile not found.' });
  }

  const hive = queryOne('SELECT * FROM hives WHERE id = ?', [hive_id]);
  if (!hive) return res.status(404).json({ error: 'Hive not found.' });

  const countRow = queryOne('SELECT COUNT(*) as cnt FROM honey_batches');
  const batchNum = String(Number(countRow.cnt) + 1).padStart(4, '0');
  const batch_code = `HC-2026-${batchNum}`;
  const qr_token = uuidv4().replace(/-/g, '');
  const farmerId = farmer ? farmer.id : hive.farmer_id;

  const result = run(
    `INSERT INTO honey_batches (batch_code, hive_id, farmer_id, honey_type, flower_source, harvest_date, quantity, status, qr_token, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'LAB_PENDING', ?, datetime('now'))`,
    [batch_code, hive_id, farmerId, honey_type, flower_source, harvest_date, quantity, qr_token]
  );
  const batchId = result.lastInsertRowid;

  addSupplyEvent(batchId, req.user.id, 'HARVESTED', hive.colony_status,
    `Honey batch ${batch_code} harvested from hive ${hive.hive_code}`);

  createLedgerBlock(batchId, 'HARVESTED', {
    batch_code, hive_code: hive.hive_code, honey_type,
    flower_source, harvest_date, quantity, farmer_id: farmerId,
  });

  saveDb();
  const batch = getBatchFull(batchId);
  res.status(201).json(batch);
});

// GET /api/batches/:id
router.get('/:id', authenticateToken, (req, res) => {
  const batch = getBatchFull(req.params.id);
  if (!batch) return res.status(404).json({ error: 'Batch not found.' });

  const labTest = queryOne('SELECT * FROM lab_tests WHERE batch_id = ? ORDER BY id DESC LIMIT 1', [batch.id]);
  const events = queryAll(`
    SELECT sce.*, u.name as actor_name, u.role as actor_role
    FROM supply_chain_events sce
    LEFT JOIN users u ON sce.actor_id = u.id
    WHERE sce.batch_id = ?
    ORDER BY sce.timestamp ASC
  `, [batch.id]);
  const ledger = queryAll('SELECT * FROM blockchain_ledger WHERE batch_id = ? ORDER BY block_number ASC', [batch.id]);

  res.json({ ...batch, lab_test: labTest, supply_chain: events, ledger });
});

// POST /api/batches/:id/approve
router.post('/:id/approve', authenticateToken, requireRole('lab'), (req, res) => {
  const { moisture, hmf, sugar_profile, adulteration_status, lab_name, notes } = req.body;
  const batch = queryOne('SELECT * FROM honey_batches WHERE id = ?', [req.params.id]);
  if (!batch) return res.status(404).json({ error: 'Batch not found.' });
  if (batch.status !== 'LAB_PENDING') return res.status(400).json({ error: 'Batch is not pending lab test.' });

  run(
    `INSERT INTO lab_tests (batch_id, moisture, hmf, sugar_profile, adulteration_status, result, lab_name, notes, tested_at)
     VALUES (?, ?, ?, ?, ?, 'PASS', ?, ?, datetime('now'))`,
    [batch.id, moisture, hmf, sugar_profile, adulteration_status, lab_name, notes]
  );
  run(`UPDATE honey_batches SET status = 'LAB_VERIFIED' WHERE id = ?`, [batch.id]);

  addSupplyEvent(batch.id, req.user.id, 'LAB_VERIFIED', lab_name || 'Laboratory',
    `Lab test PASSED. Moisture: ${moisture}%, HMF: ${hmf}`);

  createLedgerBlock(batch.id, 'LAB_VERIFIED', {
    result: 'PASS', moisture, hmf, sugar_profile,
    adulteration_status, lab_name, tested_by: req.user.name,
  });
  saveDb();

  res.json({ message: 'Batch approved by laboratory.', status: 'LAB_VERIFIED' });
});

// POST /api/batches/:id/reject
router.post('/:id/reject', authenticateToken, requireRole('lab'), (req, res) => {
  const { moisture, hmf, sugar_profile, adulteration_status, lab_name, notes } = req.body;
  const batch = queryOne('SELECT * FROM honey_batches WHERE id = ?', [req.params.id]);
  if (!batch) return res.status(404).json({ error: 'Batch not found.' });
  if (batch.status !== 'LAB_PENDING') return res.status(400).json({ error: 'Batch is not pending lab test.' });

  run(
    `INSERT INTO lab_tests (batch_id, moisture, hmf, sugar_profile, adulteration_status, result, lab_name, notes, tested_at)
     VALUES (?, ?, ?, ?, ?, 'FAIL', ?, ?, datetime('now'))`,
    [batch.id, moisture, hmf, sugar_profile, adulteration_status, lab_name, notes]
  );
  run(`UPDATE honey_batches SET status = 'LAB_REJECTED' WHERE id = ?`, [batch.id]);

  addSupplyEvent(batch.id, req.user.id, 'LAB_REJECTED', lab_name || 'Laboratory',
    `Lab test FAILED. Reason: ${notes || 'Quality standards not met'}`);

  createLedgerBlock(batch.id, 'LAB_REJECTED', {
    result: 'FAIL', moisture, hmf, sugar_profile,
    adulteration_status, lab_name, notes, tested_by: req.user.name,
  });
  saveDb();

  res.json({ message: 'Batch rejected by laboratory.', status: 'LAB_REJECTED' });
});

// POST /api/batches/:id/process
router.post('/:id/process', authenticateToken, requireRole('processor', 'admin'), (req, res) => {
  const { location } = req.body;
  const batch = queryOne('SELECT * FROM honey_batches WHERE id = ?', [req.params.id]);
  if (!batch) return res.status(404).json({ error: 'Batch not found.' });
  if (batch.status !== 'LAB_VERIFIED') return res.status(400).json({ error: 'Batch must be LAB_VERIFIED before processing.' });

  run(`UPDATE honey_batches SET status = 'PROCESSING' WHERE id = ?`, [batch.id]);
  addSupplyEvent(batch.id, req.user.id, 'PROCESSING', location || 'Processing Facility', 'Batch entered processing facility.');
  createLedgerBlock(batch.id, 'PROCESSING', { processor: req.user.name, location });
  saveDb();

  res.json({ message: 'Batch processing started.', status: 'PROCESSING' });
});

// POST /api/batches/:id/complete-processing
router.post('/:id/complete-processing', authenticateToken, requireRole('processor', 'admin'), (req, res) => {
  const { location } = req.body;
  const batch = queryOne('SELECT * FROM honey_batches WHERE id = ?', [req.params.id]);
  if (!batch) return res.status(404).json({ error: 'Batch not found.' });
  if (batch.status !== 'PROCESSING') return res.status(400).json({ error: 'Batch must be in PROCESSING state.' });

  run(`UPDATE honey_batches SET status = 'PROCESSED' WHERE id = ?`, [batch.id]);
  addSupplyEvent(batch.id, req.user.id, 'PROCESSED', location || 'Processing Facility', 'Batch processing completed.');
  createLedgerBlock(batch.id, 'PROCESSED', { processor: req.user.name, location });
  saveDb();

  res.json({ message: 'Batch processing completed.', status: 'PROCESSED' });
});

// POST /api/batches/:id/distribute
router.post('/:id/distribute', authenticateToken, requireRole('distributor', 'admin'), (req, res) => {
  const { location, description } = req.body;
  const batch = queryOne('SELECT * FROM honey_batches WHERE id = ?', [req.params.id]);
  if (!batch) return res.status(404).json({ error: 'Batch not found.' });
  if (batch.status !== 'PROCESSED') return res.status(400).json({ error: 'Batch must be PROCESSED before distribution.' });

  run(`UPDATE honey_batches SET status = 'DISTRIBUTED' WHERE id = ?`, [batch.id]);
  addSupplyEvent(batch.id, req.user.id, 'DISTRIBUTED', location, description || 'Batch dispatched for distribution.');
  createLedgerBlock(batch.id, 'DISTRIBUTED', { distributor: req.user.name, location, description });
  saveDb();

  res.json({ message: 'Batch distributed.', status: 'DISTRIBUTED' });
});

// POST /api/batches/:id/retail
router.post('/:id/retail', authenticateToken, requireRole('retailer', 'admin'), (req, res) => {
  const { location } = req.body;
  const batch = queryOne('SELECT * FROM honey_batches WHERE id = ?', [req.params.id]);
  if (!batch) return res.status(404).json({ error: 'Batch not found.' });
  if (batch.status !== 'DISTRIBUTED') return res.status(400).json({ error: 'Batch must be DISTRIBUTED before retail.' });

  run(`UPDATE honey_batches SET status = 'RETAIL_READY' WHERE id = ?`, [batch.id]);
  addSupplyEvent(batch.id, req.user.id, 'RETAIL_READY', location, 'Batch is now available at retail.');
  createLedgerBlock(batch.id, 'RETAIL_READY', { retailer: req.user.name, location });
  saveDb();

  res.json({ message: 'Batch is retail-ready.', status: 'RETAIL_READY' });
});

module.exports = router;
