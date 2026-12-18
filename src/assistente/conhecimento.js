// Base de conhecimento do Assistente VX (sem IA paga: respostas fixas sobre o sistema).
// Cada item tem exemplos de perguntas e a resposta. Para ensinar algo novo, acrescente um item
// aqui ou use o botão "Ensinar" no próprio chat (fica salvo no banco, coleção assistenteFAQ).
export const CONHECIMENTO = [
  {
    id: 'importar-erp',
    perguntas: ['como importar as vendas', 'como lançar as saídas do mês', 'como importar o relatório do erp', 'como atualizar as vendas', 'como tirar o relatório no junsoft'],
    resposta: 'No Junsoft: Estoque › Consultas › Movimentos de Estoque. Filtre o mês, os produtos importados e as operações 2, 5, 8, 10, 11, 14 e 15. Clique em Consultar (F3), depois em Imprimir (F4) › Exportar › **Excel XLS**. No sistema, abra **Importar Relatórios**, escolha o arquivo, confira a prévia e clique em **Gravar saídas**. Use o XLS: o CSV não traz as quantidades.'
  },
  {
    id: 'operacoes',
    perguntas: ['quais operações usar', 'quais operações de saída', 'operação 8', 'por que contar saída por produção', 'quais códigos de operação'],
    resposta: 'Contam como saída: **2** venda de mercadorias, **8** saída por produção, **5** transferência, **10** acerto de estoque, **11** perda de produção, **14** bonificação/doação/brinde e **15** ajuste por perda de produção. As principais são a 2 e a 8. Olhar só a venda (2) deixa o estoque furado, porque a produção também consome os importados.'
  },
  {
    id: 'importar-proforma',
    perguntas: ['como lançar um pedido novo', 'como importar a proforma', 'como cadastrar um lote', 'como importar o pdf do fornecedor', 'novo pedido da china'],
    resposta: 'Abra **Importar Relatórios** › Proforma do fornecedor (PDF). O sistema lê os itens, as quantidades e os preços em dólar, reconhece cada produto e mostra uma prévia. Confira o nº do lote, a data e a cotação e clique em **Criar lote**. O lote entra **desligado (fantasma)**, como pedido a caminho. Quando chegar, ligue o lote em Lançar Compras e preencha a data de chegada e a NF.'
  },
  {
    id: 'fantasma',
    perguntas: ['o que é fantasma', 'para que serve o fantasma', 'lote desligado', 'como ligar um lote', 'ícone de fantasma'],
    resposta: 'O fantasma é um **liga/desliga**. Um lote ou mês desligado continua no sistema, mas sai dos totais e dos gráficos. Serve para olhar os números sem contar um pedido que ainda está a caminho (ou para contá-lo). Para ligar ou desligar, passe o mouse no cabeçalho do lote (Lançar Compras) ou do mês (Lançar Vendas) e clique no fantasminha. Nada é apagado.'
  },
  {
    id: 'backup',
    perguntas: ['como fazer backup', 'onde fica o backup', 'como salvar os dados', 'backup em excel', 'como restaurar'],
    resposta: 'Clique em **Fazer backup** na barra lateral e escolha: **Excel** (para consultar e imprimir), **Código do banco (.json)** (para restaurar em caso de perda) ou **Os dois** (recomendado). O botão fica amarelo quando passa de 7 dias sem backup. Guarde os arquivos em mais de um lugar: quem tem um, não tem nenhum.'
  },
  {
    id: 'tendencias',
    perguntas: ['o que é tendência mágica', 'o que é tendência por média', 'como funciona a previsão', 'como o gráfico prevê'],
    resposta: '**Tendência por média**: uma reta pela média de todo o histórico, que mostra se as vendas sobem ou descem. **Tendência mágica**: a mesma reta ajustada pela sazonalidade de cada mês (meses que historicamente vendem mais ou menos). Os botões +3/+6/+12 meses projetam o futuro. Depois de 3 meses a área fica vermelha: é previsão de longo prazo, menos confiável.'
  },
  {
    id: 'quando-pedir',
    perguntas: ['como funciona o quando pedir', 'como é calculado o pedir até', 'o que é cobertura', 'como calcula a data limite'],
    resposta: 'Para cada item: **média de saídas por mês** (últimos 6 meses) → **cobertura** = (saldo + peças a caminho) ÷ média. A data em que o estoque acaba, menos o **prazo China → chegada** (mediana dos seus lotes), é o **pedir até**. Vermelho = atrasado, laranja = pedir este mês, amarelo = nos próximos 60 dias.'
  },
  {
    id: 'prazo',
    perguntas: ['como é calculado o prazo', 'por que o lote foi ignorado', 'prazo da china'],
    resposta: 'O prazo é a **mediana** dos dias entre a data do pedido e a data de chegada de cada lote. Lotes com menos de 30 dias ficam de fora, porque provavelmente têm a data errada (não é viagem da China). Passe o mouse no cartão "Prazo China → chegada" para ver lote por lote.'
  },
  {
    id: 'abc',
    perguntas: ['o que é curva abc', 'o que significa classe a', 'abc'],
    resposta: 'A **curva ABC** ordena os itens pelas saídas dos últimos 12 meses. **A** = os itens que, somados, fazem 80% das saídas (os mais importantes). **B** = os próximos 15%. **C** = o restante, incluindo os parados. Ela aparece na aba Estoque Total.'
  },
  {
    id: 'montar-pedido',
    perguntas: ['como montar um pedido', 'como usar a sugestão de compra', 'gerar pedido ia', 'como simular um pedido em dólar'],
    resposta: 'Em **Lançar Compras › Montar Pedido**: monte do zero, use **Gerar Pedido IA** (sugestão pelo histórico, pela sazonalidade e pelo prazo real) ou abra uma lista salva. Embaixo aparece o **total em US$** e em R$, no dólar de hoje, numa cotação que você digitar e no dólar do último lote, além do campo de **reajuste do fornecedor (%)**. Depois é só Salvar, Gerar PDF ou Lançar.'
  },
  {
    id: 'correspondencia',
    perguntas: ['como o sistema reconhece os produtos', 'tabela de correspondência', 'nome no fornecedor', 'produto não reconhecido na proforma'],
    resposta: 'Cada produto pode ter um **nome no fornecedor** (ex.: WMRV30-10-63B14), editado em Cadastrar Itens. Se estiver vazio, o sistema tira o modelo da própria descrição. Motores e flanges são reconhecidos pela potência/polos/carcaça e pelo tamanho. Se um item não for reconhecido na Proforma, escolha o produto na prévia: o sistema **lembra** esse nome para as próximas vezes.'
  },
  {
    id: 'dolar',
    perguntas: ['de onde vem a cotação', 'cotação do lote', 'qual dólar usar'],
    resposta: 'O dólar da barra lateral é o **comercial ao vivo** (AwesomeAPI), atualizado a cada 5 minutos ou com um clique. Cada lote tem a sua **Cotação US$** (linha em Lançar Compras), preenchida ao importar a Proforma e que pode ser editada. O simulador do Montar Pedido compara as duas.'
  },
  {
    id: 'saldo-negativo',
    perguntas: ['por que o saldo está negativo', 'saldo negativo', 'estoque negativo'],
    resposta: 'Saldo negativo quer dizer que saiu mais do que foi comprado nos lotes **ligados**. Causas comuns: um lote que ainda está desligado (fantasma), um lote que nunca foi lançado ou uma quantidade digitada errada. Confira em Lançar Compras.'
  },
  {
    id: 'sobre',
    perguntas: ['o que você sabe fazer', 'ajuda', 'o que posso perguntar', 'quem é você'],
    resposta: 'Sou o **Assistente VX**. Respondo só sobre o sistema e os seus dados, sem internet e sem custo. Exemplos:\n• "o 4104 está vindo?"\n• "saldo do WMRV40-50-71B14"\n• "quanto vendeu o 3804 em nov/26?"\n• "o que preciso pedir?"\n• "o que está a caminho?"\n• "mais vendidos"\n• "prazo da China"\n• "dólar hoje"\n• "como importar a proforma?"'
  }
];
