import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
  try {
    const clients = await pool.query('SELECT * FROM ref_clientes LIMIT 5');
    console.log('Clientes:', clients.rows);

    const empenhos = await pool.query('SELECT * FROM ref_empenhos LIMIT 5');
    console.log('Empenhos:', empenhos.rows);

    const clientEmpenhos = await pool.query('SELECT * FROM ref_clientes_empenho LIMIT 5');
    console.log('Clientes Empenho:', clientEmpenhos.rows);

    const products = await pool.query('SELECT * FROM ref_produtos_empenho LIMIT 5');
    console.log('Produtos:', products.rows);
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
  }
}

run();
