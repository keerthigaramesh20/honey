/**
 * HoneyChain — AWS IoT Core Bridge
 * ----------------------------------------------------------------
 * Subscribes to simulated hive telemetry published by your Python
 * simulator scripts and writes it straight into the SQLite database.
 * Once this is running, your existing GET /api/hives endpoint (and
 * therefore the farmer/admin dashboards) automatically reflect real
 * AWS IoT Core data — no frontend changes needed.
 *
 * Place this file at: honey/server/iotBridge.js
 * ----------------------------------------------------------------
 */
const path = require('path');
const { iot, mqtt } = require('aws-iot-device-sdk-v2');
const { queryOne, run, saveDb } = require('./database');

// ── Config — set these as environment variables before starting the server ──
const AWS_IOT_ENDPOINT = process.env.AWS_IOT_ENDPOINT; // e.g. abc123xyz-ats.iot.ap-south-1.amazonaws.com
const CERT_PATH = process.env.AWS_IOT_CERT || path.join(__dirname, '..', 'certs', 'certificate.pem.crt');
const KEY_PATH  = process.env.AWS_IOT_KEY  || path.join(__dirname, '..', 'certs', 'private.pem.key');
const CA_PATH   = process.env.AWS_IOT_CA   || path.join(__dirname, '..', 'certs', 'AmazonRootCA1.pem');

// Matches the topic pattern shown in your MQTT test client screenshot:
// honeychain/hive/HoneyChain-Hive001/sensors
const TOPIC_FILTER = 'honeychain/hive/+/sensors';

// ── Simple rule-based health check (same spirit as hiveRoutes.js) ──
function evaluateHealth(temp, hum) {
  if (temp == null || hum == null) return 'Healthy';
  if (temp < 32 || temp > 36.5) return 'Alert';
  if (hum < 40 || hum > 75) return 'Warning';
  return 'Healthy';
}

// ── Auto-register a hive the first time data arrives for it ──
async function ensureHiveExists(hiveCode) {
  let hive = queryOne('SELECT * FROM hives WHERE hive_code = ?', [hiveCode]);
  if (hive) return hive;

  const farmer = queryOne('SELECT * FROM farmers ORDER BY id LIMIT 1');
  if (!farmer) {
    console.warn(`⚠️  No farmer exists yet in the database — cannot auto-register hive ${hiveCode}`);
    return null;
  }

  const result = run(
    `INSERT INTO hives (hive_code, farmer_id, temperature, humidity, weight, frequency, colony_status, disease_status, last_inspection, created_at)
     VALUES (?, ?, 34.0, 60.0, 20.0, 220.0, 'Healthy', 'Normal', datetime('now'), datetime('now'))`,
    [hiveCode, farmer.id]
  );
  saveDb();
  console.log(`🆕 Auto-registered new hive from AWS IoT: ${hiveCode}`);
  return queryOne('SELECT * FROM hives WHERE id = ?', [result.lastInsertRowid]);
}

// ── Handle each incoming MQTT message ──
async function handleMessage(topic, payloadBytes) {
  try {
    const payload = JSON.parse(Buffer.from(payloadBytes).toString('utf8'));
    const { hiveId, temperature, humidity, hiveWeight, frequency } = payload;
    if (!hiveId) return;

    const hive = await ensureHiveExists(hiveId);
    if (!hive) return;

    const status = evaluateHealth(temperature, humidity);

    run(
      `UPDATE hives
       SET temperature = ?, humidity = ?, weight = ?, frequency = ?,
           colony_status = ?, last_inspection = datetime('now')
       WHERE id = ?`,
      [
        temperature ?? hive.temperature,
        humidity ?? hive.humidity,
        hiveWeight ?? hive.weight,
        frequency ?? hive.frequency,
        status,
        hive.id
      ]
    );
    saveDb();

    console.log(`📡 ${hiveId} → temp:${temperature}°C hum:${humidity}% weight:${hiveWeight}kg freq:${frequency}Hz [${status}]`);
  } catch (err) {
    console.error('IoT message handling error:', err.message);
  }
}

// ── Connect to AWS IoT Core and subscribe ──
async function startIotBridge() {
  if (!AWS_IOT_ENDPOINT) {
    console.warn('⚠️  AWS_IOT_ENDPOINT not set — IoT bridge disabled. Set it before starting the server to enable live sensor data.');
    return;
  }

  const configBuilder = iot.AwsIotMqttConnectionConfigBuilder.new_mtls_builder_from_path(CERT_PATH, KEY_PATH);
  configBuilder.with_certificate_authority_from_path(undefined, CA_PATH);
  configBuilder.with_clean_session(true);
  configBuilder.with_client_id(`honeychain-server-${Date.now()}`);
  configBuilder.with_endpoint(AWS_IOT_ENDPOINT);
  const config = configBuilder.build();

  const client = new mqtt.MqttClient();
  const connection = client.new_connection(config);

  connection.on('connect', () => console.log('✅ Connected to AWS IoT Core — listening for hive telemetry'));
  connection.on('error', (err) => console.error('AWS IoT connection error:', err));
  connection.on('interrupt', (err) => console.warn('AWS IoT connection interrupted:', err));
  connection.on('resume', () => console.log('AWS IoT connection resumed'));

  await connection.connect();
  await connection.subscribe(TOPIC_FILTER, mqtt.QoS.AtLeastOnce, (topic, payload) => {
    handleMessage(topic, payload);
  });

  console.log(`📶 Subscribed to ${TOPIC_FILTER}`);
}

module.exports = { startIotBridge };
