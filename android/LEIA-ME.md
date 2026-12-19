# Good Vibes para Android — versão de teste

O aplicativo é um WebView que abre o site público do Good Vibes. Requer Android 8.0 ou superior, conexão com a internet e o mesmo Firebase e contas do site. O conteúdo muda junto com o site. Não possui integração Steam nem recursos offline próprios.

O GitHub Actions gera um APK **debug**, assinado automaticamente com uma chave de teste: ele serve para instalação e testes, não é uma versão final segura para distribuição pública. Teste login, links, envio de arquivos, navegação, notificações, conexão e atualizações em aparelhos reais. Alguns recursos do navegador podem não funcionar no WebView, incluindo notificações push.

Para publicação, gere uma versão release com uma chave de assinatura privada controlada pelo responsável pelo app, mantida fora do repositório, e mantenha essa chave para futuras atualizações. Uma instalação release assinada com chave diferente não atualiza a debug diretamente; faça backup e desinstale a debug antes, se necessário. Revise o identificador de aplicativo, requisitos da plataforma de distribuição e as permissões antes de publicar.
