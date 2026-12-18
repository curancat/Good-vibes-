# Pedidos manuais via Pix e WhatsApp — preparação

A pedido do responsável, o fluxo pretendido é venda manual: seleção, indicação da chave Pix, contato pelo WhatsApp e concessão somente após conferência pelo responsável. O número foi autorizado para exibição pública pelo responsável. O site e o protótipo ainda não abrem pedidos nem liberam compras; **não anunciar venda ou receber pagamento antes de implementar e testar o ciclo completo**.

## Fluxo previsto

1. Comprador autenticado escolhe exatamente um signo para tema (R$ 3) ou tema com trilha (R$ 4), ou de 3 a 7 signos com trilhas (R$ 10). Mostrar que o pedido é manual, que a prévia não é compra e que não há concessão imediata.
2. Mostrar a chave Pix e orientar o comprador a verificar o destinatário no aplicativo do próprio banco. O site não confirma o pagamento e não deve receber senhas ou dados bancários.
3. Gerar uma mensagem de WhatsApp com produto, signos, valor, identificador do pedido e UID da conta logada, somente após deixar claro que esses dados serão compartilhados com WhatsApp e vendedor. O texto é editável e **não prova identidade, preço, status ou pagamento**. O `wa.me` abre conversa, não anexa arquivo automaticamente; quem quiser envia comprovante diretamente no WhatsApp. Não recolher comprovante ou documentos em servidor sem projeto e política apropriados.
4. O responsável confere no próprio extrato que o Pix entrou, o destinatário e valor corretos, e evita reutilização de uma mesma transferência. Imagem de comprovante ou alegação de pagamento não basta por si só. O vendedor deve confirmar com segurança qual conta autenticada receberá os direitos; UID escrito em mensagem não prova controle. Não solicitar senhas, tokens de login ou documentos desnecessários.
5. Somente um operador autorizado concede os itens à conta correta, com idempotência, direitos persistentes, histórico, prevenção de duplicação de transferência e procedimento de reversão. Regras Firestore impedem escrita de concessões por clientes, mas permissões reais/IAM e regras publicadas exigem verificação. Contas de serviço ignoram regras. Não usar o módulo de confirmação Mercado Pago para fingir um ID de Order ou pagamento.
6. App deve ler direitos da conta e oferecer ativação persistente de tema/trilha adquiridos sem alterar funções; prévias locais continuam separadas. Testar troca de conta, duplicatas, pacote, falha de gravação, reembolso, revogação e persistência. Definir atendimento e privacidade.

## Estado da implementação

`js/loja-pedido-manual-experimental.mjs` apenas calcula preços e constrói mensagem/link; não verifica autenticação, gera ID, salva pedidos, envia mensagem, comprova pagamento ou concede direitos. Ainda não é importado pelo aplicativo. `tests/loja-pedido-manual.test.mjs` usa dados fictícios. É necessário implementar e revisar identificação confiável da conta, concessão exclusiva do operador e integração de direitos antes de abrir a venda. Dados privados, credenciais e comprovantes não devem ser adicionados ao repositório.

`worker-pagamentos/concessao-manual-experimental.mjs` é um segundo protótipo isolado que exige autorização injetada, recalcula o plano de direitos e delega a gravação a uma operação atômica. Os testes usam apenas um armazenamento falso: **não existem ainda autorizador real, operação atômica de concessão manual, validação de transferência, deduplicação real nem trilha de auditoria**. A referência fictícia de teste não define o formato real nem basta para evitar duplicidade. Nenhuma dessas funções pode ser chamada diretamente pelo cliente.
