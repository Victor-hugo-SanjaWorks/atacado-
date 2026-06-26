import 'dotenv/config';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Limpar dados anteriores de teste
    await client.query('DELETE FROM ref_cliente_telefones WHERE cliente_codigo = $1', ['1157']);
    await client.query('DELETE FROM ref_clientes_empenho WHERE cliente_codigo = $1', ['1157']);
    await client.query('DELETE FROM ref_dias_entrega WHERE cliente_codigo = $1', ['1157']);
    await client.query('DELETE FROM ref_produtos_empenho WHERE id_empenho = $1', ['9999']);
    await client.query('DELETE FROM ref_empenhos WHERE id_empenho = $1', ['9999']);
    await client.query('DELETE FROM ref_clientes WHERE codigo = $1', ['1157']);
    await client.query('DELETE FROM store_users WHERE email = $1', ['loja_1157@atacado.local']);
    await client.query('DELETE FROM clients WHERE ref_codigo = $1', ['1157']);

    // 2. Criar Cliente de Referência
    console.log('Criando cliente de referência (codigo: 1157)...');
    await client.query(`
      INSERT INTO ref_clientes (codigo, data_atualizacao, razao_social, fantasia, identificacao, pedido_minimo)
      VALUES ($1, NOW(), $2, $3, $4, $5)
    `, ['1157', 'Cliente Jeronimo Teste LTDA', 'Atacado Jeronimo Teste', '1157', 'R$ 100,00']);

    // 3. Criar Telefone de Referência para Login (11999999999)
    console.log('Vinculando telefone de teste (11999999999) ao cliente de referência...');
    await client.query(`
      INSERT INTO ref_cliente_telefones (cliente_codigo, telefone_digits, tipo, coluna_origem)
      VALUES ($1, $2, $3, $4)
    `, ['1157', '11999999999', 'contato', 'Planilha Teste']);

    // 4. Criar Empenho
    console.log('Criando contrato/empenho de teste (9999)...');
    await client.query(`
      INSERT INTO ref_empenhos (id_empenho, nome, ativo)
      VALUES ($1, $2, $3)
    `, ['9999', 'Empenho de Teste Jeronimo', true]);

    // 5. Vincular Cliente ao Empenho
    await client.query(`
      INSERT INTO ref_clientes_empenho (id_empenho, cliente_codigo, razao_nome)
      VALUES ($1, $2, $3)
    `, ['9999', '1157', 'Cliente Jeronimo Teste LTDA']);

    // 6. Configurar dias de entrega (segunda, quarta e sexta)
    console.log('Configurando dias de entrega...');
    await client.query(`
      INSERT INTO ref_dias_entrega (cliente_codigo, segunda, terca, quarta, quinta, sexta, sabado, observacao)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, ['1157', true, false, true, false, true, false, 'Entrega pela manhã']);

    // 7. Criar Produtos no Empenho
    console.log('Cadastrando produtos de teste no catálogo...');
    const produtos = [
      { cod: '95', desc: 'Cebola Roxa Higienizada-o', nome: 'Cebola Roxa', valor: 8.52, un: 'KG' },
      { cod: '190', desc: 'Pimentão Verde Higienizada-o', nome: 'Pimentão Verde', valor: 10.06, un: 'KG' },
      { cod: '224', desc: 'Tomate Longa Vida Salada Higienizada-o', nome: 'Tomate Longa Vida Salada', valor: 8.41, un: 'KG' },
      { cod: '1054', desc: 'Alface Americana Higienizado(a) picado', nome: 'Alface Americana', valor: 16.16, un: 'KG' },
      { cod: '725', desc: 'Pepino Salada Higienizado c/casca', nome: 'Pepino Salada', valor: 6.66, un: 'KG' },
      { cod: '311', desc: 'BANANA CATARINA', nome: 'BANANA CATARINA', valor: 6.90, un: 'KG' },
      { cod: '462', desc: 'Ovos Brancos Tipo Extra', nome: 'Ovos', valor: 11.75, un: 'DZ' }
    ];

    for (const p of produtos) {
      const vKg = p.un === 'KG' ? p.valor : null;
      const vPack = p.un !== 'KG' ? p.valor : null;
      const unPac = p.un !== 'KG' ? p.un : 'CX';

      await client.query(`
        INSERT INTO ref_produtos_empenho (
          id_empenho, codigo_produto, descricao, nome_produto, valor, un_medida, valor_kg, valor_pacote, unidade_pacote
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `, ['9999', p.cod, p.desc, p.nome, p.valor, p.un, vKg, vPack, unPac]);
    }

    // 8. Inserir Cliente Relacional e Senha da Loja (para login CNPJ/Gerente)
    console.log('Criando cliente relacional...');
    const hashSenhaLoja = await bcrypt.hash('123456', 10);
    const clientInsertRes = await client.query(`
      INSERT INTO clients (cnpj_digits, razao_social, empenho_id, empenho_label, ref_codigo, password_hash, active)
      VALUES ($1, $2, $3, $4, $5, $6, true)
      RETURNING id
    `, ['11570000000157', 'Cliente Jeronimo Teste LTDA', '9999', 'Empenho 9999', '1157', hashSenhaLoja]);

    const relClientId = clientInsertRes.rows[0].id;

    // 9. Inserir Usuário Atendente/Gerente na Loja (para login Telefone/E-mail + Senha)
    console.log('Criando atendente de teste na loja com senha...');
    await client.query(`
      INSERT INTO store_users (client_id, role, name, email, phone_digits, password_hash, active)
      VALUES ($1, $2, $3, $4, $5, $6, true)
    `, [relClientId, 'store_attendant', 'Comprador Atendente Teste', 'loja_1157@atacado.local', '11999999999', hashSenhaLoja]);

    await client.query('COMMIT');
    console.log('Tudo pronto! Banco de dados e credenciais de login criados com sucesso.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Erro ao popular banco:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
