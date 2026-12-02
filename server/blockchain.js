/**
 * HoneyChain — SHA-256 Hash-Linked Ledger
 * Private application-level, tamper-evident ledger.
 * NOT a cryptocurrency. Purpose: record integrity verification.
 */
const crypto = require('crypto');
const { queryAll, queryOne, run, saveDb } = require('./database');

const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

function computeHash(blockData) {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(blockData))
    .digest('hex');
}

function createLedgerBlock(batchId, eventType, eventData) {
  const latest = queryOne('SELECT * FROM blockchain_ledger ORDER BY block_number DESC LIMIT 1');

  const previousHash = latest ? latest.current_hash : GENESIS_HASH;
  const blockNumber = latest ? Number(latest.block_number) + 1 : 1;
  const timestamp = new Date().toISOString();

  const blockContent = {
    blockNumber,
    batchId,
    eventType,
    eventData,
    previousHash,
    timestamp,
  };

  const currentHash = computeHash(blockContent);

  run(
    `INSERT INTO blockchain_ledger (block_number, batch_id, event_type, event_data, previous_hash, current_hash, timestamp)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [blockNumber, batchId, eventType, JSON.stringify(eventData), previousHash, currentHash, timestamp]
  );

  saveDb();
  return { blockNumber, currentHash, previousHash };
}

function verifyBlockchain() {
  const blocks = queryAll('SELECT * FROM blockchain_ledger ORDER BY block_number ASC');

  if (blocks.length === 0) {
    return { valid: true, message: 'Ledger is empty — no blocks to verify.', blocks: 0 };
  }

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];

    let eventData;
    try {
      eventData = JSON.parse(block.event_data);
    } catch {
      eventData = block.event_data;
    }

    const blockContent = {
      blockNumber: Number(block.block_number),
      batchId: Number(block.batch_id),
      eventType: block.event_type,
      eventData,
      previousHash: block.previous_hash,
      timestamp: block.timestamp,
    };

    const recalculated = computeHash(blockContent);

    if (recalculated !== block.current_hash) {
      return {
        valid: false,
        message: `Blockchain integrity compromised at Block #${block.block_number}`,
        failedBlock: Number(block.block_number),
        storedHash: block.current_hash,
        calculatedHash: recalculated,
        blocks: blocks.length,
      };
    }

    if (i > 0) {
      const prevBlock = blocks[i - 1];
      if (block.previous_hash !== prevBlock.current_hash) {
        return {
          valid: false,
          message: `Chain broken between Block #${prevBlock.block_number} and Block #${block.block_number}`,
          failedBlock: Number(block.block_number),
          blocks: blocks.length,
        };
      }
    } else {
      if (block.previous_hash !== GENESIS_HASH) {
        return {
          valid: false,
          message: `Genesis hash mismatch at Block #${block.block_number}`,
          failedBlock: Number(block.block_number),
          blocks: blocks.length,
        };
      }
    }
  }

  return {
    valid: true,
    message: 'Blockchain integrity verified — all blocks are valid.',
    blocks: blocks.length,
  };
}

function simulateTampering(blockNumber) {
  const block = queryOne('SELECT * FROM blockchain_ledger WHERE block_number = ?', [blockNumber]);
  if (!block) throw new Error(`Block #${blockNumber} not found`);

  let data;
  try {
    data = JSON.parse(block.event_data);
  } catch {
    data = { raw: block.event_data };
  }

  data.__TAMPERED__ = true;
  data.quantity = 9999;
  data.note = 'DATA MANIPULATED BY UNAUTHORIZED PARTY';

  run('UPDATE blockchain_ledger SET event_data = ? WHERE block_number = ?', [
    JSON.stringify(data),
    blockNumber,
  ]);
  saveDb();

  return { tampered: true, blockNumber, message: `Block #${blockNumber} has been tampered.` };
}

module.exports = { createLedgerBlock, verifyBlockchain, simulateTampering, computeHash, GENESIS_HASH };
