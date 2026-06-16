/**
 * Nova loja via bulkSaveClientes: senha não pode rodar antes do COMMIT.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPool } from '../../backend/src/db/pool.js';
import { bulkUpsertRefClientes, deleteRefCliente } from '../../backend/src/services/reference.service.js';

const hasDb = Boolean(process.env.DATABASE_URL || process.env.TEST_DATABASE_URL);

describe('bulkUpsertRefClientes com senha', { skip: !hasDb }, () => {
  const codigo = `t_bulk_loja_${Date.now()}`;

  it('cria loja nova com senha sem erro Loja nao encontrada', async () => {
    try {
      const items = await bulkUpsertRefClientes([
        {
          codigo,
          fantasia: 'Loja teste bulk',
          razaoSocial: 'Loja teste bulk LTDA',
          senha: 'senha123'
        }
      ]);
      assert.ok(items.some((i) => String(i.codigo) === codigo));

      const pool = getPool();
      const { rows } = await pool.query(`SELECT codigo FROM ref_clientes WHERE codigo = $1`, [codigo]);
      assert.equal(rows.length, 1);

      const { rows: clients } = await pool.query(
        `SELECT password_hash IS NOT NULL AS tem_senha FROM clients WHERE ref_codigo = $1`,
        [codigo]
      );
      assert.equal(clients[0]?.tem_senha, true);
    } finally {
      await deleteRefCliente(codigo).catch(() => {});
      const pool = getPool();
      await pool.query(`DELETE FROM clients WHERE ref_codigo = $1`, [codigo]).catch(() => {});
    }
  });
});
