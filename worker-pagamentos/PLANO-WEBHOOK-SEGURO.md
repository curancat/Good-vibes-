# Webhook: bloqueios e plano de validação

**Situação: não autorizado para implantação.** O diagnóstico é separado da loja e retorna HTTP 200 sem processar a Order. Não direcionar notificações produtivas a ele. A compra permanece desativada. Este plano não constitui prova de isolamento ou instrução para alterar o painel agora.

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

O teste de repetição em `tests/worker-webhook-diagnostico.test.mjs` registra deliberadamente o comportamento inseguro atual, não uma aprovação de replay. Caso seja implementada uma proteção, atualizar o teste e justificar sua política, sem fazer o diagnóstico reconhecer eventos de produção.
