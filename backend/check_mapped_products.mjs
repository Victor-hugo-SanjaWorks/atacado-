import 'dotenv/config';
import pg from 'pg';
import { listProductsForEmpenho } from './src/services/reference.service.js';

async function run() {
  try {
    const products = await listProductsForEmpenho('9999');
    console.log('Mapped Products for Empenho 9999:');
    console.dir(products, { depth: null });
  } catch (err) {
    console.error('Error:', err);
  }
}

run();
