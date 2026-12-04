const { Client } = require('pg');
if (process.argv.includes('--production')) require('dotenv').config({ path: '.env.production.local', quiet: true });
require('dotenv').config({ quiet: true });
module.exports = function paymentDatabase() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DIRECT_URL or DATABASE_URL is required');
  return new Client({ connectionString, connectionTimeoutMillis: 10000, statement_timeout: 15000,
    ssl: connectionString.includes('supabase') ? { rejectUnauthorized: false } : undefined });
};
