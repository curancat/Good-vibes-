# Worker da lojinha — preparação, sem pagamento

Este código é uma fundação independente para Cloudflare Workers. **Não gera cobrança, não valida usuários, não recebe webhooks, não grava no Firestore e não libera produtos. Não usar para vendas.** `/health` informa o estado; `POST /quote` valida produto, signos e preço em centavos no servidor. Não recebe dados pessoais. Não vinculado ao site em produção. O módulo separado `firebase-auth.mjs` verifica assinatura e claims de ID tokens em testes locais, mas **ainda não está ligado a nenhuma rota** nem verifica revogação ou usuário desativado. Para testar localmente: `node --test tests/worker-pagamentos.test.mjs tests/worker-firebase-auth.test.mjs tests/worker-mercadopago-signature.test.mjs tests/worker-orders.test.mjs` a partir da raiz. O módulo `mercadopago-orders.mjs` prepara pedidos para a API com preços locais e chave idempotente, testado apenas com respostas simuladas; não foi validado com o Mercado Pago e não garante sozinho ambiente de teste ou persistência. O módulo `mercadopago-signature.mjs` verifica HMAC em testes sintéticos, mas também não está conectado ao Worker; aceita somente notificações com `data.id` e `x-request-id` presentes. Ainda faltam consulta à API, deduplicação e reconciliação; assinatura válida por si só não confirma pagamento.

O módulo `pedidos.mjs` modela uma reserva idempotente com armazenamento atômico injetado. Seus testes usam memória; **não implementa Firestore**, não está ligado ao Worker nem autoriza compras.

O módulo `checkout-service.mjs` conecta reserva de pedido à criação de checkout apenas por dependências injetadas; testes são simulados. Não é uma rota, não garante credenciais de teste e não libera produtos. A recuperação de falhas, autenticação, status, pagamento, reembolso e reconciliação ainda não estão integrados.

O adaptador `firestore-pedidos.mjs` utiliza criação de documento no REST e lê o registro existente em conflito (409), sem sobrescrevê-lo. Foi exercitado com respostas simuladas e no emulador oficial do Firestore; **não foi validado no Firestore real**. Recebe OAuth de serviço por função injetada; não fornece credenciais, não está conectado ao Worker nem modifica regras publicadas. O uso de credenciais de serviço ignora regras Firestore e depende de IAM: avaliar privilégio mínimo e isolamento antes de configurar acesso; não presumir isolamento por coleção.

`confirmacao.mjs` e `direitos.mjs` avaliam dados simulados e planejam direitos em memória. Não estão conectados a rotas, não processam notificações nem liberam acesso. Os campos usados na resposta da Orders API, especialmente `live_mode`, devem ser verificados com dados reais do ambiente de teste; campos ausentes bloqueiam a confirmação. A persistência e a suspensão por pedido são experimentais; a reconciliação de reembolsos, inclusive parciais, requer validação antes de produção.

O `webhook-service.mjs` integra as verificações em testes com persistência falsa: rejeita assinatura inválida, consulta uma order simulada e chama uma transação idempotente **injetada**. Existe agora um adaptador experimental de commit atômico, testado no emulador oficial em cenários específicos, mas ainda não validado no Firestore real nem conectado a uma rota pública. Não há endpoint publicado nem conferência do formato da API em ambiente real. Quando o adaptador experimental está disponível, um parecer de reembolso suspende a concessão daquele pedido e marca revisão por commit condicionado; caso contrário retorna erro temporário. A revisão e reconciliação continuam manuais. Não usar para vendas.

### Teste integrado local

`tests/worker-loja-integrada.test.mjs` exercita os módulos de login, reserva, checkout, notificação, concessão e consulta com chaves e serviços totalmente fictícios. Não é um teste Pix real, não garante compatibilidade da API real e não substitui testes no emulador Firestore nem em Mercado Pago Test. Os módulos não foram conectados a rotas públicas ou ao app.

### Testes no emulador oficial

O workflow `.github/workflows/firestore-emulator.yml` executa regras e persistência contra um projeto `demo-`, com rede dos adaptadores redirecionada somente ao emulador local. Cobre reservas idempotentes, confirmações concorrentes, leitura por comprador, bloqueio de escritas pelo cliente e suspensão de um pedido sem apagar outra concessão. Não acessa contas reais nem prova IAM, comportamento do Mercado Pago ou todos os poderes do app. As regras permanecem não publicadas.

### Identidade de serviço experimental

`google-oauth.mjs` implementa geração e troca de JWT de conta de serviço para tokens curtos com escopo Datastore e cache em memória. Os testes geram chaves fictícias e simulam a resposta do Google; não foi validado com identidade, IAM ou Firestore reais e não está conectado ao Worker. Credenciais de serviço ignoram as regras Firestore: revisão de permissões e isolamento são obrigatórios. Não inserir chave no repositório, no app ou em conversas, nem configurar credenciais reais até concluir a revisão.

### Montagem experimental dos módulos

`loja-experimental.mjs` compõe a verificação de token Firebase, OAuth de serviço, os adaptadores Firestore, checkout, webhook e consulta de direitos através de um `fetcher` obrigatoriamente injetado. O teste integrado usa apenas chaves geradas e respostas fictícias, incluindo falha de OAuth. **Não é um Worker publicável**; aceita somente projeto `demo-` e valores sintéticos `simulado-`, mas essa trava não assegura isolamento contra APIs reais, consulta de sessão é simulada e não validada com contas reais; não tem proteção contra abuso nem CORS. Não inserir segredos reais nem expor rotas; revisão de IAM e validação de contratos reais permanecem obrigatórias.

### Rotas experimentais isoladas

`rotas-experimentais.mjs` oferece um roteador de teste com funções injetadas para autenticar, iniciar checkout, consultar direitos e processar webhook. Ele **não está importado pelo Worker publicado**, não é um endpoint implantável e não deve receber credenciais reais ou ser exposto à internet. Os testes cobrem validação de entrada, identidade verificada, limite do corpo e fluxo integrado com serviços falsos. Permanecem pendentes os controles contra abuso, validação real de revogação de sessão, ligação segura às credenciais, validação dos formatos reais e testes reais de Pix e reembolso.

## Antes de aceitar dinheiro

- Integrar e testar em ambiente real a autenticação de ID token Firebase; completar verificação de revogação/usuário desativado, autorização, limites de cache e controles de abuso antes de expor rotas protegidas.
- Integrar e testar a criação atômica de pedidos no Firestore real/emulador, com identidade autorizada e preço calculado no servidor. Persistir idempotência antes da chamada externa; tratar falhas, reenvios e reconciliação.
- Integrar Checkout Pro **Orders API** em modo de teste, usando segredo no Cloudflare (nunca no Git). Validar configuração de Pix, resultado e URLs de retorno.
- Receber e validar assinatura de webhook conforme documentação do produto; consultar a order diretamente na API do Mercado Pago. Conferir ambiente, recebedor, referência do pedido, moeda, valor total, situação de pagamento efetivamente aprovado, reembolsos e duplicatas. Nunca conceder posse pelo retorno do navegador.
- Validar o adaptador experimental de concessões em Firestore com identidade de serviço e privilégio mínimo; clientes nunca podem escrever compras. Criar regras e testes reais no emulador, transações idempotentes e tratamento de perda de webhook.
- Implementar tela de pedidos e liberação de temas comprados, suporte e políticas de reembolso. Testar ponta a ponta antes de produção, revisar custos, privacidade e licenças de cada faixa.

Referências: https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/create-order ; https://developers.cloudflare.com/workers/configuration/secrets/ ; https://firebase.google.com/docs/auth/admin/verify-id-tokens

## Atenção às regras existentes

A regra genérica `/{dmRoom}/{messageId}` também casava documentos de outras coleções, e as condições de restauração de DM não limitavam o nome a `dm_`. O arquivo local agora restringe as duas condições; o teste é estático e **não prova segurança no emulador**, nem significa que as regras foram publicadas. Antes de introduzir coleções de pedidos ou posses, revisar todas as regras sobrepostas, testar no emulador (incluindo cenários de poderes e ataques) e publicar somente após revisão. Nenhuma coleção de compras ou posse foi criada.

### Persistência experimental de concessões

`firestore-confirmacao.mjs` tenta um commit com atualização condicionada à versão do pedido e criação de documento de concessão único por pedido. Uma resposta perdida é reconciliada relendo ambos os documentos. Os testes incluem servidor falso e emulador oficial: **não demonstram segurança do Firestore real, IAM ou todos os cenários de regras**. A suspensão experimental por reembolso remove somente a concessão daquele pedido no mesmo commit que marca revisão; outras concessões permanecem. A concorrência de confirmações e a suspensão de uma concessão com outra compra sobreposta foram exercitadas no emulador; faltam reembolsos parciais, reconciliação e testes de integração com provedores reais em ambiente de teste. Não há leitura de posse no app, autenticação de serviço ou rota pública. Nunca configurar credenciais ou aceitar pagamentos antes dessas verificações.

### Consulta e regras propostas

`consulta-direitos.mjs` consulta concessões por UID verificado e combina tema e trilha de compras separadas. Testada com respostas simuladas e no emulador oficial; não está em uma rota pública nem no app. A suspensão experimental remove a concessão específica antes desta consulta, mas não foi validada em ambiente real. As regras locais propõem leitura do comprador e proibição de escrita pelo cliente para `store_orders` e `store_grants`. Os testes de texto não executam as regras; é obrigatório testar permissões sobrepostas e consultas no emulador. **Regras não foram publicadas.** Identidades de serviço usam IAM e ignoram essas regras.

A revisão de isolamento e permissões está em [`ISOLAMENTO-E-PERMISSOES.md`](ISOLAMENTO-E-PERMISSOES.md).

Pendências específicas dos contratos do provedor: [`CONTRATO-MERCADO-PAGO.md`](CONTRATO-MERCADO-PAGO.md).

### Registro experimental da Order

O checkout experimental tenta vincular a Order retornada antes de devolver a URL ao cliente; o webhook aguarda vínculo e rejeita ID divergente. O vínculo e a sequência são testados com provedor fictício e no emulador Firestore. Falhas após criação exigem retentativa com a mesma chave; ainda falta uma rotina robusta de recuperação e reconciliação, validação de contratos reais e conexão segura ao app. Não habilitar vendas.

### Recuperação e reconciliação experimentais

O teste de checkout exercita repetição com a mesma chave após falha de vínculo, com Mercado Pago fictício; o comportamento real de idempotência não foi confirmado. `reconcileTestOrder` consulta a Order já vinculada e reaproveita as mesmas verificações de webhook, apenas internamente. Não possui agendamento, autenticação de operador, auditoria, limites, busca de Orders sem vínculo ou política de reembolso; não expor como rota. Após reembolso, uma resposta antiga aprovada não deve reativar concessão: essa corrida ainda precisa ser estudada para todos os cenários.

### Cliente do app em laboratório

`js/loja-cliente-experimental.mjs` é um cliente isolado com transporte injetado; não está importado pelo app, não liga o botão e não configura endpoint. Os testes cobrem seleção, consulta de direitos, validação do endereço e troca de sessão durante uma resposta simulada. A interface futura precisa limpar direitos ao sair/trocar de conta, tratar reembolsos, evitar conceder por retorno do checkout e persistir a chave idempotente para retentativas. Nenhum cliente é fonte de autoridade para preço ou pagamento.

### Apresentação de direitos em laboratório

`js/loja-direitos-experimental.mjs` mantém estado apenas em memória, limpa direitos ao trocar/sair de conta e descarta respostas de consultas antigas. Ele produz texto para cenários de carregamento, erro, ausência e direitos retornados; não está ligado à interface nem aplica temas. A prévia não é usada como comprovação de compra. A autorização de compras reais e o backend seguro continuam pendentes.

### Verificação experimental de sessão

`firebase-sessao.mjs` verifica assinatura e consulta estado da conta por `accounts:lookup` em testes falsos; rejeita conta desativada, sessão anterior a `validSince` e respostas incompletas. A montagem de laboratório usa essa verificação, mas nenhum serviço real foi consultado. Um exemplo público omite `disabled`, portanto a exigência atual pode rejeitar contas válidas (detalhes em `ISOLAMENTO-E-PERMISSOES.md`). A presença e a forma dos campos, a política de IAM/chave, a distinção entre falha temporária e sessão inválida e a compatibilidade com Firebase real continuam pendentes. Nunca registrar ID tokens, dados de conta ou respostas nos logs.

As rotas experimentais filtram os campos retornados pelo checkout e pelos direitos, aceitam apenas códigos conhecidos de webhook e rejeitam URLs de checkout fora do domínio previsto. Isso reduz vazamentos acidentais, mas não substitui revisão de segurança nem torna as rotas publicáveis. No laboratório, token inválido e conta comprovadamente desativada ou revogada recebem 401; falhas de serviço, respostas incompletas e erros inesperados recebem 503, sem conceder acesso. A classificação e os formatos de resposta ainda precisam de validação com Firebase real.

### Diagnóstico local com conta de teste

`tools/testar-sessao-real.mjs` permite testar a verificação experimental com uma conta fictícia do projeto de teste `fanfic-283fd`, fora do Worker publicado. Pede chave, e-mail e senha sem eco em terminal interativo, não escreve credenciais em arquivos nem imprime respostas, UID ou tokens, e restringe as chamadas aos endpoints de autenticação e chaves previstos. A chave de API identifica o projeto, não é credencial administrativa. É necessário Node.js com `fetch` e Web Crypto disponíveis. Os testes automatizados usam rede simulada; o usuário relatou uma execução bem-sucedida com conta ativa no projeto de teste, sem implantação do Worker. Não comprova implantação, permissões, checkout, revogação ou segurança de produção.

O diagnóstico permite consultar a mesma sessão novamente depois de o responsável desativar manualmente a conta fictícia; o resultado `sessao_invalida` também pode ocorrer por expiração do token, portanto não prova isoladamente a causa. A conta deve ser reativada após o teste.

### Limites do corpo da cotação

No código versionado, `/quote` agora usa leitura limitada por bytes e tempo, sem confiar apenas no cabeçalho `Content-Length`, para reduzir o risco de corpos excessivos ou lentos. Os testes cobrem fluxos, UTF-8 inválido e cancelamento. Essa alteração **não foi implantada no Worker publicado**, não implementa limitação de taxa e não habilita cobrança. O app e as contas reais não foram modificados.
