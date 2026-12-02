/**
 * HoneyChain — Hive Routes (sql.js version)
 */
const express = require('express');
const { queryAll, queryOne, run, saveDb } = require('../database');
const { authenticateToken, requireRole } = require('../auth');

const router = express.Router();

// GET /api/hives
router.get('/', authenticateToken, (req, res) => {
  let hives;

  if (req.user.role === 'admin' || req.user.role === 'lab' || req.user.role === 'processor' ||
      req.user.role === 'distributor' || req.user.role === 'retailer') {
    hives = queryAll(`
      SELECT h.*, f.farmer_code, f.location as farmer_location, u.name as farmer_name
      FROM hives h
      JOIN farmers f ON h.farmer_id = f.id
      JOIN users u ON f.user_id = u.id
      ORDER BY h.id DESC
    `);
  } else if (req.user.role === 'farmer') {
    const farmer = queryOne('SELECT * FROM farmers WHERE user_id = ?', [req.user.id]);
    if (!farmer) return res.json([]);
    hives = queryAll('SELECT * FROM hives WHERE farmer_id = ? ORDER BY id DESC', [farmer.id]);
  } else {
    hives = [];
  }

  res.json(hives);
});

// POST /api/hives
router.post('/', authenticateToken, requireRole('farmer', 'admin'), (req, res) => {
  const { hive_code, location, latitude, longitude, temperature, humidity, colony_status, disease_status } = req.body;

  if (!hive_code || !location) {
    return res.status(400).json({ error: 'Hive code and location are required.' });
  }

  let farmer;
  if (req.user.role === 'farmer') {
    farmer = queryOne('SELECT * FROM farmers WHERE user_id = ?', [req.user.id]);
    if (!farmer) return res.status(400).json({ error: 'Farmer profile not found.' });
  } else {
    farmer = queryOne('SELECT * FROM farmers WHERE id = ?', [req.body.farmer_id]);
    if (!farmer) return res.status(400).json({ error: 'Farmer not found.' });
  }

  const existing = queryOne('SELECT id FROM hives WHERE hive_code = ?', [hive_code]);
  if (existing) return res.status(409).json({ error: 'Hive code already exists.' });

  const result = run(
    `INSERT INTO hives (hive_code, farmer_id, latitude, longitude, temperature, humidity, colony_status, disease_status, last_inspection, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
    [hive_code, farmer.id, latitude || null, longitude || null,
     temperature || 32.0, humidity || 65.0, colony_status || 'Healthy', disease_status || 'Normal']
  );
  saveDb();

  const hive = queryOne('SELECT * FROM hives WHERE id = ?', [result.lastInsertRowid]);
  res.status(201).json(hive);
});

// GET /api/hives/:id
router.get('/:id', authenticateToken, (req, res) => {
  const hive = queryOne(`
    SELECT h.*, f.farmer_code, f.location as farmer_location, u.name as farmer_name
    FROM hives h
    JOIN farmers f ON h.farmer_id = f.id
    JOIN users u ON f.user_id = u.id
    WHERE h.id = ?
  `, [req.params.id]);

  if (!hive) return res.status(404).json({ error: 'Hive not found.' });
  res.json(hive);
});

// PUT /api/hives/:id/iot-update
router.put('/:id/iot-update', authenticateToken, requireRole('farmer', 'admin'), (req, res) => {
  const { temperature, humidity, colony_status, disease_status } = req.body;
  const hive = queryOne('SELECT * FROM hives WHERE id = ?', [req.params.id]);
  if (!hive) return res.status(404).json({ error: 'Hive not found.' });

  const newTemp = temperature !== undefined ? temperature : +(Number(hive.temperature) + (Math.random() * 2 - 1)).toFixed(1);
  const newHumidity = humidity !== undefined ? humidity : +(Number(hive.humidity) + (Math.random() * 4 - 2)).toFixed(1);

  run(
    `UPDATE hives SET temperature = ?, humidity = ?, colony_status = ?, disease_status = ?, last_inspection = datetime('now') WHERE id = ?`,
    [newTemp, newHumidity, colony_status || hive.colony_status, disease_status || hive.disease_status, hive.id]
  );
  saveDb();

  const updated = queryOne('SELECT * FROM hives WHERE id = ?', [hive.id]);
  res.json({ ...updated, simulated: true });
});

module.exports = router;
