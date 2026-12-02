/**
 * HoneyChain — Consumer Verify Route (sql.js)
 */
const express = require('express');
const { queryOne, queryAll } = require('../database');
const { verifyBlockchain } = require('../blockchain');

const router = express.Router();

router.get('/:qr_token', (req, res) => {
  const { qr_token } = req.params;

  const batch = queryOne(`
    SELECT b.*,
      h.hive_code, h.latitude, h.longitude, h.colony_status, h.temperature, h.humidity,
      f.farmer_code, f.location as farm_location, f.phone,
      u.name as farmer_name
    FROM honey_batches b
    JOIN hives h ON b.hive_id = h.id
    JOIN farmers f ON b.farmer_id = f.id
    JOIN users u ON f.user_id = u.id
    WHERE b.qr_token = ?
  `, [qr_token]);

  if (!batch) {
    return res.status(404).json({ error: 'INVALID_QR', message: 'This QR code is invalid or the batch does not exist.' });
  }

  const labTest = queryOne('SELECT * FROM lab_tests WHERE batch_id = ? ORDER BY id DESC LIMIT 1', [batch.id]);

  const events = queryAll(`
    SELECT sce.*, u.name as actor_name, u.role as actor_role
    FROM supply_chain_events sce
    LEFT JOIN users u ON sce.actor_id = u.id
    WHERE sce.batch_id = ?
    ORDER BY sce.timestamp ASC
  `, [batch.id]);

  const blockchainResult = verifyBlockchain();
  const batchBlocks = queryAll('SELECT * FROM blockchain_ledger WHERE batch_id = ? ORDER BY block_number ASC', [batch.id]);

  res.json({
    batch: {
      id: batch.id,
      batch_code: batch.batch_code,
      honey_type: batch.honey_type,
      flower_source: batch.flower_source,
      harvest_date: batch.harvest_date,
      quantity: batch.quantity,
      status: batch.status,
      created_at: batch.created_at,
    },
    hive: {
      hive_code: batch.hive_code,
      latitude: batch.latitude,
      longitude: batch.longitude,
      colony_status: batch.colony_status,
    },
    farmer: {
      name: batch.farmer_name,
      farmer_code: batch.farmer_code,
      location: batch.farm_location,
    },
    lab_test: labTest,
    supply_chain: events,
    blockchain: {
      ...blockchainResult,
      blocks: batchBlocks,
    },
  });
});

module.exports = router;
