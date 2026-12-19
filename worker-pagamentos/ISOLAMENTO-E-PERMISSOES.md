# Revisão de isolamento — loja ainda indisponível

## Situação

O Worker publicado não recebe pagamento. A montagem de laboratório aceita apenas projeto com prefixo `demo-`, identidade sintética `service@<projeto>.iam.gserviceaccount.com` e valores com prefixo `simulado-`; seus testes injetam uma rede falsa. Essas travas previnem uso acidental, **não provam que um projeto chamado demo é seguro** e não autorizam publicação ou uso de credenciais reais.

## Antes de um ambiente de teste conectado

1. Criar ou selecionar **um projeto Firebase/Google Cloud separado do banco e das contas reais**. Confirmar projeto, banco, contas e faturamento; não apontar o protótipo ao projeto do app em produção.
2. Usar conta de serviço dedicada ao teste, sem funções de proprietário ou editor. Planejar a menor permissão possível. **Autorização de serviço usa IAM e ignora regras do Firestore**; uma função que permita escrita no banco pode afetar coleções além da loja. Não presumir proteção por coleção com regras de cliente. Isolar o banco/projeto e avaliar permissões efetivas antes de autorizar.
3. Avaliar alternativa de federação de identidade sem chaves duradouras. Se uma chave for inevitável e a política permitir, protegê-la como segredo no servidor, limitar acesso administrativo, planejar rotação e exclusão. Nunca incluir chave no app, no Git, nos logs ou em chat. Não criar chave até a implementação e revisão estarem prontas.
4. Separar Worker, variáveis, webhook e credenciais de teste dos de produção; não fornecer credenciais de produção ao teste. Checar o comportamento real das credenciais de teste e `live_mode` no Checkout Pro Orders antes de criar pedidos. A simples presença de um prefixo não é garantia de ambiente.
5. Confirmar validação de token, revogação/usuário desativado, autorização, limites de taxa e tamanho de requisição, origens permitidas e tratamento de erros antes de expor qualquer rota. A verificação atual de assinatura de ID token não consulta revogação ou usuário desativado.
6. Confirmar no ambiente de teste os formatos reais da Order e dos webhooks, validação de assinatura, vendedor, ambiente, valor, moeda, estado efetivo, eventos duplicados e reembolsos, inclusive parciais. A confirmação atual falha fechada se os campos exigidos não existirem.
7. Testar falha no Google ou Mercado Pago, resposta perdida, concorrência, retentativas, notificações fora de ordem e rotina de reconciliação. A suspensão em revisão não é uma política completa de reembolso.
8. Conferir permissões das regras com o emulador e revisar efeitos de regras sobrepostas. Os testes existentes cobrem cenários da loja, não toda a aplicação. Não publicar regras sem revisar também o restante.
9. Definir política de reembolso, atendimento, privacidade, monitoramento e proteção de dados; confirmar licença individual de todas as faixas. Os MP3 públicos no site/repositório não são conteúdo exclusivo nem protegidos contra download.

## Limites dos testes atuais

Os testes simulados e os testes no emulador não provam permissões IAM, configuração de serviços reais, pagamento Pix, notificações reais ou liberação persistente no app. Ainda não existe rota pública nem interface de compra ativa. Segredos de produção não são necessários agora.

## Bloqueio de compatibilidade da consulta de sessão

A composição de laboratório usa `accounts:lookup` com ID token e exige explicitamente `disabled: false` e `validSince` numérico em texto. Um [exemplo público de resposta real relatado no repositório FirebaseUI](https://github.com/firebase/firebaseui-web/issues/868) contém `validSince`, mas omite `disabled` para a conta mostrada. Isso é evidência de que a suposição atual pode bloquear contas legítimas; **não é prova suficiente de que omissão sempre signifique conta ativa**, nem estabelece o formato ou permissões de qualquer chamada administrativa. Atualmente o laboratório falha fechado (503) quando campos essenciais estão ausentes.

Antes de ligar as rotas ou aceitar pagamentos, confirmar com a documentação e testes autorizados em um projeto separado: resposta para conta ativa nova e antiga, desativada, excluída e com sessões revogadas, incluindo campos omitidos e falhas de cota/rede. Comparar comportamento com Firebase Admin SDK `verifyIdToken(token, true)`, investigar se consulta administrativa autenticada é necessária e definir IAM mínimo. Registrar apenas formatos e resultados sanitizados, sem ID tokens, e-mails ou outros dados de conta. Não relaxar a verificação com base no exemplo acima; manter produção desligada até revisão e testes reais.

### Observação relatada em teste real (projeto separado)

O usuário testou duas contas fictícias ativas no projeto separado e relatou `disabled: false` e `validSince` presente em texto numérico em ambas. Após desativá-las, relatou `USER_DISABLED` com HTTP 400 para ambas na consulta com o mesmo token. Apenas o resumo sanitizado foi compartilhado; não foram compartilhados nem verificados tokens, contas ou respostas completas. O Worker experimental não foi executado contra o Firebase real. A implementação experimental trata especificamente essa resposta 400 como sessão inválida e mantém demais falhas fechadas. Os casos de conta antiga, campo omitido, exclusão, revogação, cotas e comparação com Admin SDK continuam pendentes; não generalizar esses dois resultados.

Em teste posterior, o usuário relatou revogação bem-sucedida pelo Firebase Admin SDK em uma conta fictícia e, em seguida, `TOKEN_EXPIRED` com HTTP 400 na página de diagnóstico aberta anteriormente. O laboratório trata esse código específico como sessão inválida; respostas inesperadas continuam falhando fechadas. O teste observou o endpoint de conta diretamente no navegador; a resposta é compatível com revogação, mas TOKEN_EXPIRED também pode indicar expiração natural. O teste não executou o Worker experimental contra o Firebase nem prova todos os cenários de revogação.

Em teste relatado pelo usuário, `tools/testar-sessao-real.mjs` executado no Cloud Shell para uma conta fictícia ativa retornou `verificacao_aprovada`, após validação local de assinatura e consulta ao Firebase do projeto de teste. O resultado foi informado pelo usuário; não recebemos nem armazenamos token ou resposta da conta. Esse teste não implantou o Worker e não verificou conta desativada, sessão revogada, Firestore, Mercado Pago ou Pix através do Worker. O teste anterior de revogação foi feito pela página de diagnóstico, separadamente.

Em novo teste real relatado pelo usuário no projeto separado, o verificador experimental rodando no Cloud Shell retornou `verificacao_aprovada` para a conta ativa. Após revogação indicada como bem-sucedida pelo Admin SDK para a mesma conta fictícia, uma segunda consulta da mesma sessão retornou `sessao_invalida`. O resultado é compatível com revogação, mas essa classificação também inclui expiração e outros casos de token inválido; o teste não distingue essas causas. Ele valida o módulo localmente com Firebase real, não comprova implantação, segurança completa, Mercado Pago, Pix ou Firestore real.
