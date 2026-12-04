const fs = require('node:fs');
const path = require('node:path');
const database = require('./payments-db.cjs');

(async () => {
  const client = database();
  try {
    await client.connect();
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('trendizip:escrow-schema-v1', 0))::text");
    await client.query(fs.readFileSync(path.join(__dirname, '../prisma/escrow-production.sql'), 'utf8'));
    await client.query('COMMIT');
    console.log('Escrow schema update applied. Existing balances and payment records were not changed.');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Escrow schema update failed:', error.code || error.name, error.message);
    process.exitCode = 1;
  } finally { await client.end(); }
})();
