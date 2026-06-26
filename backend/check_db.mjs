import 'dotenv/config';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
  console.log('ENV SEED_ADMIN_PASSWORD length:', process.env.SEED_ADMIN_PASSWORD?.length);
  console.log('ENV SEED_ADMIN_PASSWORD chars:', JSON.stringify(process.env.SEED_ADMIN_PASSWORD));
  
  try {
    const { rows } = await pool.query('SELECT * FROM admin_users');
    console.log('Admin Users:');
    for (const r of rows) {
      const matchWithoutR = await bcrypt.compare('AdminDev#99', r.password_hash);
      const matchWithR = await bcrypt.compare('AdminDev#99\r', r.password_hash);
      console.log(`- Email: ${r.email}`);
      console.log(`  Hash: ${r.password_hash}`);
      console.log(`  Match (AdminDev#99): ${matchWithoutR}`);
      console.log(`  Match (AdminDev#99\\r): ${matchWithR}`);
    }
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
  }
}

run();
