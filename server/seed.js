/**
 * HoneyChain — Demo Data Seeder (sql.js version)
 */
const bcrypt = require('bcryptjs');
const { queryOne, run, exec, saveDb } = require('./database');
const { createLedgerBlock } = require('./blockchain');

const DEMO_PASSWORD = 'Demo@1234';

function seed() {
  const existing = queryOne('SELECT COUNT(*) as cnt FROM users');
  if (existing && Number(existing.cnt) > 0) {
    console.log('✅ Database already seeded.');
    return;
  }
  restoreDemo();
}

function restoreDemo() {
  console.log('🌱 Seeding HoneyChain demo data...');

  // Clear all tables
  exec(`DELETE FROM blockchain_ledger`);
  exec(`DELETE FROM supply_chain_events`);
  exec(`DELETE FROM lab_tests`);
  exec(`DELETE FROM honey_batches`);
  exec(`DELETE FROM hives`);
  exec(`DELETE FROM farmers`);
  exec(`DELETE FROM users`);

  const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);

  // ── Users ─────────────────────────────────────────────────────
  function createUser(name, email, role) {
    return run(`INSERT INTO users (name, email, password, role, created_at) VALUES (?, ?, ?, ?, datetime('now'))`,
      [name, email, hash, role]).lastInsertRowid;
  }

  const f1uid = createUser('Ramesh Kumar', 'farmer@demo.com', 'farmer');
  const f2uid = createUser('Sunita Devi', 'farmer2@demo.com', 'farmer');
  const f3uid = createUser('Mohan Singh', 'farmer3@demo.com', 'farmer');
  const f4uid = createUser('Priya Sharma', 'farmer4@demo.com', 'farmer');
  const f5uid = createUser('Arjun Patel', 'farmer5@demo.com', 'farmer');
  const labUid = createUser('Dr. Ananya Krishnan', 'lab@demo.com', 'lab');
  const procUid = createUser('NatureFresh Processing', 'processor@demo.com', 'processor');
  const distUid = createUser('AgriLogistics India', 'distributor@demo.com', 'distributor');
  const retUid = createUser('Organic Mart', 'retailer@demo.com', 'retailer');
  createUser('Admin — MSME Ministry', 'admin@demo.com', 'admin');

  // ── Farmer Profiles ───────────────────────────────────────────
  function createFarmer(uid, code, loc, phone) {
    return run(`INSERT INTO farmers (user_id, farmer_code, location, phone) VALUES (?, ?, ?, ?)`,
      [uid, code, loc, phone]).lastInsertRowid;
  }

  const f1 = createFarmer(f1uid, 'FMR-KA-001', 'Coorg, Karnataka', '9876543210');
  const f2 = createFarmer(f2uid, 'FMR-HP-002', 'Shimla, Himachal Pradesh', '9876543211');
  const f3 = createFarmer(f3uid, 'FMR-RJ-003', 'Ajmer, Rajasthan', '9876543212');
  const f4 = createFarmer(f4uid, 'FMR-UP-004', 'Varanasi, Uttar Pradesh', '9876543213');
  const f5 = createFarmer(f5uid, 'FMR-MH-005', 'Pune, Maharashtra', '9876543214');

  // ── Hives ─────────────────────────────────────────────────────
  function createHive(code, fid, lat, lng, temp, hum, colony, disease) {
    return run(
      `INSERT INTO hives (hive_code, farmer_id, latitude, longitude, temperature, humidity, colony_status, disease_status, last_inspection, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
      [code, fid, lat, lng, temp, hum, colony, disease]
    ).lastInsertRowid;
  }

  const h1  = createHive('HIVE-KA-001', f1, 12.3375, 75.8069, 32.4, 67.0, 'Healthy', 'Normal');
  const h2  = createHive('HIVE-KA-002', f1, 12.3400, 75.8100, 31.8, 65.5, 'Healthy', 'Normal');
  const h3  = createHive('HIVE-HP-001', f2, 31.1048, 77.1734, 18.2, 72.0, 'Healthy', 'Normal');
  const h4  = createHive('HIVE-HP-002', f2, 31.1100, 77.1800, 19.0, 70.0, 'Moderate', 'Under Watch');
  const h5  = createHive('HIVE-RJ-001', f3, 26.4499, 74.6399, 35.1, 55.0, 'Healthy', 'Normal');
  const h6  = createHive('HIVE-RJ-002', f3, 26.4550, 74.6450, 34.8, 56.0, 'Healthy', 'Normal');
  const h7  = createHive('HIVE-UP-001', f4, 25.3176, 82.9739, 30.5, 68.0, 'Healthy', 'Normal');
  const h8  = createHive('HIVE-MH-001', f5, 18.5204, 73.8567, 28.0, 71.0, 'Healthy', 'Normal');
  const h9  = createHive('HIVE-MH-002', f5, 18.5250, 73.8600, 29.2, 69.0, 'Healthy', 'Normal');
  const h10 = createHive('HIVE-KA-003', f1, 12.3450, 75.8150, 33.0, 66.0, 'Healthy', 'Normal');

  // ── Helpers ───────────────────────────────────────────────────
  function createBatch(code, hive, farmer, htype, flower, date, qty, status, token) {
    return run(
      `INSERT INTO honey_batches (batch_code, hive_id, farmer_id, honey_type, flower_source, harvest_date, quantity, status, qr_token, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [code, hive, farmer, htype, flower, date, qty, status, token]
    ).lastInsertRowid;
  }

  function addEvent(bid, actor, type, loc, desc, ts) {
    run(
      `INSERT INTO supply_chain_events (batch_id, actor_id, event_type, location, description, timestamp)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [bid, actor, type, loc, desc, ts || new Date().toISOString()]
    );
  }

  function addLab(bid, moist, hmf, sugar, adult, result, labName, notes, ts) {
    run(
      `INSERT INTO lab_tests (batch_id, moisture, hmf, sugar_profile, adulteration_status, result, lab_name, notes, tested_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [bid, moist, hmf, sugar, adult, result, labName, notes, ts]
    );
  }

  // ════════════════════════════════════════════════════════════
  // BATCH 1: HC-2026-0001 — Complete Journey (RETAIL_READY)
  // ════════════════════════════════════════════════════════════
  const b1 = createBatch('HC-2026-0001', h1, f1, 'Wildflower', 'Mixed Wildflower — Coorg Forest', '2026-07-15', 42.5, 'RETAIL_READY', 'demo-qr-token-0001-complete');
  addEvent(b1, f1uid, 'HARVESTED', 'Coorg, Karnataka', 'Batch HC-2026-0001 harvested from HIVE-KA-001', '2026-07-15T06:00:00.000Z');
  createLedgerBlock(b1, 'HARVESTED', { batch_code: 'HC-2026-0001', hive_code: 'HIVE-KA-001', honey_type: 'Wildflower', flower_source: 'Mixed Wildflower — Coorg Forest', harvest_date: '2026-07-15', quantity: 42.5, farmer_id: f1 });
  addLab(b1, 18.2, 22.4, 'Fructose: 38%, Glucose: 32%, Sucrose: 5%', 'Not Detected', 'PASS', 'FSSAI Lab — Bengaluru', 'All parameters within acceptable range.', '2026-07-18T10:30:00.000Z');
  addEvent(b1, labUid, 'LAB_VERIFIED', 'FSSAI Lab — Bengaluru', 'Lab test PASSED. Moisture: 18.2%, HMF: 22.4 mg/kg', '2026-07-18T10:30:00.000Z');
  createLedgerBlock(b1, 'LAB_VERIFIED', { result: 'PASS', moisture: 18.2, hmf: 22.4, sugar_profile: 'Fructose: 38%, Glucose: 32%, Sucrose: 5%', adulteration_status: 'Not Detected', lab_name: 'FSSAI Lab — Bengaluru', tested_by: 'Dr. Ananya Krishnan' });
  addEvent(b1, procUid, 'PROCESSING', 'NatureFresh Facility — Mysuru', 'Batch entered processing facility for filtration and bottling.', '2026-07-21T09:00:00.000Z');
  createLedgerBlock(b1, 'PROCESSING', { processor: 'NatureFresh Processing', location: 'NatureFresh Facility — Mysuru' });
  addEvent(b1, procUid, 'PROCESSED', 'NatureFresh Facility — Mysuru', 'Filtration complete. 42.5 kg bottled in 500g jars.', '2026-07-23T16:00:00.000Z');
  createLedgerBlock(b1, 'PROCESSED', { processor: 'NatureFresh Processing', location: 'NatureFresh Facility — Mysuru' });
  addEvent(b1, distUid, 'DISTRIBUTED', 'AgriLogistics Hub — Bengaluru', 'Batch dispatched to retail distribution network.', '2026-07-26T08:00:00.000Z');
  createLedgerBlock(b1, 'DISTRIBUTED', { distributor: 'AgriLogistics India', location: 'AgriLogistics Hub — Bengaluru', description: 'Dispatched to retail network' });
  addEvent(b1, retUid, 'RETAIL_READY', 'Organic Mart — Bengaluru Central', 'Batch available at retail. QR scan enabled.', '2026-07-29T11:00:00.000Z');
  createLedgerBlock(b1, 'RETAIL_READY', { retailer: 'Organic Mart', location: 'Organic Mart — Bengaluru Central' });

  // ════════════════════════════════════════════════════════════
  // BATCH 2: HC-2026-0002 — Lab Rejected
  // ════════════════════════════════════════════════════════════
  const b2 = createBatch('HC-2026-0002', h3, f2, 'Mountain Blossom', 'Apple Blossom — Shimla', '2026-07-10', 28.0, 'LAB_REJECTED', 'demo-qr-token-0002-rejected');
  addEvent(b2, f2uid, 'HARVESTED', 'Shimla, Himachal Pradesh', 'Batch HC-2026-0002 harvested from HIVE-HP-001', '2026-07-10T07:00:00.000Z');
  createLedgerBlock(b2, 'HARVESTED', { batch_code: 'HC-2026-0002', hive_code: 'HIVE-HP-001', honey_type: 'Mountain Blossom', flower_source: 'Apple Blossom — Shimla', harvest_date: '2026-07-10', quantity: 28.0 });
  addLab(b2, 24.8, 88.5, 'Fructose: 30%, Glucose: 28%, Sucrose: 18%', 'Sugar Syrup Detected', 'FAIL', 'FSSAI Lab — Chandigarh', 'High moisture content and sucrose detected. Possible adulteration.', '2026-07-14T14:00:00.000Z');
  addEvent(b2, labUid, 'LAB_REJECTED', 'FSSAI Lab — Chandigarh', 'Lab test FAILED. Moisture: 24.8%, HMF: 88.5. Adulteration detected.', '2026-07-14T14:00:00.000Z');
  createLedgerBlock(b2, 'LAB_REJECTED', { result: 'FAIL', moisture: 24.8, hmf: 88.5, adulteration_status: 'Sugar Syrup Detected', lab_name: 'FSSAI Lab — Chandigarh', notes: 'High moisture content and sucrose detected.' });

  // ════════════════════════════════════════════════════════════
  // BATCH 3: HC-2026-0003 — For Tampering Demo (DISTRIBUTED)
  // ════════════════════════════════════════════════════════════
  const b3 = createBatch('HC-2026-0003', h5, f3, 'Desert Flower', 'Acacia — Rajasthan', '2026-07-20', 55.0, 'DISTRIBUTED', 'demo-qr-token-0003-tamper');
  addEvent(b3, f3uid, 'HARVESTED', 'Ajmer, Rajasthan', 'Batch HC-2026-0003 harvested from HIVE-RJ-001', '2026-07-20T06:30:00.000Z');
  createLedgerBlock(b3, 'HARVESTED', { batch_code: 'HC-2026-0003', hive_code: 'HIVE-RJ-001', honey_type: 'Desert Flower', flower_source: 'Acacia — Rajasthan', harvest_date: '2026-07-20', quantity: 55.0 });
  addLab(b3, 17.9, 15.2, 'Fructose: 40%, Glucose: 34%, Sucrose: 4%', 'Not Detected', 'PASS', 'FSSAI Lab — Jaipur', 'Excellent quality. All parameters optimal.', '2026-07-23T11:00:00.000Z');
  addEvent(b3, labUid, 'LAB_VERIFIED', 'FSSAI Lab — Jaipur', 'Lab test PASSED. Premium quality acacia honey.', '2026-07-23T11:00:00.000Z');
  createLedgerBlock(b3, 'LAB_VERIFIED', { result: 'PASS', moisture: 17.9, hmf: 15.2, sugar_profile: 'Fructose: 40%, Glucose: 34%, Sucrose: 4%', adulteration_status: 'Not Detected', lab_name: 'FSSAI Lab — Jaipur' });
  addEvent(b3, procUid, 'PROCESSING', 'NatureFresh Facility — Jodhpur', 'Processing started.', '2026-07-26T09:00:00.000Z');
  createLedgerBlock(b3, 'PROCESSING', { processor: 'NatureFresh Processing', location: 'NatureFresh Facility — Jodhpur' });
  addEvent(b3, procUid, 'PROCESSED', 'NatureFresh Facility — Jodhpur', '55 kg processed and bottled.', '2026-07-28T15:00:00.000Z');
  createLedgerBlock(b3, 'PROCESSED', { processor: 'NatureFresh Processing', location: 'NatureFresh Facility — Jodhpur' });
  addEvent(b3, distUid, 'DISTRIBUTED', 'AgriLogistics — Jaipur Hub', 'Dispatched for distribution.', '2026-07-30T08:00:00.000Z');
  createLedgerBlock(b3, 'DISTRIBUTED', { distributor: 'AgriLogistics India', location: 'AgriLogistics — Jaipur Hub' });

  // ════════════════════════════════════════════════════════════
  // BATCH 4: LAB_PENDING
  // ════════════════════════════════════════════════════════════
  const b4 = createBatch('HC-2026-0004', h7, f4, 'Sidr', 'Sidr Tree — Varanasi', '2026-08-01', 30.0, 'LAB_PENDING', 'demo-qr-token-0004-pending');
  addEvent(b4, f4uid, 'HARVESTED', 'Varanasi, Uttar Pradesh', 'Batch HC-2026-0004 harvested from HIVE-UP-001', '2026-08-01T07:00:00.000Z');
  createLedgerBlock(b4, 'HARVESTED', { batch_code: 'HC-2026-0004', hive_code: 'HIVE-UP-001', honey_type: 'Sidr', quantity: 30.0 });

  // ════════════════════════════════════════════════════════════
  // BATCH 5: LAB_PENDING
  // ════════════════════════════════════════════════════════════
  const b5 = createBatch('HC-2026-0005', h8, f5, 'Tulsi', 'Tulsi/Holy Basil — Pune', '2026-08-05', 22.0, 'LAB_PENDING', 'demo-qr-token-0005-tulsi');
  addEvent(b5, f5uid, 'HARVESTED', 'Pune, Maharashtra', 'Batch HC-2026-0005 harvested from HIVE-MH-001', '2026-08-05T08:00:00.000Z');
  createLedgerBlock(b5, 'HARVESTED', { batch_code: 'HC-2026-0005', hive_code: 'HIVE-MH-001', honey_type: 'Tulsi', quantity: 22.0 });

  // ════════════════════════════════════════════════════════════
  // BATCH 6: PROCESSED
  // ════════════════════════════════════════════════════════════
  const b6 = createBatch('HC-2026-0006', h2, f1, 'Eucalyptus', 'Eucalyptus — Coorg', '2026-07-25', 38.0, 'PROCESSED', 'demo-qr-token-0006-eucalyptus');
  addEvent(b6, f1uid, 'HARVESTED', 'Coorg, Karnataka', 'Batch HC-2026-0006 harvested.', '2026-07-25T06:00:00.000Z');
  createLedgerBlock(b6, 'HARVESTED', { batch_code: 'HC-2026-0006', hive_code: 'HIVE-KA-002', honey_type: 'Eucalyptus', quantity: 38.0 });
  addLab(b6, 19.1, 25.0, 'Fructose: 37%, Glucose: 33%, Sucrose: 4%', 'Not Detected', 'PASS', 'FSSAI Lab — Bengaluru', 'Within standards.', '2026-07-28T10:00:00.000Z');
  addEvent(b6, labUid, 'LAB_VERIFIED', 'FSSAI Lab — Bengaluru', 'LAB PASSED.', '2026-07-28T10:00:00.000Z');
  createLedgerBlock(b6, 'LAB_VERIFIED', { result: 'PASS', moisture: 19.1, hmf: 25.0 });
  addEvent(b6, procUid, 'PROCESSING', 'NatureFresh Facility — Mysuru', 'Processing started.', '2026-07-31T09:00:00.000Z');
  createLedgerBlock(b6, 'PROCESSING', { processor: 'NatureFresh Processing' });
  addEvent(b6, procUid, 'PROCESSED', 'NatureFresh Facility — Mysuru', 'Processing complete.', '2026-08-02T16:00:00.000Z');
  createLedgerBlock(b6, 'PROCESSED', { processor: 'NatureFresh Processing' });

  // ════════════════════════════════════════════════════════════
  // BATCH 7: LAB_VERIFIED
  // ════════════════════════════════════════════════════════════
  const b7 = createBatch('HC-2026-0007', h6, f3, 'Mustard', 'Mustard Flower — Rajasthan', '2026-08-08', 48.0, 'LAB_VERIFIED', 'demo-qr-token-0007-mustard');
  addEvent(b7, f3uid, 'HARVESTED', 'Ajmer, Rajasthan', 'Batch HC-2026-0007 harvested.', '2026-08-08T06:00:00.000Z');
  createLedgerBlock(b7, 'HARVESTED', { batch_code: 'HC-2026-0007', hive_code: 'HIVE-RJ-002', honey_type: 'Mustard', quantity: 48.0 });
  addLab(b7, 16.8, 18.5, 'Fructose: 39%, Glucose: 35%, Sucrose: 3%', 'Not Detected', 'PASS', 'FSSAI Lab — Jaipur', 'Excellent quality mustard honey.', '2026-08-12T11:00:00.000Z');
  addEvent(b7, labUid, 'LAB_VERIFIED', 'FSSAI Lab — Jaipur', 'LAB PASSED. Premium mustard honey.', '2026-08-12T11:00:00.000Z');
  createLedgerBlock(b7, 'LAB_VERIFIED', { result: 'PASS', moisture: 16.8, hmf: 18.5 });

  // ════════════════════════════════════════════════════════════
  // BATCH 8: RETAIL_READY
  // ════════════════════════════════════════════════════════════
  const b8 = createBatch('HC-2026-0008', h9, f5, 'Jamun', 'Jamun/Java Plum — Maharashtra', '2026-07-18', 35.5, 'RETAIL_READY', 'demo-qr-token-0008-jamun');
  addEvent(b8, f5uid, 'HARVESTED', 'Pune, Maharashtra', 'Batch HC-2026-0008 harvested from HIVE-MH-002', '2026-07-18T06:00:00.000Z');
  createLedgerBlock(b8, 'HARVESTED', { batch_code: 'HC-2026-0008', hive_code: 'HIVE-MH-002', honey_type: 'Jamun', quantity: 35.5 });
  addLab(b8, 18.5, 20.1, 'Fructose: 36%, Glucose: 33%, Sucrose: 5%', 'Not Detected', 'PASS', 'FSSAI Lab — Pune', 'Good quality jamun honey.', '2026-07-22T10:00:00.000Z');
  addEvent(b8, labUid, 'LAB_VERIFIED', 'FSSAI Lab — Pune', 'LAB PASSED.', '2026-07-22T10:00:00.000Z');
  createLedgerBlock(b8, 'LAB_VERIFIED', { result: 'PASS', moisture: 18.5, hmf: 20.1 });
  addEvent(b8, procUid, 'PROCESSING', 'NatureFresh Facility — Pune', 'Processing started.', '2026-07-25T09:00:00.000Z');
  createLedgerBlock(b8, 'PROCESSING', { processor: 'NatureFresh Processing' });
  addEvent(b8, procUid, 'PROCESSED', 'NatureFresh Facility — Pune', 'Processing complete.', '2026-07-27T15:00:00.000Z');
  createLedgerBlock(b8, 'PROCESSED', { processor: 'NatureFresh Processing' });
  addEvent(b8, distUid, 'DISTRIBUTED', 'AgriLogistics — Pune Hub', 'Dispatched.', '2026-07-30T08:00:00.000Z');
  createLedgerBlock(b8, 'DISTRIBUTED', { distributor: 'AgriLogistics India' });
  addEvent(b8, retUid, 'RETAIL_READY', 'Organic Mart — Pune', 'Available at retail.', '2026-08-02T11:00:00.000Z');
  createLedgerBlock(b8, 'RETAIL_READY', { retailer: 'Organic Mart', location: 'Organic Mart — Pune' });

  saveDb();

  console.log('✅ HoneyChain demo data seeded successfully!');
  console.log('   Blockchain blocks created:', queryOne('SELECT COUNT(*) as cnt FROM blockchain_ledger').cnt);
  console.log('');
  console.log('Demo Credentials (password: Demo@1234):');
  console.log('  farmer@demo.com      → Farmer Dashboard');
  console.log('  lab@demo.com         → Laboratory Dashboard');
  console.log('  processor@demo.com   → Processor Dashboard');
  console.log('  distributor@demo.com → Distributor Dashboard');
  console.log('  retailer@demo.com    → Retailer Dashboard');
  console.log('  admin@demo.com       → Admin Dashboard');
}

module.exports = { seed, restoreDemo };
