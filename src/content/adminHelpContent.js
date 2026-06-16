/**
 * Textos de ajuda do painel admin — uma fonte para botões "Como usar".
 */

/** @typedef {{ title: string, summary: string, steps: string[], tips?: string[], relates?: string }} HelpBlock */

/** @type {Record<string, HelpBlock>} */
export const ADMIN_REF_TAB_HELP = {
  clientes: {
    title: 'Clientes',
    summary:
      'Cadastro base de cada loja/unidade. O código é a chave usada em todas as outras abas. O e-mail é opcional e permite login sem telefone.',
    steps: [
      'Use + Linha para criar ou cole várias linhas do Excel (Ctrl+V na tabela).',
      'Preencha código, fantasia e razão social. E-mail só se o cliente já tiver um.',
      'Clique em Salvar alterações — nada é gravado até você salvar.',
      'Para apagar: marque as linhas (checkbox) e use Excluir.'
    ],
    tips: [
      'O código deve ser único (ex: 488, 502).',
      'E-mails duplicados não são aceitos no sistema.',
      'Exportar TSV gera um arquivo igual ao Excel para backup.'
    ],
    relates: 'Depois cadastre telefones e vincule o empenho nas outras abas.'
  },
  telefones: {
    title: 'Telefones',
    summary:
      'Números que o comprador usa para entrar no app. Um telefone pode estar em mais de um cliente — aí o sistema pede para escolher a loja.',
    steps: [
      'Filtre por código do cliente se quiser ver só uma loja.',
      'Cole do Excel: código cliente | telefone | tipo | origem.',
      'Telefone só com dígitos (DDD + número). Ex: 51999999999.',
      'Salvar alterações grava tudo de uma vez.'
    ],
    tips: [
      'Linhas sem ID na coluna ID = telefone novo.',
      'Tipo comum: contato, whatsapp, fixo.',
      'Sem telefone cadastrado, o comprador não consegue entrar.'
    ],
    relates: 'O código cliente deve existir na aba Clientes.'
  },
  empenho: {
    title: 'Cliente ↔ Empenho',
    summary:
      'Liga cada loja ao número do empenho. É isso que define qual lista de preços o comprador vê ao logar.',
    steps: [
      'Cada linha = um par: número do empenho + código do cliente.',
      'Cole três colunas: empenho | código cliente | razão/nome.',
      'Um cliente pode ter um empenho principal (primeiro cadastrado).',
      'Salve após editar ou colar.'
    ],
    tips: [
      'Sem vínculo aqui, o login até funciona mas o catálogo pode ficar vazio.',
      'O número do empenho é o mesmo usado na aba Produtos / preços.'
    ],
    relates: 'Cadastre os produtos na aba Produtos com o mesmo número de empenho.'
  },
  produtos: {
    title: 'Produtos e preços',
    summary:
      'Catálogo e valores por empenho. O comprador só vê produtos do empenho ligado à loja dele.',
    steps: [
      'Filtre por empenho para editar um contrato por vez.',
      'Cole: empenho | código produto | nome | valor | unidade (KG, UN…).',
      'Use Copiar catálogo para duplicar todos os itens de um empenho para outro.',
      'Salvar alterações após qualquer mudança.'
    ],
    tips: [
      'Valor use ponto para centavos: 12.50',
      'Para muitos itens iguais, copie entre empenhos em vez de colar de novo.',
      'Excluir remove só as linhas marcadas.'
    ],
    relates: 'Empenho e cliente precisam estar ligados na aba Cliente ↔ Empenho.'
  },
  dias: {
    title: 'Dias de entrega',
    summary:
      'Quais dias da semana cada loja recebe pedido. Aparece para o comprador no fluxo de compra.',
    steps: [
      'Cadastre a loja na aba Lojas (código, fantasia, CNPJ…).',
      'Abra Dias de entrega: a loja já aparece com código, razão social e fantasia (quando houver).',
      'Marque os checkboxes dos dias (Seg a Sáb) e salve.',
      'Observações são texto livre para o comprador.'
    ],
    tips: [
      'Não é preciso digitar código nem fantasia de novo — vêm do cadastro de lojas.',
      'Loja nova na aba Lojas passa a aparecer aqui automaticamente após recarregar.'
    ],
    relates: 'Cadastro principal na aba Lojas; aqui só configura os dias.'
  },
  pedidos: {
    title: 'Pedidos',
    summary: 'Compras e trocas enviadas pelos compradores, com itens, CNPJ da loja e empenho usado.',
    steps: [
      'Lista os pedidos mais recentes primeiro.',
      'Use filtros por data, loja, CNPJ e faixa de valor para localizar rapidamente.',
      'Toque em um pedido para expandir itens e observações.',
      'Baixe PDF como comprovante (e CSV/XLSX quando necessário).',
      'No painel de gráficos, acompanhe também quais lojas estão sem pedido no período.'
    ],
    relates: 'Cadastros nas abas anteriores definem o que cada loja pode pedir.'
  }
};

/** @type {HelpBlock} */
export const ADMIN_EMPENHO_WORKSPACE_HELP = {
  title: 'Por empenho',
  summary:
    'Edite no mesmo lugar quais lojas usam o contrato e quais produtos/preços elas enxergam. Ideal para manter um empenho consistente.',
  steps: [
    'Selecione o número do empenho no topo.',
    'À esquerda: vínculos loja ↔ empenho (código da loja já cadastrado em Clientes).',
    'À direita: produtos e valores deste empenho.',
    'Salve cada bloco após alterar ou colar do Excel.'
  ],
  tips: [
    'Para muitos empenhos, use as abas Empenho e Produtos com filtro.',
    'Excluir remove só as linhas marcadas com checkbox.'
  ],
  relates: 'Telefones e dias de entrega continuam nas abas específicas.'
};

/** Fluxo do painel (4 seções) */
export const ADMIN_REF_WORKFLOW = [
  { n: 1, label: 'Lojas', tab: 'lojas' },
  { n: 2, label: 'Empenhos', tab: 'empenhos' },
  { n: 3, label: 'Pedidos', tab: 'pedidos' },
  { n: 4, label: 'Acesso', tab: 'acesso' }
];

/** @type {HelpBlock} */
export const ADMIN_EMPENHO_HELP = {
  title: 'Empenhos',
  summary:
    'Cada empenho é um contrato (código numérico). No bloco verde você escolhe qual empenho editar — lojas e produtos abaixo são só daquele código.',
  steps: [
    'No bloco verde, escolha o empenho (ex: 2410).',
    'Vincule lojas com “Vincular loja” — compradores dessas lojas veem o catálogo deste empenho.',
    'Adicione produtos com “Adicionar produto” (código do produto ≠ código da loja).',
    'Copie catálogo entre empenhos pelos selects “Origem” e “Destino”.'
  ],
  relates: 'Cadastre lojas e senhas em Lojas antes de vincular aqui.'
};

/** @type {HelpBlock} */
export const ADMIN_LOJAS_HELP = {
  title: 'Lojas',
  summary:
    'Dados da loja na planilha. Coluna Funcionários sempre visível: 0 · Abrir e criar ou N · Ver lista — toque para abrir o painel.',
  steps: [
    'Preencha código, fantasia e razão social; salve com o botão verde.',
    'CNPJ é único por loja e obrigatório para o gerente entrar. Atendentes usam e-mail ou telefone pessoal.',
    'Coluna Funcionários: toque em qualquer loja — mesmo com 0 — para ver a lista e criar atendentes no formulário do painel.',
    'E-mail e telefone de login são únicos em todo o sistema (não repetem entre lojas).',
    'Coluna Acesso = senha do gerente (Pode entrar / Sem senha). No painel: copie credenciais do gerente e de cada atendente.',
    'Nova loja: botão Nova loja. Vincule o empenho em Empenhos.'
  ],
  relates:
    'Copiar credenciais monta o texto com o que estiver cadastrado (CNPJ, e-mail, telefone) e a senha guardada. Avisos aparecem para cadastros que ainda faltam.'
};

/** @type {HelpBlock} */
export const ADMIN_SENHAS_HELP = {
  title: 'Senhas',
  summary: 'Altere apenas a senha do seu usuário administrador. Senhas das lojas ficam no CRUD em Lojas.',
  steps: [
    'Informe a senha atual.',
    'Digite a senha nova (mínimo 6 caracteres) e confirme.',
    'Salve.'
  ],
  tips: ['Cadastre senhas das lojas em Lojas → coluna Nova senha.'],
  relates: 'Cadastre a loja antes na aba Clientes.'
};
