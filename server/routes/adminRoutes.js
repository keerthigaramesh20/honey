/**
 * HoneyChain — Admin Routes (sql.js)
 */
const express = require('express');
const { queryAll, queryOne } = require('../database');
const { authenticateToken, requireRole } = require('../auth');

const router = express.Router();

// GET /api/admin/stats
router.get('/stats', authenticateToken, requireRole('admin'), (req, res) => {
  const totalFarmers = queryOne('SELECT COUNT(*) as cnt FROM farmers').cnt;
  const totalHives   = queryOne('SELECT COUNT(*) as cnt FROM hives').cnt;
  const totalBatches = queryOne('SELECT COUNT(*) as cnt FROM honey_batches').cnt;
  const labVerified  = queryOne(`SELECT COUNT(*) as cnt FROM honey_batches WHERE status IN ('LAB_VERIFIED','PROCESSING','PROCESSED','DISTRIBUTED','RETAIL_READY')`).cnt;
  const labRejected  = queryOne(`SELECT COUNT(*) as cnt FROM honey_batches WHERE status = 'LAB_REJECTED'`).cnt;
  const pendingLab   = queryOne(`SELECT COUNT(*) as cnt FROM honey_batches WHERE status = 'LAB_PENDING'`).cnt;
  const retailReady  = queryOne(`SELECT COUNT(*) as cnt FROM honey_batches WHERE status = 'RETAIL_READY'`).cnt;
  const totalBlocks  = queryOne('SELECT COUNT(*) as cnt FROM blockchain_ledger').cnt;

  const regional = queryAll(`
    SELECT f.location as region, COUNT(b.id) as batch_count, SUM(b.quantity) as total_kg
    FROM honey_batches b
    JOIN farmers f ON b.farmer_id = f.id
    GROUP BY f.location
    ORDER BY batch_count DESC
  `);

  const statusDist = queryAll(`
    SELECT status, COUNT(*) as count FROM honey_batches GROUP BY status ORDER BY count DESC
  `);

  res.json({
    totalFarmers: Number(totalFarmers),
    totalHives: Number(totalHives),
    totalBatches: Number(totalBatches),
    labVerified: Number(labVerified),
    labRejected: Number(labRejected),
    pendingLab: Number(pendingLab),
    retailReady: Number(retailReady),
    totalBlocks: Number(totalBlocks),
    regional,
    statusDist,
  });
});

// GET /api/admin/farmers
router.get('/farmers', authenticateToken, requireRole('admin'), (req, res) => {
  const farmers = queryAll(`
    SELECT f.*, u.name, u.email, u.created_at as user_created
    FROM farmers f
    JOIN users u ON f.user_id = u.id
    ORDER BY f.id DESC
  `);
  res.json(farmers);
});

// GET /api/admin/batches
router.get('/batches', authenticateToken, requireRole('admin'), (req, res) => {
  const { search, status, location } = req.query;

  let conditions = [];
  let params = [];

  if (search) {
    conditions.push(`(b.batch_code LIKE ? OR u.name LIKE ? OR h.hive_code LIKE ?)`);
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (status) {
    conditions.push(`b.status = ?`);
    params.push(status);
  }
  if (location) {
    conditions.push(`f.location LIKE ?`);
    params.push(`%${location}%`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const batches = queryAll(`
    SELECT b.*,
      h.hive_code, h.latitude, h.longitude,
      f.farmer_code, f.location as farm_location,
      u.name as farmer_name,
      lt.result as lab_result
    FROM honey_batches b
    JOIN hives h ON b.hive_id = h.id
    JOIN farmers f ON b.farmer_id = f.id
    JOIN users u ON f.user_id = u.id
    LEFT JOIN lab_tests lt ON lt.batch_id = b.id
    ${where}
    ORDER BY b.id DESC
  `, params);

  res.json(batches);
});

module.exports = router;
