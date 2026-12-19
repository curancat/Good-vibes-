# Loja Good Vibes — situação e orientações

## Situação atual

A pedido do responsável, a partir da versão **12.5.7** foram removidas da interface as prévias de Zodíaco, carrinho, preços de gold e materiais e administração. A economia fictícia e os aplicativos normais continuam no jogo. Não há cobrança nem entrega de itens pela interface removida.

A remoção está no código desta versão; a disponibilização depende da publicação do site e da atualização dos clientes. Versões antigas e caches podem continuar exibindo as prévias. O Worker publicado anteriormente não é alterado por esta mudança no repositório; sua rota de cotação era apenas simulada, sem cobrança. Código experimental e histórico permanecem no repositório, sem conexão ao aplicativo. Não anunciar nem solicitar pagamentos por esses experimentos.

As regras versionadas permitem ao cliente escrever saldos e inventário; isso não é corrigido pela retirada das telas. Não trocar regras do Firebase sem um plano de migração e testes apropriados.

## Antes da venda oficial

O desenvolvimento ainda precisa migrar e testar os caminhos de alteração de gold/inventário, incluindo Mercado, trabalho, coleta, Arena, fazenda e mecânicas especiais, e impedir que versões antigas gravem valores arbitrários. A entrega precisa ser integrada a um backend autenticado, com catálogo confiável, autorização do operador no servidor, operação atômica, recibo, proteção contra repetição e histórico. A interface deverá criar pedido e mensagem específicos; Pix precisa ser conferido no banco pelo responsável antes da entrega manual. Comprovante, mensagem e código de conta não são prova suficiente de pagamento ou titularidade.

Depois que o código e os testes estiverem prontos, serão necessários testes de ponta a ponta em ambiente separado, revisão das regras efetivamente publicadas e das permissões de serviço, backup e plano de recuperação, além da implantação acompanhada pelo responsável. **Não publique regras restritivas ou rotas de venda agora:** isso pode quebrar funções existentes ou expor contas. Quando houver uma versão validada e for necessário acesso, as instruções específicas serão fornecidas; nunca envie credenciais na conversa.
