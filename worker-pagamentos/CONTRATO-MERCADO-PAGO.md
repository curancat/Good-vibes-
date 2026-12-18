# Checkout Pro Orders — pontos bloqueantes para integração

Revisão da documentação, não de uma conta ou transação real. A loja segue desativada e o laboratório não é publicável.

- [Criar Order no Checkout Pro](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/create-order?scope=prod) descreve `type=online`, `processing_mode=manual`, total e itens, e retorno de `checkout_url`. A forma atual de criação foi baseada nessa documentação; ainda não foi testada na API.
- [Consultar Order](https://www.mercadopago.com.br/developers/en/reference/online-payments/checkout-pro/get-order/get) mostra `currency`, `user_id` e outros campos, mas o exemplo não demonstra `live_mode`. O verificador atual exige `provider.live_mode === false` e, portanto, **rejeitará a resposta se esse campo não estiver presente**. Não remover a exigência ou inferir o ambiente do prefixo do token: primeiro estabelecer uma verificação confiável com a documentação e respostas do ambiente isolado, revisar o código e adicionar testes.
- [Notificações Checkout Pro Orders](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/notifications?scope=prod) exemplificam `data.id` e `type` na URL e `live_mode` no corpo. O código atualmente usa a assinatura e consulta a Order; o campo do corpo não pode ser presumido autenticado somente por constar na notificação. Validar o contrato real e a assinatura antes de utilizá-lo para qualquer decisão.
- [Teste Pix de Checkout API Orders](https://www.mercadopago.com.br/developers/pt/docs/checkout-api-orders/integration-test/pix) descreve uma requisição de Checkout **Transparente** com processamento automático; não é prova de que o mesmo procedimento funcione no fluxo **Checkout Pro** com processamento manual. Verificar o procedimento próprio de Pix no Checkout Pro junto à documentação ou suporte antes de prometer teste de ponta a ponta.
- [Referência GET Order](https://www.mercadopago.com.br/developers/en/reference/online-payments/checkout-pro/get-order/get) e páginas de integração apresentam orientações de teste potencialmente diferentes. Confirmar na aplicação, sem arriscar dinheiro real, quais credenciais e contas são apropriadas; não confiar apenas no formato do token.

Nenhum segredo deve ser colocado nesta documentação, no Git, no navegador ou em chat. Persistir o ID da Order do provedor, tratar respostas perdidas, integração de app, revogação, controle de abuso, reembolsos, notificações perdidas e IAM continuam pendentes antes de abrir vendas.

## Resultado adicional da pesquisa sobre Pix

A [documentação do Checkout Pro com Preferences](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/integration-test/test-purchases) descreve Pix como método offline cujo teste bem-sucedido permanece pendente. Ela não demonstra a aprovação de Pix no Checkout Pro **com Orders**, portanto não comprova que o teste integral solicitado seja possível nesse fluxo. Já o procedimento com `payer.first_name=APRO` citado acima pertence ao Checkout Transparente. Não trocar de produto ou supor que uma transação pendente foi aprovada.

### Perguntas para o suporte do Mercado Pago

> Estou integrando Checkout Pro no Brasil com a API Orders para vender itens digitais com Pix. Como posso simular, sem movimentar dinheiro real, todo o fluxo de Pix desde a criação da Order até o estado aprovado/creditado e o envio de webhook? Há um procedimento específico para Checkout Pro Orders ou o teste de Pix termina pendente? Em caso de limitação, qual é a forma recomendada de validar a confirmação e a concessão automática antes da produção?
>
> Além disso, a consulta `GET /v1/orders/{id}` sempre fornece algum campo confiável para distinguir Order de teste e produção? A documentação de notificação mostra `live_mode` no corpo, mas o exemplo de consulta de Order não o mostra. Qual verificação é recomendada para não conceder um produto de produção a partir de uma Order de teste?

Não incluir Access Token, chaves, dados pessoais, URLs com parâmetros sensíveis ou senhas na mensagem. Uma resposta do suporte não substitui a revisão e os testes em ambiente isolado.

## Orientação trazida pelo usuário

A orientação recebida descreve a criação direta de Order Pix com `payer.first_name=APRO`, posterior consulta e validação do webhook. Ela coincide com a documentação vinculada de **Checkout Transparente**: a resposta ilustrada para aquele procedimento usa `processing_mode=automatic`. A integração Good Vibes, por enquanto, cria **Checkout Pro** em modo `manual`; a requisição direta não exercita a criação de `checkout_url` nem a interação do comprador nesse checkout. Portanto pode ajudar numa investigação separada, mas não comprova o fluxo completo do produto escolhido. Foi adicionado um teste garantindo que uma Order automática não seja considerada uma Order Pro manual.

A orientação também sugere verificar `live_mode` e `application_id` na Order. A forma, presença e confiabilidade desses campos na resposta específica precisam ser comprovadas com documentação aplicável ou dados de teste devidamente protegidos. O código experimental agora exige que `integration_data.application_id` da Order consultada corresponda ao identificador esperado, além de verificar `live_mode`, vendedor, referência, moeda, valor e modo. A referência GET documenta esse campo, mas a disponibilidade e o formato em uma resposta real ainda não foram confirmados; ausência ou divergência bloqueia a concessão. Não iniciar requisições enquanto o ambiente de teste e as credenciais não estiverem configurados e revisados; não compartilhar credenciais no chat.
