# Segurança da economia — plano antes de vender gold ou materiais

**Venda e concessão real continuam desativadas.** A avaliação abaixo é do código e das regras versionadas neste repositório; não comprova quais regras estão implantadas no Firebase. O emulador é isolado e não comprova IAM nem operação real.

## Riscos concretos identificados

- Nas regras locais, `users/{uid}` permite ao dono atualizar o documento quando não congelado. `gold` e `inv` vivem ali. Portanto, esconder o administrador ou bloquear atalhos não impede a própria pessoa de enviar uma atualização indevida. As regras também têm exceções de mecânicas especiais que precisam de revisão individual.
- O aplicativo executa várias alterações em `js/app.js` via `saveEconomy`, `obvSetDoc` e transações diretas. Ele frequentemente envia um valor absoluto calculado de estado local. Mesmo que um backend credite um pedido com transação, uma gravação antiga do cliente pode sobrescrever esse crédito depois. Não usar liberação administrativa de gold sobre o modelo atual.
- As regras locais também permitem criar presente de gold sem exigir débito do remetente na mesma transação. O destinatário pode receber esse presente no fluxo atual. Mercado e freela usam presentes para pagamentos, portanto proteger apenas a tela de transferência não resolve; a correção exige fluxos autoritativos de ponta a ponta.
- `tests/firestore-emulator/economia-atual.test.mjs` documenta esses comportamentos com dados fictícios. Seus testes descrevem a vulnerabilidade existente, **não são critérios de segurança aceitáveis**; devem ser substituídos por testes de bloqueio ao migrar.

## Superfície a migrar e testar

A lista é ponto de partida, não garante inventário completo. Todas as alterações precisam preservar as funções e os dados existentes:

1. Inicialização/migração da conta e `saveEconomy`: criação e carregamento, escrita parcial, inventário, tratamento de falha e concorrência.
2. Trabalho, coleta, renda passiva, energia, temporizadores, construção, receitas e Mesa de Trabalho.
3. Loja de cosméticos e Arena: pagamentos, evolução, apostas, depósito, reembolso, disputa e liquidação.
4. Mercado e freela: escrow, entrega, cancelamento, duplicatas e disputa entre comprador/vendedor.
5. Presentes e transferências, inclusive condições de corrida, bônus e extrato.
6. Banco, empréstimos, juros, penhora e histórico; fazenda, cozinha, criação e consumo.
7. Relógio de Bolso e Presilha: congelamento, reversões e transferência de gold/inventário, regras especiais e permissões de contas afetadas.
8. Administração: cotação fixada pelo servidor, operador autenticado, comparação da conta, concessão idempotente, histórico, contestação e reembolso. Não confiar no conteúdo editável do WhatsApp ou apenas em comprovante.

## Caminho seguro

- Inventariar operações e invariantes, com testes de caracterização da experiência atual antes de alterações estruturais.
- Introduzir operações autenticadas em ambiente separado, com catálogo/validação de quantidades no backend, transações e identificadores de operação idempotentes. Os limites e regras de cada operação devem ser definidos no servidor, incluindo tempo, saldos, receitas e permissões de mecânicas especiais.
- Migrar **todos os caminhos de alteração** de gold e inventário; garantir que versões antigas de clientes não possam gravar saldos arbitrários. Planejar compatibilidade, atualização obrigatória e proteção para requisições em andamento. Não mudar regras de produção antes de ter substitutos funcionais e migração validada.
- Testar simultaneidade, estado antigo, falha/resposta perdida, repetição, login trocado, valores inválidos, acesso de terceiro, congelamento, funções especiais, reversão e reconciliação. Preservar trilha de auditoria e monitoramento; planejar backup e recuperação antes de mudar dados reais.
- Conferir regras reais e IAM com o responsável antes de qualquer implantação. Backend com conta de serviço ignora regras do Firestore; restringir e revisar IAM, autenticação do operador, MFA e proteção contra abuso. Exibir no carrinho que a entrega depende de conferência manual.

Uma alteração pontual nas regras para bloquear `gold` e `inv` agora quebraria grande parte do aplicativo, e uma tela escondida não corrigiria o risco. Nenhuma regra de produção foi alterada por este plano.

## Primeiro experimento de migração: compra de cosmético

`compra-cosmetico-laboratorio.mjs` calcula compra de cosméticos e molduras usando catálogo e efeitos injetados pelo servidor, reproduzindo preços e teto de desconto do app nos casos testados. `firestore-compra-cosmetico-laboratorio.mjs` usa coleções fictícias de laboratório para registrar saldo, item, recibo idempotente e extrato em commit condicionado. Testes usam catálogo do repositório e dados fictícios. **Não está ligado ao aplicativo, à autenticação real ou às coleções reais**, não é uma migração concluída e não torna o saldo atual seguro.

Antes de adaptá-lo ao jogo, precisam ser confiáveis a criação dos efeitos de comida, a detecção do congelamento real e o catálogo carregado no servidor; o cliente atual pode alterar os dados de origem. Também faltam os testes de regras/migração para todas as demais operações e a atualização dos clientes. O extrato do laboratório ainda não tem horário de servidor nem todas as semânticas de Relógio/Presilha; não copiar para produção sem completar e revisar esses pontos.

## Experimento isolado: trabalho

`trabalho-laboratorio.mjs` calcula o resultado de um trabalho sem gravar nada nem se conectar ao jogo. Os testes usam os 13 trabalhos atuais e verificam intervalo de pagamento, espera, bônus, regador, efeitos e a fórmula existente de penhora, inclusive os 60 dias. No caso de 70% menos 50%, o arredondamento do JavaScript pode resultar em um gold a menos do que a aritmética decimal exata; o experimento reproduz a fórmula atual. Não alterar silenciosamente isso na migração.

A simulação exige que a ausência de empréstimo seja explicitamente confirmada. Para uma operação real, é necessário consultar empréstimo e efeitos confiáveis, congelamento e estado da conta no servidor; sortear no servidor, limitar abusos, gravar empréstimo/saldo/inventário/regador/espera/extrato e recibo idempotente em uma transação, e resolver concorrência e resposta perdida. Sorteios não devem ser escolhidos pelo cliente e uma retentativa não pode permitir procurar resultados mais vantajosos. Os dados atuais desses campos não são confiáveis. É preciso ainda revisar como a penhora atual se comporta ao ultrapassar a dívida e a semântica das mecânicas especiais antes de qualquer mudança em contas reais. Este experimento não implementa esses requisitos e não substitui o trabalho existente.

## Candidato de preços de materiais — ainda sem venda

`catalogo-materiais-candidato.json` fixa uma fotografia revisável dos materiais brutos e refinados da prévia e seus preços em centavos: até 20 gold de referência, 5 centavos; 21–75, 10; 76–200, 15; acima de 200, 20. O valor em gold é uma aproximação de valor, não uma medida comprovada de raridade. Armas e itens únicos ficam fora; Arena e Oblívio não são incluídos. Testes conferem divergências e mantêm o cotador de preparação bloqueado para todos os itens. O arquivo não está integrado a rotas ou concessões e não autoriza vendas.

**Pendente antes de usar oficialmente:** revisar cada item, disponibilidade, impacto em receitas/mercado e limites com o responsável; essas faixas baratas podem permitir arbitragem frente ao gold e às trocas do jogo. Definir versão imutável de catálogo e recotação transacional no servidor, e testar concorrência, auditoria e autorização, além da migração completa da economia descrita acima. O preço exibido pelo cliente não é confiável; o servidor deve adotar um catálogo revisado e ser a fonte de verdade. Ainda não existe cobrança nem liberação real segura.

`cotacao-materiais-preparacao.mjs` é um experimento isolado para recotar itens distintos, quantidades, gold e signos a partir de uma cópia do catálogo candidato v3. Valida a versão e as faixas, rejeita linhas duplicadas e preços enviados pelo cliente e retorna sempre `disponivelParaCompra: false`. O teste de carrinho misto confere soma e arredondamento. Não há rota ou persistência conectada: para uso futuro é necessário carregar o catálogo como artefato confiável do servidor, fixar versão no pedido e recotar na transação; além disso, revisão de elegibilidade, pagamento e segurança da economia continuam pendentes. O cotador atual de preparação segue recusando materiais.

`plano-carrinho-materiais-preparacao.mjs` agora usa a cotação candidata para montar um plano misto imutável de quantidades e direitos, rejeitando alteração de valor, versão e linhas inválidas. É apenas cálculo, sem autorização, pagamento ou persistência. Conferir total não comprova a identidade dos itens: um pedido alterado pode manter o mesmo preço. Por isso, um novo teste no emulador altera o pedido entre leitura e commit mantendo o total igual; o adaptador fictício deve rejeitar o estado antigo por sua versão e só aceitar nova leitura. Esse teste continua usando valores e contas fictícios, não integra o catálogo candidato nem valida o Firebase real. A transação oficial ainda não foi implementada.

## Próximo experimento: transação de trabalho isolada

`trabalho-transacao-laboratorio.mjs` combina o planejador de trabalho já existente com conta e recibo em coleções fictícias no emulador. Uma mesma operação devolve o recibo em vez de pagar novamente, e operações concorrentes precisam disputar a mesma conta e o tempo de espera. Os sorteios são derivados de uma chave fictícia e da identidade da operação para permanecerem fixos também entre reenvios da mesma operação. Testes exercitam saldo, regador, repetição, autenticação fictícia, conta congelada e concorrência. **Não está integrado ao jogo, nem é um backend oficial.**

Para torná-lo seguro de verdade ainda faltam identidade e revogação validadas, tempo e aleatoriedade confiáveis, política para resposta perdida/falhas antes do commit, estado de buffs/empréstimo/congelamento confiável, adaptação da trilha e mecânicas especiais, limites e proteção contra abuso. A escrita do cliente atual ainda pode sobrescrever o saldo: é indispensável migrar os demais caminhos e bloquear clientes antigos antes de qualquer crédito real. Os testes no emulador não validam IAM nem regras implantadas.

O laboratório de trabalho também verifica que o projeto informado corresponde ao identificador do objeto Firestore, testa resposta perdida depois do commit e um crédito fictício concorrente feito por transação. Os sorteios são fixados entre tentativas internas da mesma chamada (verificado com transação simulada). A comparação de identificador do projeto é apenas defesa adicional, não prova isolamento de rede ou autorização: o módulo permanece impróprio para produção. O experimento agora deriva sorteios por HMAC de uma chave fictícia e da identidade da operação; testes cobrem falha antes do commit e reenvio da mesma operação. Isso não resolve IDs diferentes, vazamento de resultados em falhas, proteção e rotação/versionamento da chave, mudanças de estado/tempo entre chamadas, abuso nem provas para produção. É necessário um desenho e revisão de segurança antes de integração.

## Reserva de trabalho experimental

`reserva-trabalho-laboratorio.mjs` experimenta reservar um ID criado pelo servidor para uma conta e um trabalho pendente, em transação. O mesmo trabalho reutiliza a reserva, outro trabalho é bloqueado e um índice impede reutilizar o ID em contas diferentes. Testes em emulador usam apenas contas `demo-`, inclusive resposta perdida e pedidos concorrentes. **A reserva agora está conectada ao executor de trabalho somente no laboratório**: ele exige a reserva e o índice corretos e consome a reserva na mesma transação que grava saldo e recibo. Repetir uma operação concluída retorna o recibo sem consumir uma reserva posterior. Isso não altera a aplicação atual nem é uma solução de produção.

Para a integração futura ainda são necessários recuperação/cancelamento sem permitir busca de sorteios, autenticação verdadeira, RNG seguro e gestão/rotação de chaves, limites contra abuso, tratamento de saldo e buffs confiáveis, migração da economia e revisão das mecânicas especiais. Bloqueio das coleções fictícias não prova regras reais ou IAM.

### Compatibilidade do inventário no trabalho de laboratório

O primeiro planejador aceitava apenas letras ASCII nos IDs do inventário, mas o catálogo do jogo inclui `lingote_enfeitiçado`. Isso faria o experimento recusar contas que tenham esse item. O laboratório foi ajustado para aceitar IDs com letras e números Unicode, mantendo rejeição de chaves perigosas e quantidades inválidas. Testes cobrem todos os IDs do catálogo versionado, incluindo Relógio e Presilha, e preservação de inventário no emulador. Isso não comprova compatibilidade com IDs históricos não presentes no catálogo nem implementa as regras especiais desses itens; nenhum dado real foi inspecionado ou alterado.

Foi acrescentado um teste que executa a função `doJob` do próprio aplicativo com relógio, sorteios e dependências simulados e compara com o planejador de laboratório em todos os trabalhos, para três sorteios e efeitos selecionados, sem empréstimo. Também se testa no emulador o abatimento fictício de empréstimo atrasado junto com trabalho e recibo. Esses cenários não são prova de paridade completa: falhas do cliente, penhora real, funções especiais, relógio, efeitos e estados históricos ainda exigem revisão e migração segura.

### Correção pontual no Mercado

O anúncio no aplicativo relia o inventário na transação, mas depois gravava uma cópia anterior da memória. Isso podia apagar mudanças concorrentes. A publicação agora substitui o mapa `inv` dentro da transação (inclusive removendo a última unidade), usa o mapa retornado sem uma segunda gravação e evita atualizar a interface de outra conta se houver troca de sessão. Testes da função real cobrem inventário antigo, quantidade insuficiente, preservação de itens e troca de conta; há também teste no emulador das regras versionadas. Essa correção não impede outros caminhos ou clientes antigos de sobrescreverem saldos e não torna a economia segura para venda.

### Regras versionadas: presente de gold do Mercado

O teste de compra no emulador falhou porque as regras versionadas liam `materialId` mesmo em um presente contendo apenas gold. O código local das regras agora usa valor padrão para esse campo ao verificar Relógio e Presilha, preservando as condições específicas para esses itens. A alteração **não foi publicada no Firebase** e não comprova quais regras estão implantadas. O teste foi reativado para validar o cenário; a revisão e a publicação das regras reais exigem cuidado e ainda não foram feitas. A alteração preventiva na interface de compra permanece retirada.

### Critério para troca de regras

Não copiar nem publicar as regras ainda. Além de revisar a diferença frente à versão efetivamente implantada, é necessário testar presentes de gold e material, itens especiais, Mercado e freela, e fechar as escritas diretas somente depois que todas as operações legítimas tenham substitutos seguros e clientes antigos sejam bloqueados. O teste que demonstra presente sem débito é uma caracterização de falha conhecida, não um teste de segurança aprovado. Backup, implantação, monitoramento e reversão precisam estar planejados antes da troca.

### Transferência de gold em laboratório

`transferencia-gold-laboratorio.mjs` testa débito, crédito e recibo idempotente na mesma transação em coleções `laboratorio_` de projeto `demo-`. Os testes cobrem corrida por saldo e pela mesma operação, repetição com parâmetros alterados, falha antes do commit, resposta perdida, limite de inteiros, autenticação fictícia e bloqueio de escrita por clientes nas coleções demo. **Não está integrado ao jogo nem pode ser usado para contas reais.** É transferência direta simplificada: não reproduz presente pendente, bônus, Mercado, freela, congelamento real, Relógio/Presilha ou histórico completo. Precisa de sessão real, estado confiável, política de operação e recuperação, auditoria, limites, migração de clientes e revisão das regras antes de qualquer uso. Clientes atuais ainda podem alterar saldos e criar presentes; este experimento não corrige a produção.

### Caracterização do fluxo atual de presentes

`tests/firestore-emulator/presentes-app.test.mjs` executa as funções de envio e resgate do aplicativo com dados fictícios e regras versionadas no emulador: gold, material comum, resgate repetido e simultâneo, saldo insuficiente e valores de bônus selecionados para presentes, freela e Mercado. Estes testes buscam evitar regressão funcional na futura migração, mas não tornam o fluxo seguro: o teste separado de escrita direta demonstra que um cliente adulterado pode ignorar a verificação feita pela interface. Os efeitos nesses testes são injetados, sem validar sua origem nem expiração; não cobrem itens únicos, Firebase publicado ou todas as condições de falha.

### Presente pendente de gold em laboratório

`presente-gold-laboratorio.mjs` demonstra, somente em projeto `demo-`, o débito na criação do presente e o resgate idempotente em transações distintas. Os testes usam identidades fictícias e coleções inacessíveis a clientes comuns. É uma simplificação sem materiais; não se conecta ao app, à economia real, a Mercado/freela, nem trata regras especiais, cancelamento, expiração, histórico e recuperação operacional completos. IDs, autenticação, congelamento, saldos, efeitos e suas origens ainda exigem um serviço real confiável antes de qualquer integração. Não publicar regras com base nesse experimento.

### Cálculo de bônus de presente isolado

`bonus-presente-laboratorio.mjs` calcula bônus para valores inteiros, com teto de 50% por efeito e arredondamento da fórmula atual; testes comparam os tetos com `js/kitchen-data.js` e exercitam presente, freela e Mercado, efeitos expirados e limites. **Foi ligado somente ao resgate de presente normal em coleções fictícias, não ao jogo.** O app atual pode conter efeitos ou saldos históricos fora do domínio aceito pelo experimento. A fonte, integridade, instante de expiração, efeitos reais, compatibilidade e proteção contra repetição ainda precisam ser definidos e validados no servidor antes de integrar. O bônus é gravado junto com o resgate e devolvido igual em repetições, mesmo se os efeitos mudarem. O relógio e efeitos usados são fictícios, sem comprovação da origem; não publicar regras baseado nesse cálculo.

### Presente de material em laboratório

`presente-material-laboratorio.mjs` demonstra envio com débito e resgate idempotente de materiais fictícios em `demo-`; inclui testes de concorrência e exclusão da última unidade. Uma lista de itens fictícios é injetada pelo servidor de teste e itens únicos conhecidos são recusados para envio. O teste preserva Relógio e Presilha já existentes ao mover material comum, sem transferi-los. Não é um catálogo real nem uma lista completa de itens únicos: inventários históricos, efeitos, Relógio, Presilha e demais mecanismos não estão migrados. O experimento não está ligado ao jogo, não bloqueia escritas atuais e não autoriza publicação de regras.

### Conta compartilhada entre presentes fictícios

Os experimentos de presentes de gold e de materiais usam agora a mesma coleção fictícia de contas. Um teste no emulador executa envios e resgates em paralelo, verificando saldo, inventário, bônus fictício e preservação da Presilha. Isso não equivale a migrar a conta real: os demais módulos de laboratório e o app continuam separados, e faltam autenticação real, estado confiável e migração de todas as operações antes de alterar regras.

### Trabalho e presentes na mesma conta fictícia

O trabalho e sua reserva agora compartilham a conta fictícia dos experimentos de presente. O teste de integração executa trabalho, envio de gold e envio de material simultaneamente, com recibo e preservação de inventário, inclusive uma Presilha fictícia. Ainda não há estado confiável de trabalho, efeitos, congelamento ou armas, nem serviço real ou migração de clientes; isso não habilita a troca de regras.

### Cosmético e trabalho em conta fictícia compartilhada

O adaptador REST de cosmético do laboratório também foi apontado para a conta fictícia comum. Um teste no emulador cruza compra e trabalho simultâneos, com reenvio de compra não confirmada e conferência de saldo, item e inventário. O teste usa credencial de emulador e identidades fictícias; não prova segurança do backend, não migra dados reais, não implementa todos os caminhos e não autoriza venda nem publicação de regras.

### Entrega mista e trabalho em conta fictícia compartilhada

O experimento de entrega de gold e materiais usa a mesma conta demo dos testes de trabalho e presentes. Um teste no emulador executa entrega e trabalho simultaneamente, reconsulta eventual operação não confirmada e confere saldo, inventário e Presilha. As quantidades, o operador e a referência são fictícios: não verificam Pix, não dão autorização real e não corrigem o cliente atual. Nada foi implantado ou habilitado para venda.

### Consumo de comida para bônus de presente — laboratório

`consumo-comida-laboratorio.mjs` demonstra, exclusivamente com dados demo, o consumo idempotente de um prato do catálogo injetado e a criação transacional do efeito `gift_gold`. Um teste usa a fórmula do catálogo versionado, consome um prato fictício e resgata um presente fictício com o bônus; outro disputa o mesmo prato em operações concorrentes. Somente esse efeito está coberto. A criação dos pratos, o catálogo carregado, o relógio, a identidade e o estado da conta não são confiáveis no aplicativo real; não há integração com fazenda, cozinha ou jogo, e este experimento não autoriza a troca de regras.

### Ingredientes de cozinha — planejador isolado

`ingredientes-cozinha-laboratorio.mjs` prepara o abatimento dos ingredientes começando pela menor qualidade e calcula a qualidade resultante para um sorteio e efeito fornecidos. O teste compara com a função atual do app em todas as receitas versionadas, para combinações selecionadas de estoque e sorteio. O planejador é apenas cálculo: não grava, não implementa o minijogo, forno, descarte por falha ou criação de alimentos, e não garante origem dos ingredientes, catálogo, efeitos ou sorteio. Dados históricos inválidos são rejeitados, não migrados automaticamente. Não está conectado ao jogo e não autoriza alterar regras.

### Coleta da fornalha — laboratório restrito

`fornalha-coleta-laboratorio.mjs` retira pratos prontos fictícios com recibo idempotente, mantém os que ainda não estão prontos e foi ligado ao consumo fictício de bônus. A dose dupla agora usa sorteio HMAC fictício estável por identificador de cozimento e registra o resultado no recibo. Ainda não existe criação confiável desses identificadores, política contra reuso ou gestão de chave, e dados de forno antigos sem identificador são recusados. O servidor de produção ainda não prepara nem valida os pratos, o tempo ou seus ingredientes; o app atual não usa este código. Não altera regras e não habilita vendas.

### Preparo de cozinha sem minijogo — laboratório

`preparo-cozinha-laboratorio.mjs` une a seleção fictícia de ingredientes ao registro atômico de forno, recibo e identificador gerado pelo servidor de teste; os testes seguem até a coleta fictícia e verificam recuperação de resposta perdida mesmo se o relógio e o gerador ficarem indisponíveis após o commit. **Simula sucesso sem minijogo**, recusa efeitos de velocidade/qualidade ativos e não cria ingredientes confiáveis. Não é equivalente ao fluxo do app (inclusive falha e fornalha cheia), nem uma rota implantada. Falta implementar e proteger os minijogos, efeitos, origem dos ingredientes, política de IDs e migração dos registros reais; não publicar regras com base nesse experimento.

### Entrega fictícia e conta congelada

A entrega fictícia de materiais e gold agora exige `congelado: false` explícito na conta demo. Testes verificam recusa para campo ausente ou conta congelada e simulação de congelamento entre leitura e commit: a versão anterior não é gravada, e apenas uma tentativa após descongelamento entrega. Isso é uma política restritiva de laboratório, não prova que represente corretamente todas as mecânicas de congelamento ou de reembolso reais; não altera contas ou regras do Firebase publicado.

O teste de integração fictício da cozinha agora percorre preparo, fornalha, consumo e resgate de presente com bônus, verificando saldos e repetição do resgate. Ele ainda parte de ingredientes preparados pelo teste, simula sucesso sem minijogo e usa autenticação fictícia: não prova a origem dos ingredientes nem a segurança da economia real.

### Plantio e rega — laboratório isolado

`fazenda-plantio-laboratorio.mjs` prepara plantio e rega idempotentes na conta fictícia compartilhada, com limites de canteiros, água e tempo e bloqueio para contas congeladas. Testes cobrem repetição e concorrência pela mesma água. É restrito: não faz expansão, usa catálogo e relógio injetados e não cobre Relógio, Presilha, dados históricos, contas reais ou integração do app. Não comprova segurança da fazenda atual e não autoriza publicação de regras.

O laboratório da fazenda também passou a colher o caso restrito de planta madura sem rega e sem bônus: remove o canteiro e acrescenta três ingredientes de qualidade 1 em transação com recibo. Testes cobrem repetição e colheita concorrente. Minijogos, itens especiais e dados reais não foram migrados. Não é uma mudança no jogo publicado.

O laboratório da fazenda agora contempla colheita regada sem bônus usando um identificador de plantio gerado pelo servidor de teste e sorteio estável. O índice impede reutilização do ID no experimento; testes comparam zero a quatro regas à fórmula do app. A chave e o gerador são fictícios e dados históricos sem ID são recusados. Relógio/efeitos confiáveis, restauração, colheita em lote e integração real continuam pendentes; não publicar regras com base nisso.

A fazenda fictícia agora considera efeitos injetados de crescimento, qualidade e quantidade com os tetos do catálogo e sorteio estável de qualidade. Testes exercitam limites e repetição. O app calcula o tempo de crescimento usando o efeito ativo no instante da consulta; o laboratório preserva esse comportamento nos casos testados, mas não resolve gestão confiável de efeitos, transição na expiração, pausas ou dados históricos. Não há implantação nem autorização para publicar regras.

No emulador, trabalho fictício e rega da mesma conta também são exercitados em concorrência: +2 de água do trabalho e −1 da rega devem coexistir com o ganho e o inventário. Esse teste não cobre reabastecimento por coleta ou comida nem autoriza o uso real.

### Ensaio de corte parcial — não publicar

`tests/firestore-emulator/corte-economia-hipotetico.test.mjs` transforma as regras **em memória**, somente para o emulador: restringe escrita direta de `gold` e `inv` no perfil e desativa as exceções de restauração e teletransporte para esse ensaio. Isso é deliberadamente incompleto e quebraria mecânicas especiais; não é candidato de implantação. O teste demonstra que essa restrição bloqueia incrementos, exclusão de campos, substituição e gravação antiga, mas também bloqueia a inicialização atual de saldo/inventário de conta nova. A edição comum de perfil continua no cenário testado.

Mais importante: ainda é possível criar presente de gold sem débito e alterar `buffs` que influenciam ganhos. Portanto, fechar apenas dois campos não protege a economia. A transição exige operações autoritativas para inicialização, presentes, origem dos efeitos e demais geradores/consumidores, preservação das exceções legítimas de Relógio e Presilha, e bloqueio coordenado de clientes antigos. Os testes descrevem o arquivo versionado, não as regras em produção. Não publicar o ensaio nem substituir regras ainda.
