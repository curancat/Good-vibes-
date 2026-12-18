# Webhook: bloqueios e plano de validação

**Situação: não autorizado para implantação.** O diagnóstico é separado da loja e retorna HTTP 503 sem processar a Order, inclusive para assinatura válida; isso pode causar retentativas. Não direcionar notificações produtivas a ele. A compra permanece desativada. Este plano não constitui prova de isolamento ou instrução para alterar o painel agora.

## Barreiras antes de qualquer diagnóstico real

- [ ] Confirmar com documentação aplicável ou suporte do Mercado Pago como selecionar e distinguir as URLs e eventos de teste e produção na mesma aplicação, inclusive prioridade de URLs definidas em pagamentos. Não presumir que uma URL ou assinatura indique o ambiente.
- [ ] Confirmar como evitar que eventos produtivos cheguem ao diagnóstico antes de habilitar qualquer URL. Se a separação não puder ser comprovada, usar uma aplicação de teste separada ou não executar o diagnóstico.
- [ ] Usar Worker independente, sem rotas, banco, credenciais, permissões ou bindings da loja. Conferir também conta, rotas/domínios, versões, permissões administrativas e configuração efetiva; URLs de preview não constituem isolamento por si só.
- [ ] Tratar a assinatura como possível segredo compartilhado com produção. Revisar acesso e armazenamento seguro, política de logs e observabilidade, retenção e rotação. Nunca colocar segredos, identificadores ou mensagens no repositório, chat ou logs.
- [ ] Definir limites de requisições e acesso, um intervalo de teste e procedimento de encerramento: desativar a URL de teste no provedor, confirmar configuração produtiva inalterada e retirar o receptor e seu segredo. Não iniciar sem acesso e meios para conferir e reverter as configurações.
- [ ] Confirmar formato e evento de Checkout Pro Orders, considerando divergência da documentação sobre `order` e `payment`. Analisar apenas resultados sanitizados, sem registrar a notificação bruta.

## Antes de receber pagamentos reais

- [ ] Definir validação temporal com unidade e janela confirmadas para este produto, incluindo atrasos e relógio; não inferir a unidade do número de dígitos. O verificador atual autentica o `ts` literal, mas não o considera para expiração.
- [ ] Projetar deduplicação persistente e concorrente, tolerante a reentregas legítimas, falhas e reinícios. Uma assinatura válida pode ser repetida; filtrar somente por timestamp não substitui processamento idempotente. Definir a identidade do evento a partir do contrato confirmado, sem presumir unicidade do ID da Order para todos os eventos.
- [ ] Definir confirmação de entrega apenas após registro durável adequado, retentativas e reconciliação de falhas; estudar a política real de retentativas do provedor. O diagnóstico não satisfaz esse requisito.
- [ ] Consultar a Order por canal autenticado e validar vínculo local, aplicação, ambiente, valores, moeda e situação antes de conceder direitos. Não confiar no corpo ou no parâmetro `type` como autenticação de pagamento. Resolver a ausência observada de `live_mode` sem relaxar o bloqueio atual por suposição.
- [ ] Testar duplicatas simultâneas, falhas entre gravações, reembolsos, contestações, reconciliação e regras/IAM em ambientes apropriados; validar Pix de ponta a ponta. Nenhum teste sintético substitui isso.

O teste de repetição em `tests/worker-webhook-diagnostico.test.mjs` registra deliberadamente a ausência atual de proteção contra replay, não uma aprovação de replay. Caso seja implementada uma proteção, atualizar o teste e justificar sua política, sem fazer o diagnóstico reconhecer eventos de produção.

## Resultado da revisão de documentação

A [documentação geral de Webhooks](https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks) descreve uma URL de teste para uso com credenciais de teste de usuários produtivos e outra de produção com credenciais produtivas. Também informa que uma URL configurada na criação de pagamento, preferência ou pedido tem prioridade sobre a do painel. Isso descreve a configuração pretendida, mas não comprova o estado desta aplicação, nem uma garantia de isolamento em todos os caminhos de Checkout Pro Orders.

A [página específica de Checkout Pro Orders](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/notifications?scope=prod) orienta configurar `Order (Mercado Pago)` em modo produtivo; a [página genérica vinculada a Orders](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/resources/notifications/webhooks) associa Checkout Pro a `payment`. Não presumir que as duas se refiram ao mesmo fluxo ou que o painel particular reflita exatamente qualquer uma delas.

A [documentação de Checkout Pro por preferências](https://www.mercadopago.com.br/developers/en/docs/checkout-pro-preferences/payment-notifications) diz que pagamentos criados com credenciais de teste não enviam notificações e orienta simulação pelo painel. Isso é específico de preferências; não generalizar para Orders sem confirmação. Uma simulação demonstra apenas o envio simulado ao destino selecionado, não prova que uma compra de teste envie notificação nem que produção esteja isolada.

### Questões para esclarecer antes do teste real

1. No Checkout Pro **API Orders** no Brasil, a URL de modo teste recebe automaticamente quais eventos de Orders criadas com credenciais de teste de usuário produtivo? Ou somente simulações pelo painel?
2. Os eventos reais desse fluxo são `order`/`Order (Mercado Pago)`, `payment`, ou ambos? Qual formato de query, cabeçalho e timestamp é garantido para cada um?
3. Uma URL por transação pode sobrepor o destino do painel neste fluxo? Como verificar que nenhum caminho produtivo, inclusive URLs já cadastradas por transação, aponta para o diagnóstico?
4. A assinatura de webhook é compartilhada entre os modos? Enquanto não confirmado, tratá-la como segredo produtivo.

Obter confirmação para o produto e conta aplicáveis, por exemplo com o suporte do Mercado Pago, sem fornecer tokens, assinaturas, IDs reais ou URLs privadas em canais não confiáveis. Não alterar configurações nem testar uma URL até cumprir as demais barreiras acima.

## Hipótese de separação sem depender apenas de `live_mode`

A [documentação de credenciais](https://www.mercadopago.com.br/developers/pt/docs/your-integrations/credentials) distingue credenciais de teste e produção e diz que as de teste não processam pagamentos reais. A [introdução de testes de Checkout Pro Orders](https://www.mercadopago.com.br/developers/en/docs/checkout-pro-orders/integration-test-introduction?scope=prod) orienta criar e consultar a Order de teste com credencial de teste. Porém, a [referência GET](https://www.mercadopago.com.br/developers/en/reference/online-payments/checkout-pro/get-order/get) contém informação divergente sobre suporte a credenciais de teste. Essas páginas não garantem que uma consulta bem-sucedida, por si só, comprove o ambiente da Order; o prefixo do token e o ID da aplicação também não comprovam esse ambiente.

Uma arquitetura candidata, **não implementada nem validada**, é separar Workers, credenciais, projetos/bancos, direitos, rotas e contas de serviço entre teste e produção; criar e vincular Orders exclusivamente no backend do próprio ambiente; impedir acesso cruzado por IAM e configuração; e consultar com a credencial específica desse ambiente, sem tentar a outra em caso de erro. Antes de considerar essa arquitetura como evidência suficiente, é necessário validar a procedência imutável do vínculo, IAM efetivo e contrato da API, além de testes negativos de acesso cruzado em ambientes isolados. Uma etiqueta `teste` salva pelo cliente, um campo do corpo do webhook ou uma resposta GET bem-sucedida não suprem essas garantias.

O teste local de falha de consulta em `worker-webhook-service.test.mjs` apenas verifica que a implementação experimental faz uma tentativa por chamada e não troca de credencial nem concede direitos ao receber 401 sintético. Ele não prova que o Mercado Pago bloqueie consultas entre ambientes. A exigência atual de `live_mode` explícito permanece inalterada. Não criar uma Order nova ou efetuar pagamento real para verificar esta hipótese.

## Observação informada pelo usuário

Em 14/11/2026, o usuário informou que o campo de URL de teste está vazio e que a seção de produção solicita ativação. Esta é uma observação relatada, sem acesso direto ao painel; não confirma estado de URLs por transação, eventos, credenciais, configurações anteriores ou isolamento real. Não ativar produção nem alterar URLs como consequência dessa observação.

Na imagem do painel enviada pelo usuário em 14/11/2026, `Order (Mercado Pago)` aparece na seção de eventos recomendados para Checkout Pro; `Pagamentos (legacy)` aparece em outros eventos. Todas as caixas **visíveis na imagem** estão desmarcadas. A imagem não mostra necessariamente toda a página, nem demonstra o estado de outras configurações, URLs por transação ou entregas reais. Essa observação favorece `Order` para investigação, mas não confirma o formato efetivamente entregue, isolamento ou se outros eventos são necessários. Não selecionar nem salvar eventos antes de cumprir as barreiras de diagnóstico.
