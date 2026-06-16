/**
 * Tooltips do painel admin — frases curtas e naturais (pt-BR).
 */

/** @type {Record<string, string>} */
export const ADMIN_TOOLTIPS = {
  exportarTsv: 'Baixa uma cópia da aba atual em formato TSV, igual ao Excel, para backup ou edição offline.',
  salvarAlteracoes:
    'Grava no banco tudo o que você editou nesta tabela. Nada é salvo automaticamente — clique sempre após mudar.',
  novaLinha: 'Adiciona uma linha vazia no fim. Preencha e depois clique em Salvar alterações.',
  excluirLinhas: 'Marque as linhas com o checkbox à esquerda e use Excluir para remover de vez.',
  colarExcel: 'Copie células no Excel e cole aqui com Ctrl+V. As colunas devem estar na mesma ordem da tabela.',

  codigoCliente: 'Número único da loja. O mesmo código vai em Telefones, Empenho e Produtos.',
  emailCliente: 'Se preencher, o comprador pode entrar com este e-mail além do telefone.',
  telefoneCliente: 'Só dígitos (DDD + número). É o que o comprador digita na tela de acesso.',
  empenhoNumero: 'Número do contrato. Define qual lista de preços a loja enxerga.',
  produtoValor: 'Use ponto para centavos, por exemplo 12.50.',
  diasEntrega: 'Marque os dias em que esta loja costuma receber pedido. O comprador vê isso no app.',

  minhaSenhaAtual: 'Digite a senha que você usa hoje para entrar como administrador.',
  minhaSenhaNova: 'Escolha uma senha nova com pelo menos 6 caracteres. Anote em local seguro.',
  senhaLojaNova:
    'O comprador entra com e-mail ou telefone cadastrados na loja + esta senha. Deixe em branco e salve para remover.',
  copiarCredenciais:
    'Copia link, e-mail/telefone e senha (a última salva no sistema). Registra quem copiou. Não precisa redefinir a senha.',
  senhaLojaConfirmar: 'Repita a senha nova para evitar erro de digitação.',

  empenhoPicker: 'Escolha o contrato que você quer editar. Clientes e produtos abaixo são só deste empenho.',
  copiarCatalogo: 'Copia todos os produtos de um empenho para outro — útil quando os catálogos são parecidos.',
  exportPreview: 'Mostra como ficará a planilha do pedido antes de enviar ao cliente.',
  pedidoExport: 'Gera o arquivo do pedido com cliente, empenho, itens e totais.'
};
