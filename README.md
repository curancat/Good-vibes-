# Good Vibes 🌊 — O Refúgio

Uma rede social privada entre amigos, agora com cara de **tela inicial de telefone**: cada menu é um aplicativo. Feita em HTML/CSS/JS puro (sem build), com Firebase (Auth + Firestore), instalável como **PWA** no celular.

## ⏱️ v11.0.0 — O Relógio de Bolso, refeito do zero (etapa 7 de 7: Mecanismo)

> **v11.0.0** — O Relógio foi redesenhado por entrevista, uma hora por vez, e os 12 mecanismos da v10 saíram do app. A **etapa 1** trouxe a base: o item único, a forja por código, o registro de unicidade, o mostrador, a energia e a idade. A **etapa 2** ligou as primeiras horas que mexem em outra conta: **2h Olhos em você**, **7h Pirataria** e **11h Comunicação**. A **etapa 3** ligou as que movem coisas entre contas: **8h Teletransporte** e **5h Pausa**. A **etapa 4** liga as marcas: **3h Repassar** e **10h Réplica**. A **etapa 5** liga as que enganam: **4h Chantagem** e **6h Ilusão**. A **etapa 6** liga a **1h Impostor**, a marca temporal. A **etapa 7** fecha o mostrador com a **9h Mecanismo**: as doze horas estão prontas. O desenho completo está em [`docs/relogio-v11.md`](docs/relogio-v11.md).

**O que é o Relógio agora**

- **Item único.** Existe um só Relógio de Bolso. Quem está no registro de unicidade (coleção `oblivion_weapons`) como portador abre o app **Relógio** na tela inicial; mais ninguém.
- **Forja pelo dono.** Em *Ajustes → Relógio de Bolso*, o dono digita o código secreto. O aparelho manda só o resumo (SHA-256) do código; quem confere é a regra do Firestore. O código não fica no app nem no banco.
- **Mostrador.** Arraste o ponteiro dos **minutos** até a hora e solte: abre o aviso, e a hora só é usada quando você confirma. Os **segundos** mostram o ano passando; as **horas**, a energia gasta.
- **Energia: 10 pontos, +10 por hora** (+1 a cada 6 min). Cada hora tem o seu custo.
- **Idade: começa aos 20 e sobe 1 ano por minuto — só com o app aberto.** Com o app fechado ou a aba escondida, congela. A **12h (Rejuvenescer)** é grátis e baixa 8 anos (mínimo 20).
- **Aos 60, o portador perde tudo o que é do Relógio:** posts, gold, itens do Baú, o Relógio e os poderes. Perfil, cosméticos e o resto da conta ficam. O Relógio fica **guardado** até uma nova forja.
- **Passar adiante.** Só pelo app Relógio → *Presentear* (o Mercado e o presente comum recusam o Relógio). Quem recebe começa aos 20 anos, com a energia cheia.
- **Guardar.** No app Relógio → *Guardar o Relógio*: o portador abre mão dele sem entregar a ninguém. Perde o app e os poderes, **a conta continua como está**, e quem tiver o código do dono forja de novo (começando aos 20 anos, com a energia cheia).

**As 12 horas**

| Hora | Poder | Custo | Em quem | Como termina |
|---|---|---|---|---|
| 1h | **Impostor** — marca temporal | 6 | uma pessoa | o portador consome a marca |
| 2h | **Olhos em você** — lê tudo de alguém por 2 h | 2 | uma pessoa | o portador encerra |
| 3h | **Repassar** — empresta uma hora a alguém | 4 | uma pessoa | o portador desfaz, ou ela se quebra |
| 4h | **Chantagem** — ultimato anônimo | 3 | uma pessoa | pagar antes do prazo |
| 5h | **Pausa** — 5 min congelando o app de todos | 6 | todos, menos o portador | acaba sozinha |
| 6h | **Ilusão** — app falso de alguém | 3 | uma pessoa (todos veem) | o portador desfaz, ou quebra sozinha |
| 7h | **Pirataria** — copia até 3 itens do baú | 3 | uma pessoa | não tem volta |
| 8h | **Teletransporte** — move itens, gold, posts e mensagens | 5 | origem e destino | não tem volta |
| 9h | **Mecanismo** — máquinas com itens emprestados, por 6 h | 5 | todos | acaba sozinha |
| 10h | **Réplica** — anula e guarda o último poder sofrido | 4 | o portador | acaba sozinha |
| 11h | **Comunicação** — espaço reservado com alguém | 1 | uma pessoa | o portador desfaz |
| 12h | **Rejuvenescer** — baixa 8 anos | 0 | o portador | não tem volta |

Nesta versão funcionam **as doze horas**.

**Etapa 2 — o que entrou**

- **2h · Olhos em você** (2 de energia). Escolha a pessoa e, se quiser, alguém para olhar junto com você. Por **2 h** vocês dois leem gold, baú, posts, extrato e mensagens (global, de grupo e privadas) dela. Ela não recebe aviso nenhum. O olhar some sozinho quando o tempo acaba, e o portador pode encerrar antes.
- **7h · Pirataria** (3 de energia). Copia para o seu baú **até 3 itens** do baú da pessoa, na quantidade que você escolher (sem passar do que ela tem). Item único não se copia — o Relógio não tem cópia. Ela não sabe, e não tem volta.
- **11h · Comunicação** (1 de energia). Abre um **espaço reservado** entre você e a pessoa. Ela vê um recado na tela inicial e responde ali mesmo, sem saber quem escreveu. Ninguém mais lê. Quando o portador desfaz, o espaço some para os dois.

Os posts e as mensagens da pessoa são lidos dos mais novos para os mais velhos. Se o projeto ainda não tiver o índice composto (`userId` + `timestamp`) dessas coleções, o app lê em páginas e ordena no próprio aparelho (até 2.500 linhas por lista), então o Olhos funciona de qualquer jeito.

**Etapa 3 — o que entrou**

- **8h · Teletransporte** (5 de energia). Escolha a conta de origem e a de destino (você ou um terceiro) e marque o que levar: gold, itens do baú (a quantidade que quiser), posts e mensagens (global, de grupo e privadas). O que for escolhido **muda de autor e some da origem**; comentários e curtidas vão junto com o post, e a mensagem privada vai para a conversa entre o destino e o outro lado. Item único não se move — o Relógio não tem cópia. Ninguém fica sabendo, e não tem volta.
- **5h · Pausa** (6 de energia). Por **5 min** o app congela para todo mundo, menos para você: os outros veem uma tela de pausa (sem saber quem foi) e o banco recusa as escritas deles nesse intervalo. Enquanto isso, você transfere gold e itens entre quaisquer contas em *Ativos agora → Transferir*. Quando a pausa acaba, os tempos de cada um (trabalho, coleta, plantações, fornalha, renda e efeitos) continuam de onde pararam — inclusive para quem estava com o app fechado. O **prazo de um ultimato** (4h) também congela: quem está congelado não perde tempo de pagamento, e o vazamento só sai no prazo congelado.

**Etapa 4 — o que entrou**

- **3h · Repassar** (4 de energia). Escolha a pessoa e a hora que quer deixar com ela (hoje: 2h, 4h, 6h, 7h, 8h, 9h, 10h e 11h; a 1h, a 3h, a 5h e a 12h não se repassam). Ela vê um recado na tela inicial e usa a hora por conta própria, gastando a **energia dela** (10, +1 a cada 6 min) — o Relógio não sai da sua conta e ela não vê as outras horas. Você desfaz quando quiser. E quem não tem marca, olhando junto com você pelo **Olhos em você**, descobre a marca e a quebra respondendo a um enigma sobre o baú da pessoa (qual é o último item).
- **10h · Réplica** (4 de energia). Por **1 h**, o último poder usado contra você é anulado e fica guardado com você, para usar uma vez **de graça** (uma cópia por vez). Quem tentou o poder não gasta energia e vê o aviso. A Réplica vale contra todos os poderes que miram você, inclusive a Pausa.

**Etapa 5 — o que entrou**

- **4h · Chantagem** (3 de energia). Escolha a pessoa, o **preço em gold** e o **prazo** (de 5 minutos a 24 horas) e mande um **ultimato anônimo**: ela vê o recado na tela inicial, sem saber quem mandou. Se pagar dentro do prazo, o gold sai da conta dela na hora e chega na sua — está resolvido. Se não pagar, é publicado no feed em nome do **Relógio de Bolso** (nunca no seu): mensagens (inclusive as privadas), extrato, posts e o conteúdo do baú e do gold. Você só desfaz cancelando antes do prazo. Um ultimato por pessoa. Se a pessoa estiver congelada por uma **Pausa** (5h), o prazo congela junto e depois continua de onde parou.
- **6h · Ilusão** (3 de energia). Escolha a pessoa e monte o **app falso** dela: nome, foto, gold, baú (quais itens e quantos), até 5 posts e até 5 mensagens. **Todos veem**, inclusive ela: no feed e no perfil aparecem o nome, a foto, os posts e uma vitrine de gold e baú falsos; só ela vê o app falso inteiro, com as mensagens. Não tem prazo: dura até você desfazer ou até ela **tentar usar algo** que a ilusão mostra — aí a ilusão se desfaz sozinha. Uma ilusão por pessoa.

**Etapa 6 — o que entrou**

- **1h · Impostor** (6 de energia). Escolha a pessoa e abra uma **marca temporal**: a partir dali, o app inteiro anota o estado em que cada documento estava. Enquanto a marca existe, a pessoa marcada escolhe **de quem se passar** — os posts, comentários e mensagens que ela publicar saem com o nome e a foto da outra. **Quem abriu a marca também pode**: o cartão da marca na tela inicial dele traz a mesma lista, e a escolha fica guardada na própria conta (não precisa de regra nova no banco). Você não pode se rejuvenecer enquanto a marca está aberta, e só você pode **consumir** a marca: o app inteiro volta ao momento da abertura, inclusive o que outras pessoas fizeram (posts, comentários, mensagens, gold, itens, extrato, presentes, mercado, trabalhos, empréstimos, partidas, recados e os poderes que atingiram alguém). Só é desfeito o que foi criado ou alterado no intervalo, e **contas novas não são apagadas**. O Relógio em si não volta: a idade e a energia continuam como estão. Ao consumir, o aviso diz quantos documentos voltaram ao que eram — ou que nada tinha mudado no intervalo. Uma marca por vez. Depois de consumir, o prazo para terminar de voltar é de 30 minutos; se sobrar algo, dá para retomar. Se você entregar o Relógio (ou perdê-lo aos 60) com a marca aberta, ela é cancelada e o que mudou fica.

**Etapa 7 — o que entrou**

- **9h · Mecanismo** (5 de energia). Por **6 h**, você monta **máquinas** com itens emprestados dos baús de todo mundo, junto com os seus — **os itens não saem dos baús** (o aviso lista o que há nos baús, sem os itens únicos). Cada item emprestado dá à máquina **uma ação** (até 12 por máquina, até 3 máquinas por pessoa), e a máquina repete o programa a cada minuto ou mais. Ações: trabalhar (respeitando o intervalo de cada serviço), coletar a renda, colher, plantar, regar, tirar do forno, comer um prato, publicar um post, mandar mensagem no chat e curtir o post mais recente. A máquina **age em seu nome, no seu aparelho**: só trabalha enquanto o seu app está aberto na tela, e some se o item sair do baú de quem emprestou. Quando acaba, as máquinas se desfazem e os itens continuam onde estavam. Quem recebeu a 9h emprestada (3h) também monta as suas; se o portador desfizer a marca, elas se desfazem junto. Montar confere o documento no banco (um aparelho que ainda não ouviu a máquina de outro não a apaga), e um ciclo que já estava rodando quando as máquinas se desfazem — Relógio entregue, marca temporal consumida — não acontece.

**Depois da etapa 7 — Guardar o Relógio**

No app Relógio, ao lado de *Presentear*, o botão **Guardar o Relógio** deixa o portador abrir mão dele sem entregar a ninguém e sem perder a conta: o registro de unicidade fica sem portador, os poderes em andamento se desfazem (olhos, espaços, pausa, horas emprestadas, Réplica, ultimatos, ilusões, máquinas; uma marca temporal aberta é cancelada e o que mudou nela fica), e quem tiver o código do dono forja o Relógio de novo, aos 20 anos e com a energia cheia. Não muda nada nas regras do banco: elas já deixavam o portador esvaziar o registro.

**Depois da etapa 7 — 1h: quem abre a marca também se passa por outra (v11.0.1)**

O dono testou a 1h e não viu nada acontecer: quem abria a marca não tinha como se passar por alguém, e o aviso de consumir não dizia se algo tinha voltado. Agora o cartão da marca na tela inicial de quem abriu traz a mesma lista da pessoa marcada (a escolha fica guardada na própria conta, **sem regra nova no banco**), um selo no topo mostra a marca aberta — para quem abriu e para quem a recebeu — em qualquer tela, comentários também saem com o nome e a foto de quem a pessoa se passa, e o aviso final diz quantos documentos voltaram ao que eram, ou que nada tinha mudado no intervalo. A conta de quem consumiu volta inteira ao que era (o que foi acrescentado no intervalo sai), menos a idade e a energia do Relógio. **As regras do banco não mudam.**

**Depois da etapa 7 — a Presilha, a segunda arma do Oblívio (v11.1.0)**

A **Presilha** 🧷 existe **uma só no mundo** e nasce na **Mesa de Trabalho**: duas barras de prata lado a lado e o cristal lapidado embaixo, à direita. Quem fica com ela abre o app **Presilha** na tela inicial. Quem tem uma arma não tem a outra: quem está com o Relógio não cria a Presilha, quem está com a Presilha não forja o Relógio, e a Presilha não é entregue a quem está com o Relógio.

- **Rastros.** Cada vez que alguém usa uma hora (o portador do Relógio ou quem a recebeu emprestada) o app deixa um **rastro**: a hora, quando começou, até quando vale e qual documento é o efeito. Quando a Presilha nasce, a magia que **já estava ativa no mundo** também vira rastro, com a idade que tinha: vale **1 + 1 por hora de idade** (até 5). Magia antiga que já tinha acabado não entra. Rastro não se apaga.
- **Fragmentos.** Quem está com a Presilha **coleta** os rastros e ganha fragmentos da hora correspondente. Com **3 fragmentos da mesma hora**, a hora fica **liberada de vez**.
- **Usar.** Uma hora liberada pode ser usada **como se fosse o portador** (1h, 2h, 4h, 5h, 6h, 7h, 8h, 9h, 10h e 11h): custa **1 fragmento**, não gasta a energia do Relógio e **não deixa rastro** (senão cada uso se pagaria). A 3h não se usa — a Presilha não empresta horas — e a 12h é a idade do próprio Relógio.
- **Desfazer.** A Presilha desfaz a magia em andamento de qualquer um (1h, 2h, 3h, 4h, 5h, 6h, 9h, 10h e 11h), por **1 fragmento** — inclusive a marca temporal aberta por outra pessoa: o app inteiro volta ao que era.
- **Passar adiante ou guardar.** Só pelo app Presilha → *Presentear* ou *Guardar a Presilha*. Guardada, o registro fica sem portador e quem montar a receita de novo fica com ela; os fragmentos e as horas liberadas vão junto.

**Regras do banco (`firestore.rules` v6.7.0) — publique no Console**

A forja, o app Relógio e as horas da etapa 2 só funcionam com as regras novas publicadas (Firebase Console → Firestore → Regras → colar o arquivo → Publicar). Sem isso, o registro não existe para o app e a forja avisa. A v6.1.0 acrescenta as coleções `oblivion_eyes`, `oblivion_channels` (com `messages`) e `oblivion_channel_keys`, e libera a leitura do extrato e das conversas privadas para quem está com um olhar aberto — só enquanto ele durar. A v6.2.0 acrescenta a coleção `oblivion_pause`, deixa o portador mover gold e itens entre contas e mudar o autor de posts e mensagens, e nega as escritas dos outros enquanto a pausa vale. A v6.3.0 acrescenta `oblivion_marks` (a hora emprestada e a energia da pessoa marcada — as regras só deixam a energia *diminuir* por escrita, para ninguém encher a própria) e `oblivion_replica` (a Réplica e a cópia guardada), e dá a quem tem marca os mesmos poderes do portador, só para a hora que recebeu. A v6.4.0 acrescenta `oblivion_blackmail` (o ultimato, sem dizer quem mandou), `oblivion_blackmail_keys` (quem mandou; só ele lê), `oblivion_illusion` (a parte pública da ilusão) e `oblivion_illusion_private` (a parte que só a pessoa lê). O gold pago fica em custódia no ultimato até quem mandou receber; depois do prazo, quem mandou pode ler o extrato e as conversas privadas da pessoa para publicar o vazamento. A v6.5.0 acrescenta `oblivion_impostor` (a marca, que todos leem), `oblivion_impostor_keys` (quem abriu; só ele lê) e `oblivion_impostor_log` (o diário da marca). Cada anotação do diário tem de bater com o documento vivo e diz a qual marca pertence, então ele só guarda estados que existiram de verdade; só o portador lê e apaga o diário. Enquanto a marca está sendo consumida, e por no máximo 35 minutos, o portador pode devolver qualquer documento ao estado anotado ou apagar o que foi criado no intervalo. A v6.5.1 faz o prazo do ultimato congelar durante a Pausa: só quem mandou empurra o prazo, no máximo a duração da pausa e uma vez por pausa. A v6.6.0 acrescenta `oblivion_machines` (as máquinas de cada pessoa): só quem tem a 9h escreve, no máximo 3 máquinas e por no máximo 6 h; a própria pessoa desmonta, e o portador desmonta as de quem usou a 9h emprestada. A v6.7.0 acrescenta a Presilha: a coleção `oblivion_trails` (só quem está com ela lê; cada rastro só é criado por quem tem a hora e se o efeito existe de verdade, com o mesmo fim; nunca é apagado) e o registro `oblivion_weapons/arma_presilha` (criado uma vez, com os 11 contadores de fragmentos zerados; só muda ao coletar um rastro, gastar um fragmento, presentear, guardar ou assumir). As regras que já existiam passam a aceitar quem está com a Presilha (`isClipHolder()`) para encerrar olhos, espaços e mensagens, pausa, marcas, ultimatos, ilusões, máquinas e a marca temporal, e as horas liberadas da Presilha contam como «quem tem a hora». Sem a v6.7.0 publicada, a Presilha não é criada e a Mesa avisa.

**Testes** — `tests/probe-v21.mjs` (novo, no lugar do `probe-v20`): dados puros, as doze horas das etapas 1 a 7 pelo app (a base e a forja; Olhos em você, Pirataria e Comunicação; Teletransporte e Pausa; Repassar e Réplica; Chantagem e Ilusão; o Impostor: abrir a marca, a personificação em posts, comentários e mensagens (a da pessoa marcada e a de quem abriu), o selo da marca, o diário, consumir (com o resumo do que voltou) e o cancelamento ao entregar o Relógio; e o Mecanismo: montar pelo aviso, o programa e o ciclo, o fim das 6 h, a 9h emprestada e a máquina criada durante a marca temporal), guardar o Relógio (a conta fica, os poderes em andamento se desfazem, quem tem o código forja de novo), as regras v6.6.0 em miniatura, a limpeza ao perder o Relógio e o prazo do ultimato congelando na Pausa; e a Presilha (sem as regras v6.7.0 ela não é criada; quem tem o Relógio não cria; o passado vira rastro; as regras v6.7.0 em miniatura; coletar e liberar horas; uso novo do portador; usar 2h, 9h, 11h, 6h e 5h; desfazer 11h, 5h, 3h, 6h, 9h, 2h e a marca temporal; presente, guardar e criar de novo na Mesa). `OBV_ONLY_CLIP=1 node tests/probe-v21.mjs` roda só a Presilha. Suíte inteira: **16/16**.

## ⏱️ v10.0.0 — O Relógio ataca de frente: os 12 mecanismos atingem outras contas

> **Superada pela v11.0.0.** Os mecanismos descritos abaixo saíram do app; o que vale agora está na seção v11, logo acima.

> **v10.0.0** — O Relógio de Bolso deixa de mexer só no que é do portador. **As 12 horas do mostrador agora também podem ser usadas em outra conta** — para ajudar, para atacar ou para causar caos. É uma arma de frente: usada errado, ou por quem não pensa, faz estrago de verdade.

**Os 12 efeitos coletivos (v10)** — em você ou em outra pessoa

| Hora | Mecanismo | Custo | Tipo | Em outra conta |
|---|---|---|---|---|
| 12h | **Fragmentado** | 0 / 3 / 4 / 6 | ajuda | **Dose calmante** (energia do Trabalho dela cheia), **Avançar um objeto** (plantações, fornalha e recargas de uma vez) e **Montar item** (ela ganha 1 item, 2 no nível II, 3 no III, sem gastar materiais). Rejuvenescer continua só em você. |
| 1h | **Retrasar** | 3 | caos | O **feed da pessoa anda de trás para frente** por 20 min. |
| 2h | **Sanguessuga** | 6 | ataque | **Suga 20% do ouro** da pessoa (até 1.000) e o ouro vai para você. Em você, continua sendo o **Retorno** ao ponto marcado. |
| 3h | **Alarme** | 4 | ajuda | A **próxima coleta dela rende o máximo**, sem depender dos toques (30 min). |
| 4h | **Acelerador** | 5 | ajuda | O **próximo trabalho dela rende em dobro**. |
| 5h | **Estase** | 3 | ataque | Os **avisos dela congelam** por 20 min: nada de badge, som ou notificação. |
| 6h | **Eco** | 5 | caos | O **último post dela é publicado de novo**, com o selo “⏱️ eco”. |
| 7h | **Âncora** | 4 | ajuda | A **Loja dela fica com desconto** por 20 min (40%, 50% ou 60% por nível). |
| 8h | **Desvio** | 2 | ataque | Por 10 min, **as mensagens do Chat dela saem com as palavras trocadas** (link de foto fica intacto). |
| 9h | **Fratura** | 5 | ataque | O **último post dela racha em dois e o original é apagado** — curtidas e comentários somem. |
| 10h | **Aurora** | 4 | ajuda | **+100% no ouro do trabalho dela** por 10 min (125% no nível II, 150% no III) — e você vê os rastros da conta. |
| 11h | **Crepúsculo** | 6 | ataque | **Penumbra por 20 min no app dela**: tela escura, relógio para trás, ícones e listas fora de ordem, rastros ocultos. |

**Como o golpe chega** — no aviso do mecanismo você escolhe **“Em quem”**: *Eu* ou outra pessoa. Contra outra conta, o Relógio manda um aviso (coleção `gifts`, tipo `oblivion`) e é o **aparelho da própria pessoa** que aplica o efeito na conta dela quando ela abre o app. O golpe fica esperando **até 6 h**; se ela não abrir o app nesse tempo, ele se desfaz. O mesmo mecanismo só acerta a mesma conta **uma vez por minuto**; a Sanguessuga tem **10 min de recarga** por conta. Aviso forjado é descartado: quem recebe confere se quem enviou **carrega o Relógio** (registro de unicidade ou baú).

**O que a pessoa atingida vê** — um aviso na hora, um cartão na tela inicial (“⏱️ O Relógio de Bolso te atingiu”, com os efeitos ativos e os últimos golpes) que pode ser dispensado, e o registro dos últimos 12 golpes na conta dela. Ela **não** precisa ter o Relógio: só sofre (ou aproveita) o efeito.

**Mais quebrados que na v9** — Retrasar, Estase e Âncora duram o dobro (20 min); o Desvio troca **todas** as mensagens por 10 min (antes, só a próxima); a Aurora dá +100% a +150% (antes, +50%); o Montar item dá até 3 itens; e a **Sanguessuga** é nova — tira ouro de outra conta.

**Usado errado** — perto dos 50 anos os mecanismos pagos começam a falhar por interferência. Se o golpe era contra outra pessoa, ele **ricocheteia e cai em quem disparou** (a Sanguessuga tira 20% do *seu* ouro; o Crepúsculo escurece o *seu* app). O centro do relógio não repete um golpe sozinho: com o alvo em outra conta, ele abre o aviso para confirmar. Golpe de ataque e de caos **não tem volta** — o aviso avisa antes de confirmar.

**Regras do Firestore** — **sem mudança** (segue a **v5.4.0**): o golpe viaja dentro do próprio aviso, e quem aplica é o dono da conta. O registro de unicidade `oblivion_weapons` continua dependendo de publicar as regras no Console.

**Testes** — `tests/probe-v12.mjs` (novo, no lugar do `probe-v11`): dados, mostrador, os 12 mecanismos em você, os 12 golpes em outra conta (com troca de usuário de verdade: Sanguessuga, Fratura, Eco, Crepúsculo, Estase, Desvio, Retrasar, Alarme, Acelerador, Âncora, Aurora e os três cacos do Fragmentado), golpe forjado, limites (6 h, 1 por minuto, Sanguessuga em recarga), ricochete, ferimentos, troca de mãos e unicidade. Suíte inteira: **16/16**.

## ⏱️ v9.0.0 — O Relógio quebra o tempo do app inteiro

> **Superada pela v10.0.0**: os 12 mecanismos agora também atingem outras contas, com efeitos mais fortes. O que vale hoje está na seção **v10.0.0** acima.

> **v9.0.0** — O Relógio de Bolso deixa de mexer só na Arena: **nenhum mecanismo fala de cartas**. Cada hora do mostrador agora bagunça uma parte do app — **posts, Chat, Avisos, Trabalho, Loja, coleta, a conta inteira e o app todo**.

**Os 12 mecanismos (v9)**

| Hora | Mecanismo | Custo | Onde mexe | O que faz |
|---|---|---|---|---|
| 12h | **Fragmentado** | 0 / 3 / 4 / 6 | o próprio relógio | **Rejuvenescer** (grátis, até 8 anos), **Dose calmante** (cura ferimentos e enche a energia do Trabalho), **Avançar um objeto** (plantações, fornalha ou recargas) e **Montar item** (sem gastar materiais) — igual à v8. |
| 1h | **Retrasar** | 3 | **Feed** | Desfaz a última mexida do Relógio nos seus posts (um **eco** é apagado; uma **fratura** some e o post volta inteiro) e, por 10 min, o **feed anda de trás para frente**. |
| 2h | **Retorno** | 6 | a conta | Volta ao ponto marcado: energia do Trabalho, recargas, fazenda, fornalha, despensa e buffs. Gold e baú não voltam — igual à v8. |
| 3h | **Alarme** | 4 | **Coleta** | A próxima coleta (30 min) rende o máximo, sem depender dos toques — igual à v8. |
| 4h | **Acelerador** | 5 | **Trabalho** | O seu **próximo trabalho rende em dobro**. |
| 5h | **Estase** | 3 | **Avisos** | Por 10 min, **nenhuma notificação chega**: nem badge, nem som, nem aviso do sistema. |
| 6h | **Eco** | 5 | **Feed** | O seu **último post é publicado de novo**, com o selo “⏱️ eco”. Todo mundo vê. |
| 7h | **Âncora** | 4 | **Loja** | Preços do passado: **30% de desconto na Loja** por 10 min (40% no nível II, 50% no III). Também marca o ponto do Retorno. |
| 8h | **Desvio** | 2 | **Chat** | A sua **próxima mensagem sai com as palavras trocadas** (uma palavra só vira de trás para frente; link de foto fica intacto). |
| 9h | **Fratura** | 5 | **Feed** | O seu **último post racha em dois** (no espaço mais perto do meio). O original é apagado; curtidas e comentários dele somem. |
| 10h | **Aurora** | 4 | Trabalho e Pessoas | +50% no ouro do trabalho por 10 min; em outra pessoa, envia a luz e revela os rastros — igual à v8. |
| 11h | **Crepúsculo** | 6 | **o app inteiro** | **Penumbra por 20 min**: tela escura, relógio da tela de bloqueio e da home andando para trás, ícones fora de ordem, listas embaralhadas (feed, mensagens, avisos, pessoas, mídia, baú, fazenda, cozinha, extrato) e seus rastros ocultos. |

**O que sai** — tudo que era tema de cartas: propostas de alteração, cópias em estase, âncoras de carta, ecos e fraturas de carta e o recuo. A caixa de propostas na Arena e o campo `oblivionInbox` saíram do app; estados da v8 são migrados sozinhos ao abrir o Relógio.

**Até onde vai o caos** — o Relógio só mexe no que é **seu**: seus posts, suas mensagens, sua conta e a sua tela. Post de outra pessoa nunca é alterado, e nada é apagado sem o seu “confirmar”. Na penumbra, as listas em que um toque gasta gold ou assume compromisso (Loja, Mercado, Trabalho, Obras, Freelas) e a Arena **não** são embaralhadas, para um toque não virar uma compra errada. Sem o item na mão, todos os efeitos param na hora.

**Regras do Firestore** — sem mudança (segue a **v5.4.0**): criar e apagar o próprio post já era permitido. O registro de unicidade `oblivion_weapons` continua dependendo de publicar as regras no Console.

**Testes** — `tests/probe-v11.mjs` (novo, no lugar do `probe-v10`): dados, mostrador, os 12 mecanismos pelo app inteiro (Fratura, Retrasar, Eco, Desvio, Estase, Acelerador, Âncora, Retorno, Aurora, Crepúsculo, Alarme, Fragmentado), ferimentos, troca de mãos e unicidade. Suíte inteira: **16/16**.

## ⏱️ v8.0.0 — Armas do Oblívio: o Relógio de Bolso

> **Superada pela v9.0.0**: os mecanismos de cartas (1h, 4h, 5h, 6h, 7h, 8h e 9h) saíram. O que vale hoje está na seção **v9.0.0** acima.

> **v8.0.0** — Nasce a primeira **Arma do Oblívio**: o **Relógio de Bolso**. É um **item único** — existe um só no mundo inteiro. Quem carrega o relógio abre, na tela inicial, o aplicativo **Relógio**; quem perde o item **perde o aplicativo e o domínio**. Os ciclos e as habilidades vão junto para o novo portador.

**Como o relógio funciona**
- **Ponteiro dos minutos** — você arrasta: escolhe uma das 12 funções (uma por hora). Arrastar **não executa nada**: a função só roda quando você confirma no aviso ou toca no **centro** do relógio.
- **Ponteiro das horas** — mostra a **energia** (12 pontos = 12 horas). Cada mecanismo pago gasta energia; quando a reserva zera, ela **renova** e o contador de **ciclos** sobe.
- **Ponteiro dos segundos** — gira sozinho, **1 volta por minuto real** (conta o tempo com o app fechado). Cada volta soma **1 ano** de idade; com **ferimentos**, soma **2 anos e cura 1 ferimento** (críticos primeiro). A idade vai de **26 a 50**: não morre aos 50, mas a partir dos 45 o relógio avisa que **algo ruim se aproxima** e os mecanismos pagos começam a falhar por interferência.
- **Rejuvenescer** (12h, grátis) tira até 8 anos de uma vez, sem passar dos 26, e **não zera o tempo da volta atual**.

**Os 12 mecanismos**

| Hora | Mecanismo | Custo | O que faz no Good Vibes |
|---|---|---|---|
| 12h | **Fragmentado** | 0 / 3 / 4 / 6 | O mecanismo que sustenta o relógio. Padrão: **Rejuvenescer** (grátis). Pode ser trocado por **Dose calmante** (cura os ferimentos e enche a energia do Trabalho), **Avançar um objeto** (plantações amadurecem, fornalha termina ou as recargas zeram) ou **Montar item** (1 item da Mesa de Trabalho sem gastar materiais — até 300 / 500 / 800 gold de valor, conforme o nível). |
| 1h | **Retrasar** | 5 | Desfaz a última alteração aprovada numa carta (se a carta não foi editada depois). De quebra, **recuo**: por 10 min ninguém altera suas cartas. |
| 2h | **Retorno** | 6 | Volta ao ponto marcado: energia, recargas de trabalho e coleta, fazenda, fornalha e despensa. Gold e baú não voltam. |
| 3h | **Alarme** | 4 | O relógio vira arma: a próxima coleta (30 min) **rende o máximo, sem depender dos toques**. |
| 4h | **Acelerador** | 5 | Prepara uma alteração para uma carta: **+1 poder**, **−1 custo**, **+1 poder e +1 custo** ou **trocar de categoria**. Carta sua: aplica na hora. Carta de outra pessoa: vira **proposta** e depende da aprovação do dono. |
| 5h | **Estase** | 3 | Guarda uma cópia temporal de uma carta (3 espaços). O original não muda. |
| 6h | **Eco** | 7 | Cria uma cópia da carta observada na sua coleção. O original fica intacto. |
| 7h | **Âncora** | 2 | Guarda uma versão exata de uma carta para consulta (3 espaços) e **marca o ponto de retorno** do Relógio. |
| 8h | **Desvio** | 5 | Pega uma cópia em estase, altera e propõe a mudança ao dono da carta (ou aplica, se a carta for sua). |
| 9h | **Fratura** | 6 | Cria uma variação da carta na sua coleção: outra categoria, outro traço, poder e custo deslocados. O original não muda. |
| 10h | **Aurora** | 4 | Ilumina você ou outra pessoa (**+50% no ouro do trabalho por 10 min**) e revela os **rastros** do alvo (saldo, baú, recargas, plantações, pratos). |
| 11h | **Crepúsculo** | 4 | Véu de penumbra por 20 min: seus rastros ficam ocultos para quem tentar iluminá-lo, e os ecos temporais do mundo aparecem destacados. |

**Ciclos, habilidades e custos**
- Cada **ciclo** completo (reserva de energia zerada e renovada) dá **1 ponto de habilidade** e **aprimora o relógio no geral**: **Reserva** (+1 de energia máxima), **Rejuvenescimento** (+2 anos por nível), **Estabilidade** (−6 p.p. de falha por nível), **Recuperação** (+1 ferimento curado por minuto), **Duração** (+20% nos efeitos temporários).
- A cada **2 ciclos** o custo de **todos** os mecanismos cai **1 ponto** (mínimo **2**). Cada mecanismo também evolui sozinho com o uso (4 usos → nível II, 12 → nível III), e cada nível tira mais 1 ponto do custo.
- **Ferimentos** vêm das derrotas na Arena (crítico quando havia aposta). A **Dose calmante** cura todos.

**Forjar, passar adiante e perder**
- **Forjar** (só o dono): **Ajustes → Armas do Oblívio**, código `oblivio`. A forja confere os baús de todo mundo e só cria o item se ele **não existir em lugar nenhum**.
- **Passar adiante**: vender no **Mercado** ou **Presentear** (dentro do app Relógio). Quem recebe fica com o item, com os ciclos e as habilidades; quem entregou perde o app e o domínio.
- **Unicidade no banco** (regras **v5.4.0**, publicação manual): a coleção `oblivion_weapons` guarda **um documento por arma**. Criar é a forja e só passa se a arma ainda não existir; só o portador atual pode passar o registro adiante. **O app funciona sem publicar** (a forja confere os baús). Para "perder" a arma de vez, apague o documento no Console do Firebase.

**Nomes reais, menos fantasiosos** (o pedido: nada de "jogo da memória do refúgio")

| Tipo | Antes → agora |
|---|---|
| Minigames de preparo | Picar na Tábua → **Corte Rápido** · Ponto Perfeito → **Ponto Certo** · Receita de Cor → **Sequência** · Só Ingrediente Bom → **Pegue os Bons** · Equilíbrio do Chef → **Equilíbrio** · Memória do Sabor → **Jogo da Memória** · Fatiar Fino → **Corte no Risco** · No Ponto da Panela → **Encher até a Marca** · Reflexo de Fogão → **Reflexo** · Bater No Ritmo → **Ritmo** |
| Materiais | Folha Dourada → **Folha Seca** · Essência de Fogo → **Enxofre** · Essência de Água → **Água Destilada** · Essência de Terra → **Húmus** · Essência de Ar → **Gás Hélio** · Lágrima de Lua → **Pedra da Lua** · Poeira de Estrela → **Irídio** · Coração de Vulcão → **Rocha Vulcânica** · Pena de Fênix → **Pena de Águia** · Lágrima de Sereia → **Madrepérola** · Cristal do Mar → **Sal-gema** · Gelo Eterno → **Gelo Seco** · Orvalho Dourado → **Pó de Ouro** · Mecha de Raio → **Fulgurito** · Cristal Rúnico → **Fluorita** · Fragmento Lunar → **Rocha Lunar** · Mel Nobre → **Mel de Laranjeira** · Essência Concentrada → **Extrato Concentrado** · Lingote Enfeitiçado → **Lingote de Titânio** |
| Artefatos | Rosário de Bronze → **Colar de Bronze** · Ídolo de Mármore → **Estátua de Mármore** · Coroa do Refúgio → **Coroa de Ouro** · Orbe Encantado → **Globo de Cristal** |
| Relíquias e núcleos | Orbe de Poder → **Amplificador** · Sifão de Sangue → **Frasco de Cura** · Eco Arcano → **Repetidor** · Escama de Aço → **Placa de Aço** · Núcleo Primordial → **Núcleo Duplo** |
| Construções | Feitiçaria → **Laboratório** · Torre do Farol → **Farol** · Mansão do Refúgio → **Mansão** · Trono do Refúgio → **Castelo** |
| Trabalhos | Freelancer do Refúgio → **Freelancer** · DJ do Refúgio → **DJ** · Lenda do Surf → **Surfista** · Açougueiro do Refúgio → **Açougueiro** · Churrasqueiro do Refúgio → **Churrasqueiro** · Laticínio da Ilha → **Laticínio** · Padeiro do Refúgio → **Padeiro** · Feirante da Ilha → **Feirante** |
| Pratos e telas | 11 pratos "… do Refúgio" perderam o sufixo (Torta de Queijo, Fricassê de Banana, Batata Recheada, Escondidinho de Morango, Coentro Recheado, Bacon Recheado, Abóbora Recheada, Purê de Mandioca, Empadão de Queijo, Risoto de Cebolinha, Ensopado de Arroz) · Cozinha do Refúgio → **Cozinha** · Banco do Refúgio → **Banco** · Artefatos do Refúgio → **Artefatos** · Arena do Refúgio → **Arena** · Árvore do Refúgio → **Árvore de Evolução** |

Os **ids** não mudaram: nada se perde no Firestore, e as regras, preços e efeitos continuam os mesmos.

**Testes** — `tests/probe-v10.mjs` (novo): regras puras do relógio, mostrador (arrastar seleciona, confirmar executa), Alarme na coleta, os 12 mecanismos, propostas na Arena, ferimentos, troca de mãos e unicidade. Suíte inteira: **17/17**.

## ⚖️ v7.1.0 — Tetos dos efeitos: ninguém promete o que não entrega

> **v7.1.0** — **Cada um dos 30 efeitos de comida ganhou um TETO**: o máximo que a mecânica entrega. Nenhum prato passa do teto — e pratos do mesmo efeito **não somam além dele**, só estendem o tempo. As 200 receitas, os 30 efeitos e a Arena continuam exatamente como estão.
>
> **O problema que isso resolve**
> - A v7.0.0 deu valor e duração próprios aos 200 pratos, e alguns passaram do que o jogo realmente aplica:
>   - 🔥 *Forna Vapt-Vupt* ⭐⭐⭐: **81% mais rápido** no texto, mas o forno trava em 50% — o resto era promessa perdida
>   - 🚰 *Regador Fundo* ⭐⭐⭐: **30 💧** numa lata que comporta **8**
>   - 🌬️ *Fôlego Dobrado* ⭐⭐⭐: **294%** (quase 4× a recarga normal)
>   - 🏦 *Juros Baixos* ⭐⭐⭐: **8 p.p.** de desconto sobre 6% de juros
>   - 🔋 *Braço de Ferro* ⭐⭐⭐: **−17⚡** numa coleta que custa 20 (piso 5) — e dois pratos juntos já encostavam no piso
>   - 📖 *Olhar de Águia* / 🛠️ *Forja Impecável*: **76% / 65%** de chance — três pratos juntos viravam 100%
>
> **Como funciona**
> - **Teto por efeito** (`EFFECT_CAPS` em `js/kitchen-data.js`): vale para o prato e para a soma dos pratos ativos.
> - **Compressão em linha reta acima de 75% do teto**: o melhor prato ⭐⭐⭐ encosta no teto e os outros continuam distintos — por isso os **200 efeitos seguem únicos** (200 tuplas diferentes em ⭐, ⭐⭐ e ⭐⭐⭐, conferido por teste).
> - **Regador Fundo** é o caso especial: efeito instantâneo numa lata de 8 💧, então os 6 pratos ocupam casas inteiras — do mais fraco (1/2/3 💧) ao mais forte (6/7/8 💧).
> - **Na tela**: a lista de efeitos mostra o valor efetivo e um selo **“no teto”**; ao comer um prato de um efeito já no teto, o aviso diz que só estende o tempo; o cartão da receita mostra o efeito em ⭐⭐ e ⭐⭐⭐.
> - **Buffs antigos** (gravados antes desta versão, com valor acima do teto) são limitados na hora de usar e a descrição é recalculada — nada migra no Firestore.
> - **Correção de caminho**: *Fôlego Dobrado* usava conta fixa (×2) ao comer um prato de energia; agora usa a mesma conta da regeneração normal.
>
> **Tabela dos tetos** (antes → agora = maior valor ⭐⭐⭐; “comprimidos” = pratos com algum valor reduzido)

| Efeito | Área | Teto | Antes → agora | Comprimidos |
|---|---|---|---|---|
| 💼 Mão Lucrativa (`work_pay`) | Trabalho | 50% | 45% → **45%** | 0/7 |
| ⏱️ Ritmo de Trabalho (`work_cd`) | Trabalho | 50% | 50% → **50%** | 1/7 |
| 🎯 Faro de Empregador (`work_bonus`) | Trabalho | 50% | 62% → **50%** | 6/7 |
| 🍀 Pagamento Dobrado (`work_double`) | Trabalho | 40% | 35% → **35%** | 0/6 |
| 🧺 Mãos de Coleta (`gather_rolls`) | Coleta | 2 | 1 → **1** | 0/7 |
| 👟 Pés Leves (`gather_speed`) | Coleta | 50% | 52% → **50%** | 2/7 |
| 🍀 Faro Raro (`gather_luck`) | Coleta | 4 | 6 → **4** | 2/6 |
| 🔋 Braço de Ferro (`gather_stamina`) | Coleta | 12 | 17 → **12** | 4/7 |
| 🌱 Mão Verde (`farm_grow`) | Fazenda | 55% | 36% → **36%** | 0/7 |
| 🌾 Colheita Farta (`farm_yield`) | Fazenda | 2 | 2 → **2** | 0/7 |
| ⭐ Mão no Ponto (`farm_quality`) | Fazenda | 60% | 71% → **60%** | 5/6 |
| 🔨 Horta Econômica (`farm_cost`) | Fazenda | 40% | 42% → **40%** | 2/6 |
| 🚰 Regador Fundo (`farm_water`) | Fazenda | 8 | 30 → **8** | 6/6 |
| 🍳 Dose Dupla (`kitchen_crit`) | Cozinha | 50% | 47% → **47%** | 0/7 |
| 🔥 Forna Vapt-Vupt (`oven_speed`) | Cozinha | 40% | 81% → **40%** | 7/7 |
| 👨‍🍳 Toque de Chef (`kitchen_quality`) | Cozinha | 40% | 33% → **33%** | 0/7 |
| 🛒 Lábia de Feirante (`market_luck`) | Mercado | 50% | 67% → **50%** | 3/7 |
| 🤝 Preço de Amigo (`market_buy`) | Mercado | 30% | 18% → **18%** | 0/6 |
| 🎁 Presente Generoso (`gift_gold`) | Presentes | 50% | 46% → **46%** | 0/7 |
| 🏗️ Máquina de Obras (`construction_income`) | Obras | 50% | 52% → **50%** | 2/7 |
| 🧱 Tijolo Barato (`build_discount`) | Obras | 30% | 38% → **30%** | 7/7 |
| 🏦 Juros Baixos (`bank_interest`) | Banco | 5% | 8% → **5%** | 7/7 |
| 🕊️ Mãos Leves (`garnish_cut`) | Banco | 50% | 28% → **28%** | 0/6 |
| 🪙 Cliente VIP (`shop_discount`) | Loja | 30% | 21% → **21%** | 0/7 |
| 🛠️ Forja Impecável (`craft_double`) | Mesa de Trabalho | 40% | 65% → **40%** | 5/7 |
| ♻️ Desperdício Zero (`craft_refund`) | Mesa de Trabalho | 25% | 17% → **17%** | 0/6 |
| 📖 Olhar de Águia (`book_luck`) | Livro do Artesão | 45% | 76% → **45%** | 7/7 |
| ⚡ Café Reforçado (`stamina_refill`) | Energia | 100 | 75 → **75** | 0/7 |
| 🫁 Pulmão de Surf (`stamina_max`) | Energia | 50 | 64 → **50** | 3/6 |
| 🌬️ Fôlego Dobrado (`stamina_regen`) | Energia | 150% | 294% → **150%** | 6/6 |
>
> **O que não mudou** — as 200 receitas (ingredientes, preparo, tier), os 30 efeitos (nome, área, mecânica), a Arena e as **regras do Firestore** (buffs seguem em `users/{uid}`).
>
> **Prova** — `tests/probe-v9.mjs` (novo): 30 tetos, nenhum prato acima, 200 tuplas únicas por qualidade, qualidade nunca piora o efeito, e em jogo: 2× Braço de Ferro ⭐⭐⭐ → coleta custa 8⚡ (antes 5⚡), buffs antigos mostrando o valor efetivo, Regador Fundo na lata, Fôlego Dobrado rendendo 5⚡ em 40s. `tests/probe-v7.mjs` foi atualizado para a nova regra. Toda a suíte segue verde.

## ✨ v7.0.0 — 200 efeitos únicos: cada prato, o SEU efeito

> **v7.0.0** — **Cada um dos 200 pratos passou a ter seu próprio efeito**, e os efeitos agora alcançam **todas as áreas do Good Vibes — menos a Arena**. As 11 famílias compartilhadas (Mão Lucrativa, Galo do Refúgio…) foram aposentadas.
>
> **O que mudou na prática**
> - **30 mecânicas** distribuídas pelas áreas jogáveis, cada uma com hook de verdade no código (nada decorativo):
>   - 💼 **Trabalho**: pagamento +% (`work_pay`), recarga mais rápida (`work_cd`), chance de bônus maior (`work_bonus`), chance de pagar em dobro (`work_double`)
>   - ⛏️ **Coleta**: rolagens extras (`gather_rolls`), descanso mais rápido (`gather_speed`), peso de achados raros (`gather_luck`), custo de energia menor (`gather_stamina`)
>   - 🌱 **Fazenda**: crescimento mais rápido (`farm_grow`), colheita mais farta (`farm_yield`), chance de estrela a mais (`farm_quality`), canteiros mais baratos (`farm_cost`), água instantânea na lata (`farm_water`)
>   - 🍳 **Cozinha**: dose dobrada na fornalha (`kitchen_crit`), pratos assam mais rápido (`oven_speed`), +1 estrela no prato (`kitchen_quality`)
>   - 🛒 **Mercado**: vendas rendem +% (`market_luck`), comprar custa menos (`market_buy`)
>   - 🎁 **Presentes**: gold recebido vale +% (`gift_gold`)
>   - 🏗️ **Obras**: renda de construções +% (`construction_income`), construções mais baratas (`build_discount`)
>   - 🏦 **Banco**: juros de empréstimo menores (`bank_interest`), penhora reduzida (`garnish_cut`)
>   - 🪙 **Loja**: cosméticos mais baratos (`shop_discount`)
>   - 🛠️ **Mesa de Trabalho**: craft rende dose dobrada (`craft_double`), craft não gasta materiais (`craft_refund`)
>   - 📖 **Livro do Artesão**: forjar cataloga uma receita extra (`book_luck`)
>   - ⚡ **Energia**: restaura na hora (`stamina_refill`), energia máxima (`stamina_max`), recarga mais rápida (`stamina_regen`)
> - **Cada um dos 200 pratos tem valor e duração próprios**, sorteados de forma determinística e **verificados por teste: 200 tuplas únicas em cada qualidade** (⭐, ⭐⭐ e ⭐⭐⭐). Nome do efeito deriva do prato (ex.: *“Lucro da Ilha”*), 152 nomes distintos.
> - **Qualidade continua importando** (×0.75 / ×1.00 / ×1.35) e empilha com o próprio efeito de cada prato.
> - Tudo persistente onde já era: buffs continuam em `users/{uid}` — **regras do Firestore NÃO mudam**.
>
> **Decisões honestas de escopo**
> - **Inventário 🎒, Feed, Chat, Avisos, Mídia, Pessoas, Perfil, Regras e Ajustes não receberam efeitos**: são telas sem mecânica client-side para buffar (o Inventário é um visualizador; os sociais são tempo-real via Firestore/PIX). Efeitos aí seriam maquiagem, não mecânica.
> - **Arena ⚔️ intocada**, como pedido.
> - **Balanceamento fino**: números de partida são deliberados (tier 1/2/3 ≈ ×1/×2/×3 de potência; duração proporcional); ajuste fino espera dados de jogadores reais.
> - Pratos antigos na despensa continuam válidos — o efeito é recalculado na hora de comer, agora pela tabela única.
>
> **Prova** — `tests/probe-v8.mjs` (novo): 200 efeitos únicos em ⭐/⭐⭐/⭐⭐⭐, 12 áreas com ≥1 mecânica viva, nomes próprios aplicados no eat→buff, e farm_grow/gather_stamina exercendo mecânicas de verdade em jogo. Toda a suíte segue verde.

## 🚰 v6.1.0 — Regador com limite + TODO ingrediente tem fonte

> **v6.1.0** — **Fechando as pendências da v6.0.0, até ficar completo.**
>
> **🚰 O Regador acabou — e agora tem limite**
> - A lata tem **8 💧** e cada rega gasta 1. Acabou: o botão **trava** com a dica de como repor
> - **Recarga só FORA da Fazenda**: qualquer **trabalho +2 💧** · coleta no **Rio & Praia +3 💧** (a lata enche na beira do mar)
> - A Fazenda mostra a lata com barra e aviso; progresso salvo na sua conta (`wateringCan` no doc do usuário — **regras do Firestore NÃO mudam**)
>
> **🍖 Os 7 ingredientes sem fonte ganharam trabalho**
> - **Pescador** 🎣 agora também traz **Camarão** (45% ×2) além do peixe dourado
> - **Açougueiro do Refúgio** 🥩 — carne bovina (55%) + frango (50%)
> - **Churrasqueiro do Refúgio** 🔥 — linguiça (55%) + bacon (50%)
> - **Laticínio da Ilha** 🧀 — queijo (55%) + manteiga (50%)
> - Agora **nenhuma das 200 receitas depende de sorte externa** — todo ingrediente sai de algum lugar do jogo
>
> **✨ Efeitos auditados de ponta a ponta (probe-v7 novo)**
> - Conferidos em jogo real: Galo do Refúgio (**+999 expirado é ignorado** ✓), Pulmão de Surf (cap 100→130 ✓), Mão Lucrativa (feirante pagou 2× ✓), Ritmo de Trabalho (feirante recarregou em 6min ✓), Mãos de Coleta (0 toques ⇒ exatamente 5 itens ✓), Pés Leves (descanso de 150s→75s ✓), Café Reforçado (+30⚡ por prato ⭐ ✓)
> - Lábia de Feirante, Fôlego de Guerra, Faro Raro e Fôlego Dobrado usam o mesmo padrão de verificação de expiração — revisados e documentados
> - **Jobs agora suportam 2 bônus** (`bonus` + `bonus2`) e a lista mostra os dois
>
> **Balanceamento** — ajustes de design deliberados: o regador começa com 8 (duas colheitas generosas) e força o loop trabalho/coleta ↔ fazenda; valores de gold/cooldown dos jobs novos seguem a faixa do Padeiro. O resto (tempos, pesos,  dificuldade) espera dados de jogo real — nada foi chutado às cegas.

## 🍳 v6.0.0 — A Revolução na Cozinha: Fazenda + Cozinha + Fornalha + 10 minigames

> **v6.0.0** — **Dois apps novos e o maior sistema de jogo do Refúgio até hoje: cultive, cozinhe e sirva pratos com efeitos APELORES.**
>
> **🌱 Fazenda** (novo app)
> - 24 culturas com tempos reais de crescimento (Alface em 90s até Uva em 7min), **6 canteiros** no início, expansíveis até **24** com gold (150🪙 e subindo ×1.8)
> - **A qualidade nasce da rega**: 0 rega = ⭐ · 1 rega = ⭐/⭐⭐ · 2 regas = ⭐⭐ (ou ⭐⭐⭐) · 4 regas = ⭐⭐⭐ garantida — e a qualidade do ingrediente manda em tudo que vem depois
> - Colheita rende 3/4/5 unidades (⭐/⭐⭐/⭐⭐⭐) — prato de qualidade exige despensa mimada
>
> **🍳 Cozinha do Refúgio** (novo app) — 5 áreas:
> - **🔪 Cozinhar (Mesa de Preparo)**: grade 3x3 estilo Mesa de Trabalho — toque nos ingredientes da despensa (com suas estrelas) e a bancada **reconhece qualquer uma das 200 receitas** pelo formato exato; o resultado aparece na hora, e quando mais de uma receita fecha, você escolhe qual preparar
> - **📖 Receitas**: as **200 receitas** completas, com busca e filtro pelos 11 efeitos — cada carta mostra tier (🥄 Dias / 🍽️ Mestre / 👑 Gala), ingredientes (verde = você tem, vermelho = falta) e o método de preparo
> - **🔥 Fornalha**: toda receita passa pela fornalha — 🥄 simples 30s · 🍽️ de mestre 90s · 👑 de gala 3min. **Carvão vegetal da Floresta 🪵** joga -30s em tudo que está assando
> - **🎒 Despensa**: ingredientes por qualidade e seus pratos prontos — toque para **comer** e ganhar o efeito
> - **✨ Ativos**: os efeitos de comida que estão valendo agora, com cronômetro
>
> **🍖 Efeitos apelões de verdade** — 11 famílias, todas de uso real nos sistemas existentes:
> Mão Lucrativa (+30/60/100% gold no trabalho) · Galo do Refúgio (+25/45/80 gold/min) · Café Reforçado (repõe 40/70/100⚡ na hora) · Fôlego Dobrado (regeneração 2×) · Pulmão de Surf (+30/50/80 de energia máx) · Fôlego de Guerra (+25/45/75% de ataque na Arena) · Lábia de Feirante (vendas +20/35/60%) · Ritmo de Trabalho (recarga dos trabalhos mais rápida) · Mãos de Coleta (+1/+1/+2 rolagem na coleta) · Pés Leves (coleta descansa mais rápido) · **Faro Raro** (achados raros com peso ×2/×3/×4)
> - O **tier** da receita define a família/força base; a **qualidade do prato** (média das estrelas dos ingredientes usados, consumo do mais simples pro mais nobre) multiplica: ⭐ ×0.75 · ⭐⭐ ×1.0 · ⭐⭐⭐ ×1.35 — **Banquete de Gala vale +100% de gold no trabalho por 40 minutos** (+135% se for ⭐⭐⭐) 💥
>
> **🔪 Métodos de preparo manuais — 10 minigames** (um por receita): Picar na Tábua (toque frenético) · Ponto Perfeito (pare a agulha no verde) · Receita de Cor (repita a sequência) · Só Ingrediente Bom (toque no bom, fuja do podre) · Equilíbrio do Chef (agulha na zona) · Memória do Sabor (encontre os pares) · Fatiar Fino (corte no risco) · No Ponto da Panela (encha até a marca sem passar) · Reflexo de Fogão (toque quando acender) · Bater No Ritmo (no compasso de 104 bpm 🌴)
> - Fez bem (75%+): prato perfeito 👨‍🍳 · 40–74%: ficou bom · abaixo de 40%: **os ingredientes vão pro lixo** 😖
>
> **💼 Ingredientes também no Trabalho** — dois jobs novos na ilha: **Padeiro do Refúgio** 🥖 (50% de bônus: 2 pães) e **Feirante da Ilha** 🧺 (60% de bônus: 2 tomates) — além dos bônus, são trabalhos comuns com gold e recarga própria
>
> **Economia & dados**
> - 160 materiais (100 base + 32 alimentos novos + 26 refinados + 2 de arena) · **10 trabalhos** · 200 receitas · 24 culturas
> - **Regras do Firestore NÃO mudam** — fazenda, despensa, pratos, fornalha e buffs vivem no documento `users/{uid}` (campos `farm`, `food`, `dishes`, `oven`, `buffs`), que já era escrivível pelo dono
> - Smoke e probe-v6 cobrem o ciclo completo: fazenda → bancada → minigame → fornalha → despensa → efeito
> - **Como foi decidido** (o dono do repo pediu a feature inteira e não respondeu às perguntas de escopo): efeitos organizados em famílias por tier (não 200 mecânicas únicas), qualidade só na fazenda (ingrediente de trabalho chega comum), fazenda em tempo real com 6 canteiros expansíveis e rega = qualidade, entrega única nesta v6.0.0 — balanceamento fino (tempos, pesos, gold costs) fica para as próximas v6.x

## 🌿 v5.3.3 — Drops: tudo no app agora tem fonte

> **v5.3.3** — **Fim do "ingrediente impossível": as 6 coletas passaram a dropar os 17 materiais que não tinham fonte nenhuma** — incluindo as duas Semente de Abajeru (Jardim) e Argila (Tijolo), e tudo o que faltava para as Obras 🧿 (Candelabro de Aço, Rosário de Bronze, Coroa do Refúgio, Orbe Encantado).
>
> | Local | Ganhou |
> |---|---|
> | 🌲 Floresta | Carvão Vegetal (6%), Essência de Ar (3%) |
> | ⛏️ Mina Velha | Minério de Estanho (4%), Minério de Ouro (2%), Pepita de Ouro (1%) |
> | 🏖️ Rio & Praia | Argila (5%), Cristal do Mar (3%), Lágrima de Lua (2%), Poeira de Estrela (1%) |
> | 🌼 Campo Florido | Semente de Abajeru (4%), Lã de Ovelha (4%) |
> | ⛰️ Montanha | Quartzo (4%), Esmeralda (2%), Mecha de Raio (1%), Essência de Fogo (3%) |
> | 🐸 Pântano | Essência de Terra (4%), Essência de Água (3%) |
>
> - Agora **nenhuma receita, obra ou construção depende exclusivamente do Mercado/presente** — tudo sai da coleta (raro ou não, mas possível). O Mercado segue valendo pra quem preferir pagar em vez de farmar
> - Pesos equilibrados (locais seguem com ~100 pontos de peso cada) e a UI de coleta não muda (ela mostra só 4 emojis + "…")
> - **Regras do Firestore NÃO mudam** (nenhuma leitura/escrita nova)

## ✨ v5.3.2 — Score honesto no Banco do Refúgio

> **v5.3.2** — **Conta intocada não tem "pendência".** Quem cria a conta nasce com score 50 e via "🟡 Atenção: pendências", mesmo nunca tendo pego um empréstimo. Agora, se a conta **nunca teve nenhum empréstimo** e está no padrão 50, o Banco exibe **"✨ Score inicial"**. Fez o primeiro empréstimo? O rótulo volta a refletir o pagamento (pagou em dia sobe, atrasou cai).
>
> - Zero mudança na matemática: limite = score% × 3.000 gold, +12 pagando em dia, −18 atrasado (−30 com 60+ dias)
> - Quem já tem/teve empréstimo vê os rótulos normais como sempre
> - **Regras do Firestore NÃO mudam** (a query extra só lê os próprios empréstimos, que você já podia ler)

## 🚑 v5.3.1 — Hotfix: a Arena parava de gravar a jogada (undefined)

> **v5.3.1** — **Corrigido o erro `Function Transaction.update() called with invalid data. Unsupported field value: undefined (found in document arena_matches/...)`.** Jogar uma carta de **Estrutura** (ou de **Terra** que gera residência) tinha o commit RECUSADO pelo Firestore — a jogada/ turno inteiro era perdido e sobrava só o aviso amarelo.
>
> **Causa raiz** (dois campos nascendo `undefined` quando o efeito não se aplica):
> - Estrutura: `desperation` e `pierceMag` vinham de `upg() || SPEC.x` → `undefined` sem upgrade/traço → entravam como `undefined` na unidade do campo
> - Residência de Terra: `roots` idem (`upg('abundancia',2) || SPEC.rootsHeal`)
>
> **Correções**
> - Os três campos agora nascem `true/false` explícitos
> - **Blindagem global**: `pruneUndefinedDeep()` varre qualquer payload antes do commit (remove chaves `undefined` e avisa no console com o caminho exato, ex. `$.fieldA[0].roots`) — nenhum commit da Arena morre mais por esse motivo
> - **probe10 virou guardião**: o mock de transação agora LANÇA o mesmo erro do Firestore se algum payload tiver `undefined`, e falha se o motor emitir qualquer campo `undefined` durante o cortejo dos **100 traços** jogados de ponta a ponta
>
> Nada muda no fluxo do jogador — basta recarregar; jogadas que falharam podem ser refeitas normalmente. **Regras do Firestore NÃO mudam** (as republicadas na v5.3.0 continuam valendo).

## 🛡️ v5.3.0 — Auditoria total, correções e regras reforçadas

> **v5.3.0** — **Auditoria de ponta a ponta em todos os arquivos, bugs corrigidos e regras do Firestore endurecidas. Publique as regras de novo!** (Firebase Console → Firestore → Regras → cole `firestore.rules` → Publicar)
>
> **Bugs corrigidos**
> - `Arena → Forja`: digitar uma URL inválida derrubava a Forja com `TypeError` (o aviso "URL parece inválida" nunca aparecia) — `sanitizeUrl` agora é tratado com segurança
> - IDs duplicados de `#arena-tree` (SVG sprite × deck) — renomeado para `#arena-tree-icon`
> - **Chat sem limite**: mensagens longuíssimas passavam de 4.000 chars já encriptadas e o Firestore recusava — o campo agora tem `maxlength=800` e o envio corta antes de encriptar
> - **Cores vindas de fora** (cosméticos no doc de post/carta) injetadas direto em `style="..."` e em `class="tint-…"` podiam quebrar o layout/spoofar CSS — agora passam por `safeCssColor()`/`safeCssSlug()` (só `#hex` e slugs `[a-z0-9_-]`), em posts, aura/moldura, selos, molduras, relíquias e cartas
> - Avatar do rival no duelo (`am-opponent-avatar`) não passava pelo `sanitizeUrl` — URL `javascript:` não roda em `<img src>`, mas agora é validada como todo avatar
>
> **Auditoria sem achados (verificado)**
> - ESLint: `app.js`, `economy-data.js`, `sw.js` sem erros de verdade (só os 3 esperados de `CryptoJS`, global de CDN); chaves/comentários do CSS balanceados
> - XSS: dados de usuário passam por `escapeHtml` ou `textContent` em todos os pontos revisados; catálogo estático validado por regex
> - Todas as escritas do cliente cruzadas com `firestore.rules` (posts, comentários, inbox, gifts, jobs, market, loans, cards, arena_matches, dms, ledger) — coerentes
>
> **Regras do Firestore (`firestore.rules`) — REPUBLIQUE**
> - `inbox`: ninguém mais pode **editar/apagar avisos** (antes até o destinatário podia marcar/apagar — dava pra forjar ou sumir com avisos dos outros); agora é só criar/ler, como o app usa
> - `dms` (índice de PVs): `members` fica **imutável** (ninguém dobra o chat alheio incluindo um terceiro), só os campos do resumo podem mudar (`lastText`, `lastSenderId`, `lastSenderName`, `updatedAt`, `members`) e `lastSenderId` precisa ser quem está escrevendo
>
> ⚠️ **As regras NÃO se auto-publicam**: copie `firestore.rules` no Console do Firebase → Firestore Database → Regras → "Publicar". Sem isso, o app continua funcionando com as regras antigas (que já "funcionavam", mas aceitavam os abusos acima).
>
> ## 📖 O Livro do Artesão (v5.2.0)

> **v5.2.0** — **Um app só para as receitas: o 📖 Livro do Artesão.** Toque no ícone na tela inicial e tenha o grimoire completo da Mesa de Trabalho organizado em 4 seções — **⚔️ Relíquias da Arena**, **✦ Núcleos de Evolução**, **🧿 Artefatos do Refúgio** e **🛠️ Refinaria & Bancada**. **Cada página só se abre quando você forja a receita** — a grade 3x3 exata e a lista de materiais aparecem catalogadas, e o que falta fica como dica/???. Com barra de progresso (X de 49 catalogadas) e atalho direto pra Mesa. A descoberta é **salva na sua conta** (campo `knownRecipes`, já liberado pelas regras do Firestore) — trocou de aparelho, o livro vai junto.
>
> - **Nada de spoiler**: página trancada = nome/dica apenas; página aberta = formato completo centrado na grade 3x3 + ingredientes ×quantidade
> - **Migração única**: quem já jogava antes tem as páginas "estimadas pelo inventário" na primeira abertura — dali em diante só crafta o que crafta
> - **Obras**: os Artefatos do Refúgio ganharam a própria seção no livro (calavam a fome de organização da bancada)
> - **Firestore**: nenhuma regra muda — a economia vive no documento `users/{uid}`, que já era escrivível pelo dono; `knownRecipes` é só mais um campo
> - **Novo app** na tela inicial, entre a Mesa de Trabalho e as Obras; o aviso de versão (version.json) e o SW acompanham o v5.2.0

## 🛠️ A Mesa de Trabalho da Arena (v5.1.0)

> **v5.1.0** — **A bancada 3x3 agora forja as RELÍQUIAS e os NÚCLEOS DE EVOLUÇÃO da Arena.** Duas saídas novas (`Núcleo de Evolução` ✦ e `Núcleo Primordial` ✦✦) funcionam como **moeda de evolução**: pagando a Evolução da carta (T1/T2) com um Núcleo do seu Baú, o gold fica guardado no bolso. E as **4 relíquias da Arena podem ser forjadas com materiais da bancada** — alternativa real à compra em gold. A Mesa ganhou uma seção **⚔️ Segredos da Arena** (só dicas de formato + estado) e o modal de Evolução da carta agora **mostra seus núcleos** e um atalho direto pra Mesa.
>
> | O que forja | Formato sugerido (descubra na grade!) | Custo equivalente |
> | --- | --- | --- |
> | ✦ Núcleo de Evolução | essência + cristal, em coluna | ~520 🪙 em materiais |
> | ✦✦ Núcleo Primordial | lingote enfeitiçado + gema, em coluna | ~1.100 🪙 em materiais |
> | 🔮 Orbe de Poder | lingote + essência, em coluna | 900 🪙 na loja |
> | 🩸 Sifão de Sangue | ouro + gema + pérola, em coluna | 1.200 🪙 na loja |
> | 🐚 Eco Arcano | lingote + cristal + gema, em coluna | 1.500 🪙 na loja |
> | 🛡️ Escama de Aço | duas ligas de aço, em coluna | 600 🪙 na loja |
>
> - **Evoluir gasta UM Núcleo automaticamente** (se você tiver) ou o gold normal — a Árvore da carta mostra `✦ 1 Núcleo` / `🪙 preço` no botão e seus totais no topo do modal
> - **Forjar uma relíquia que você já possui é bloqueado** (nada de duplicata perdida) — a relíquia equipa na Árvore da carta como sempre
> - **Nenhuma regra do Firestore muda** — `inv`, `arenaRelics` e `arenaEvo` já estavam liberados na v4.8.0; nada precisa ser republicado
> - **Nenhuma regra de partida muda** — o snapshot da partida continua idêntico; núcleos/relíquias forjadas entram na economia do jogador, não na sala

## ⚔️ Arena — crie suas cartas e batalhe ao vivo (v5.0.0)

> **v5.0.0** — **Arena 3.0: Mesa de Guerra** (vibe League of Runeterra). **Cada carta agora escolhe o próprio TRAÇO de efeito ao ser forjada — 10 traços por categoria, 100 efeitos no total** — e cada traço muda a mecânica de verdade. **A mesa virou um tabuleiro**: monte de compra e descarte visíveis pros dois lados (o monte acabou → o descarte reembaralha), **criaturas se atacam antes de bater no rosto**, e a **mão desliza** com o dedo/roda do mouse. Tudo com moldura de obsidiana, ouro envelhecido e tipografia Cinzel/Alegreya.
>
> **v4.9.0** — Arena 2.0: Evolução por traço. Cada carta evolui pelo PRÓPRIO traço — Dano
> evolui pra **Lâmina**, Fogo pra **Ignição**, Água pra **Maré**, Ar pra **Tempestade**, Terra pra **Terremoto**, Cura pra **Bênção**,
> Defesa pra **Bastião**, Defesa Mágica pro **Véu**, Invocação e Estrutura têm árvores próprias. **Cada caminho tem 2 patamares
> que MUDAM a mecânica**, não apenas o número: ex. **Amputar** faz a ferida sangrar mais e depois detona em dobro; **Estocada**
> atravessa o escudo e depois fere até as criaturas; **Vendaval** atordoa mais e depois dobra o dano em alvos atordoados.
> **Cartas jogadas agora APARECEM no campo dos dois lados**: rajadas ficam como **Resquícios** (2 turnos); **Residências**
> (Terra/Cura/Defesa/Véu) e **Estruturas** **ficam no campo dando bônus toda rodada** — visíveis pros dois jogadores.

### 🎭 Traços de efeito (NOVO — 10 por categoria, 100 no total)

- Ao forjar uma carta, escolha o **Traço de efeito** dela na grade: cada categoria tem **10 sabores** com mecânicas próprias
- A descrição exibida é sempre derivada da mecânica — o que a carta promete é o que o motor executa
- **Físico**: golpe único com sangramento → dança de 2 golpes, perfuração, execução contra alvo ferido, roubo de vida, furia de invocações…
- **Fogo**: queimadura → combustão sem escudos, brasa eterna com torre em campo, marca que cresce a cada turno, chama que alcança todas as criaturas…
- **Água**: corrói escudos → absorção, encharcar atordoante, ressaca contra atordoados, fissura perfurante, transbordar com escudos zerados…
- **Ar**: direto na vida → ímpeto contra atordoado, fiação por carta na mão rival, desarmar, esquiva total (Faseamento), Relampeio sem atordoar, Vendaval Ascendente (compra 2)…
- **Terra**: residência → núcleo de granito, raízes profundas, terremoto, aura sísmica, montanha inabalável…
- **Cura/Defesa/Véu**: sobrecura repartida ou como Barreira, milagre de baixo HP, santuário anti-atordoamento, muralha astral (3 cargas), véu espelho…
- **Invocação**: enxame, persistência, pacto de sombra (troca vida por golpe dobrado), invocação tática (+2 de poder), carga imediata…
- **Estrutura**: bombardeio, mina perfurante, baluarte vivo, fortaleza da montanha (14 de vida), torre vampírica…
- O traço **viaja com a carta** no deck, no snapshot da partida e fica visível como faixa dourada na carta

### 🏛️ O tabuleiro (v5.0.0 — mesa de guerra)

- **Monte de compra e descarte dos dois lados** ficam ao lado da mesa (quantidade + nome da última carta descartada)
- Carta jogada vai pro **descarte** — quando o monte acaba, ele **reembaralha automaticamente** com o descarte
- **Criaturas atacam criaturas primeiro** (dano mútuo com revide) e só batem no rosto se a frente inimiga estiver vazia
- **A mão desliza** com o dedo (swipe horizontal) ou com a roda do mouse na horizontal; arrastar pra cima joga a carta na mesa

### ✦ Evolução da carta (substitui a árvore antiga)

- Abra qualquer carta em **Minhas cartas → ✦**: cada carta tem **3 caminhos de evolução** próprios da categoria dela
- **Traçar um caminho é permanente** pra aquela carta — escolha com cabeça (Amputar ou Estocada ou Execução?)
- **Patamar 1 (500 🪙)** muda a mecânica uma vez; **Patamar 2 (1.200 🪙)** muda de novo — ex.:
  - **Lâmina · Amputar**: T1 o Sangramento dura 3 turnos · T2 a ferida final **detona em dano dobrado**
  - **Lâmina · Estocada**: T1 o golpe **atravessa o escudo físico** · T2 também **fere 4 em cada criatura inimiga**
  - **Ignição · Labareda**: T1 o fogo **atravessa o escudo mágico** · T2 com o rival zerado, **dano dobrado**
  - **Maré · Maré Baixa**: T1 metade do dano **ignora o escudo** · T2 com escudos zerados, **atinge todas as criaturas (5)**
  - **Tempestade · Ar Cortante**: T1 **Esquiva** (−50% no próximo dano físico) · T2 **Esquiva total** (anulado)
  - **Terremoto · Monólito**: T1 muralha +2 · T2 a residência dá **+4 de dano** em golpes de terra
  - **Bênção · Purificação**: T1 a cura **estanca sua ferida** · T2 a cura é **TOTAL**
  - **Véu · Reflexão**: T1 **50% do absorvido é devolvido** · T2 se sua Barreira zerar, **o rival estoura em chamas**
  - **Invocação · Horda**: T1 **2 criaturas** de poder 2 · T2 elas te **curam 2 por golpe**
  - **Estrutura · Artilharia**: T1 **bombardeia criaturas inimigas** (3) · T2 a torre **ignora o escudo mágico**
- A evolução **viaja com a carta** em toda partida (snapshot no documento da partida — as regras já liberam `upgB`)

### 🏛️ O campo de verdade (frente × retaguarda × para os DOIS lados)

- **Frente — criaturas (máx. 3)**: golpeiam no início do turno do dono; agora têm **vida** e podem ser **destruídas**
- **Retaguarda — estruturas e residências (máx. 4)**: Estruturas disparam **tick de dano mágico** todo turno (8 de vida, podem ser destruídas); **Residências** ficam no campo dando bônus a cada turno
- **Rajada (Físico/Fogo/Água/Ar) deixa um RESQUÍCIO** no campo por **2 turnos** — a carta aparece visualmente enfraquecendo
- **Residências (Terra/Cura/Defesa/Véu) ficam para sempre**:
  - Terremoto → +2 dano (ou +4 com Aura Sísmica) em golpes de terra e muralha ao jogar
  - Bênção → **+2 vida** por turno · Bastião → **+1 escudo físico** por turno · Véu → **+1 escudo mágico** por turno
  - **Raízes Profundas** (Abundância T2) cura +2/turno; **Ápice** (Santuário T2) cura +3 com Barreira ativa; **Baluarte Vivo** (Bastião Industrial T2) dá +4 escudo físico por torre em campo; **Afinidade Etérea** (Santuário T1) dá +2 escudo mágico por Véu
- Todos os efeitos acima valem para os **DOIS jogadores**, visíveis na mesa (tokens, chips de status e contadores de zona)

O que mudou no campo:

- **Frente — criaturas (máx. 3)** e **Retaguarda — estruturas (máx. 2)**: as zonas têm teto e são exibidas com contador; as cartas que não cabem na zona ficam desabilitadas na mão
- **Sangramento / Queimadura** (Dano Físico · Fogo): passam pelo escudo como se não existisse, no início do turno de quem sofreu
- **Erosão** (Água): rói o escudo **mágico** do rival antes do golpe
- **Rajada** (Ar): atravessa o escudo e vai **direto na vida** + o rival **não compra** no próximo turno
- **Abalo** (Terra): atinge e fortalece você (+escudo físico junto)
- **Sobrecura** (Cura): vida acima do máximo **vira escudo mágico**
- **Bastião** (Defesa): além do escudo, **Espinhos** devolvem dano físico a quem ataca
- **Véu** (Defesa Mágica): além do escudo, **Barreira** reduz 25–55% do dano mágico que entrar (2 cargas)
- **Eco** (ramo da árvore da carta): o efeito secundário cresce com ele — Sangramento/Queimadura/Erosão/Muralha/Espinhos/Barreira/Sobr cura/Invocar/Estrutura ficam mais fortes

### ~~✦ Árvore da carta (v4.8.0)~~ — substituída pela Evolução

- A antiga árvore genérica Força/Sintonia/Eco foi **removida** — as evoluções agora são por traço (veja acima)
- Pontos antigos investidos ficam guardados no perfil (nada é apagado), só não têm mais efeito no jogo

### 💠 Relíquias (equipam por carta, efeito sempre ligado)

- **Orbe de Poder** (900 🪙): +20% no efeito principal · **Sifão de Sangue** (1.200 🪙): ao jogar, cura você 25% do efeito · **Eco Arcano** (1.500 🪙): o efeito dispara de novo com 40% de potência · **Escama de Aço** (600 🪙): +4 escudo físico ao jogar
- Compra na **Loja → Molduras de carta** (seção Relíquias) — compre uma vez, equipe quantas quiser… uma por carta
- Equipe/desequipe no mesmo botão ✦ de cada carta (painel "Relíquia — 1 por carta")

### 📨 Convite pelo nick (novo)

- No **Duelo**, abaixo do botão "Criar desafio": digite o **nick** do outro jogador e toque em **Convidar**
- Defina a aposta do convite (mesma telas de aposta) — a aposta fica em custódia do anfitrião enquanto o convite não é aceito
- O convidado vê **"Dona Ana te convidou"** na seção *Convites recebidos* com os valores do pote — **não aparece no mural público**
- **Aceitar** → a partida vira `active` e os dois são levados pra sala; **Recusar** → o convite é cancelado e o anfitrião **recebe a aposta dele de volta automaticamente** (na próxima vez que abrir o app, uma única vez)
- Se o anfitrião cancelar o convite, a aposta volta na hora, como no desafio público

### 🔥 Regras do Firestore: o erro do host da sala (correção + republicar!)

O erro tinha **duas causas no código do cliente** e uma na regra:

1. **Query proibida por `winner`**: o cliente buscava "pote pra mim" com `where('winner', '==', uid)` — as regras não conseguem provar que `winner == uid` implica que você é playerA/playerB dentro de uma query de lista, então o Firestore **recusa a query inteira** com "Missing or insufficient permissions". O cliente agora busca por `playerA`/`playerB` (que a regra prova) e filtra por `winner` **no aparelho**
2. **`renderArenaBattlePane()` inexistente**: todo caminho de sucesso da Arena chamava essa função (nome de outro dia) — o erro caía num `catch` e virava toast de erro **mesmo depois do sucesso**. Corrigido para a função certa (`refreshArenaBattlePane()`)
3. As regras novas cobrem: leitura de convites pelo convidado, criação de convite (`status: invited`), cancelamento pelo criador, recusa pelo convidado (`declineIsValid`) e devolução da aposta ao anfitrião (`markRefundedIsValid`)

> ⚠️ **Depois de subir esta versão, publique as regras de novo** (Firebase Console → Firestore Database → Regras → cole `firestore.rules` → **Publicar**). Sem republicar, os convites não funcionam.

O 16º aplicativo (ícone ⚔️ no grid): uma arena de cartas **criadas por quem joga**, com deck de 30 pontos, árvore de poder e **batalha PvP ao vivo** (turnos em tempo real, direto no Firestore).

### 🃏 Criando cartas (Forja)

- Nome, **arte por imagem** (envie do celular/PC ou cole a URL — sem imagem, a carta usa o **emblema SVG da categoria**), categoria, custo em pontos e poder do efeito
- **Custo e poder escolhidos com "pips"** (1 a 5), com **dica de efeito ao vivo** ("Causa 14 de dano físico…"), contador de flavor (120) e **preview ao vivo** da carta
- **10 categorias de efeito**: Dano · Dano de Fogo · de Água · de Ar · de Terra · Cura · Defesa (escudo físico) · Defesa Mágica · Invocação (criatura que ataca nos próximos 3 turnos) · Estrutura (dano imediato + dano por turno, permanente)
- Teto de **30 cartas** por jogador; cada carta é única (nome não repete) e pode ser apagada quando quiser (some do deck junto)

### 🎴 Deck: 30 pontos, singleton, sem repetir

- Cada carta custa de 1 a 5 pontos — seu deck fecha no **máximo 30 pontos** e **não repete carta nenhuma**
- Mínimo de 5 cartas pra entrar em batalha
- Deck salvo por jogador no Firestore (sincroniza entre aparelhos)

### 🌳 A Árvore do Refúgio (mescla)

- Você tem **30 pontos pra espalhar** entre os 10 ramos — cada ponto num ramo turbinha as cartas dele em **+6%** pra sempre
- **Cada carta daquele ramo no seu deck soma +2% de afinidade** — jogar focado num elemento é jogar forte nele
- Os bônus entram em tudo que a carta faz: dano, cura, escudo, invocação e estrutura

### ⚔️ Batalha PvP ao vivo

- **PvP em tempo real por turnos**: crie um desafio, espere alguém aceitar (ou aceite o de alguém) e jogue — a mesa atualiza na hora no celular do rival (drag & drop da carta até a mesa, ou toque na carta e depois na mesa)
- Início de 60 de vida, escudos físico e mágico separados, criaturas com duração, estruturas permanentes, mão de 5 (compra automática por turno)
- **Desistir** vale derrota; o vencedor leva o pote

### 💰 Apostas: gold E cosméticos (custódia)

- No desafio você aposta **gold e/ou cosméticos** do seu baú (equipados ficam de fora)
- **Tudo entra em custódia na partida na hora**: quem perde já confirmou o prejuízo; quem vence resgata **o pote inteiro** (gold + cosméticos dos dois lados) numa liquidação só — automática ao abrir o app (botão "Receber pote 🏆" na tela de vitória também funciona)
- Taxa zero: o pote é seu
- Cosméticos equipados não podem ser apostados (evita perder o visual sem querer); desfazer o desafio antes de aceitar devolve 100%

### 🃏 Loja: molduras de carta

- A Loja ganhou a aba **🃏 Cartas**: **20 molduras exclusivas** (uma por tema — Solar, Água Viva, Chapada, Maré…) que mudam **todas as suas cartas na Arena** de uma vez
- Molduras por raridade: Comum 500 · Raro 1.200 · Épico 3.000 · Lendário 7.500 gold

### ⚠️ Limites honestos do PvP (sem servidor)

- **Não existe informação escondida de verdade**: o documento da partida é legível pelos dois jogadores — dá pra ver a mão do rival pelo Console se você quiser se dar esse trabalho
- Um rival com o cliente alterado pode forçar resultado — a arena vale como **aposta entre amigos**, não como cassino
- A liquidação do pote é feita pelo vencedor no cliente (custódia garante: quem perde já viu o cosmético sair do baú dele ao aceitar)
- **As regras do Firestore precisam ser republicadas** (desde a v4.8.0: `upgB`/`relicsB` no aceite do desafio; as regras não mudaram na v4.9.0) — sem publicar, convites não funcionam e o app avisa na tela
- Se o rival sumir no meio da partida, a partida fica "aberta" pra sempre (sem WO automático por enquanto) — Combine com o rival ou use Desistir

## 🧿 Artefatos + Coleta reformulada (v4.4.0)

### 🧿 Artefatos do Refúgio — renda passiva pequena, para sempre

Descobrir receitas agora **paga**: existem **7 artefatos craftáveis** na Mesa de Trabalho que, uma vez ativados, rendem **gold/min para sempre** — sem custo de manutenção, sem botões, só descoberta:

| Artefato | Formato (dica) | Renda |
|---|---|---|
| 🧿 Amuleto de Cobre | dois cobres lado a lado | +2 gold/min |
| 💍 Anel de Prata | prata sobre pérola polida | +3 gold/min |
| 🕯️ Candelabro de Aço | liga de aço sobre vidro | +4 gold/min |
| 📿 Rosário de Bronze | lã, bronze e lã na coluna | +5 gold/min |
| 🏺 Ídolo de Mármore | dois mármores e um pingo de tinta | +8 gold/min |
| 👑 Coroa do Refúgio | ouro, gema e ouro em coroa | +12 gold/min |
| 🔮 Orbe Encantado | lingote enfeitiçado, cristal e essência | +18 gold/min |

- Os artefatos **não vão pro baú** — ficam "instalados" na sua renda (ícone 🧿 na Construção, com a lista completa; os não descobertos aparecem como **???** com uma dica do formato)
- Empilháveis: craftou 2 Amuletos, +4/min. A renda entra no mesmo contador de sempre (**gold/min** na Construção, acumulando até o teto de 24h)
- É de propósito que a renda é **pouquinho** — artefato é conquista de quem descobre, não atalho de ouro (a Coroa não paga seu trono sozinha)

### ⛏️ Coleta reformulada — agora é só força de braço

O minigame de timing (parar o marcador na zona verde) foi aposentado por ser **difícil de entender**. No lugar: **Toque Rápido** — 5 segundos, um botão enorme, zero explicação:

- ⚡ A visita continua custando **20 de energia**; toque o botão ⛏️ o máximo que puder em **5 segundos**
- **55+ toques** (ajustado pelo peso do local) = **3 materiais** · **35+** = **2** · **18+** = **1** · menos que isso = **nada**
- Locais difíceis (Mina, Montanha) exigem mais toques pelo mesmo resultado — cada local tem um **peso de força** (Floresta/Campo 🟢 · Rio&Praia 🟡 · Pântano 🟡 · Mina/Montanha 🔴)

## 🛠️ Trabalho de verdade: Mesa de Trabalho, Coleta com energia e Perfil TikTok (v4.3.0)

### 🛒 Loja limpa — cosméticos de um lado, itens do outro

- **Sumiu a "compra de materiais"** da Loja (nada de sistema vendendo matéria-prima): a aba **Comprar** foi removida e o sistema não vende nem compra nada
- A Loja agora tem **duas abas**: ✨ **Cosméticos** e 🎒 **Itens** — e a aba Itens é uma **vitrine do próprio Refúgio**: os anúncios abertos no Mercado (itens de outros jogadores), com botão pra abrir o Mercado e anunciar os seus

### 🛠️ Mesa de Trabalho (ex-Refinaria) — craft estilo Minecraft

- A Refinaria virou **Mesa de Trabalho** 🛠️: uma **grade 3x3 de verdade**, igual Minecraft
- **Arraste** os materiais do seu baú para as células (funciona no toque/celular via pointer events) **ou toque no material e depois na célula**
- Cada uma das **36 receitas tem um formato próprio** (prancha deitada, barra de ferro na coluna, essências em 2x2…). O item do canto mostra o resultado **ao vivo** quando o formato fecha — senão fica "?"
- O botão **Craftar ⚒️** só acende quando a receita é reconhecida; os itens só saem do seu baú ao craftar, e a grade pode ser limpa a qualquer momento sem perder nada
- As receitas aceitam a grade em **qualquer posição** (o formato pode estar em cima, no meio, embaixo — o jogo reconhece), mas não girado de lado: decore os formatos!

### ⛏️ Coleta virou TRABALHO — energia + minigame

- Chega de coletar de graça a cada 25 segundos: agora cada visita custa **⚡ 20 de energia** (100 no máximo, recarrega +1 a cada 20s — cerca de 33min para encher)
- ~~Zona verde/timing~~ — esse minigame era difícil de entender; na **v4.4.0** ele virou **toque rápido**: 5 segundos de botão pra martelar 💪
- **Descanso real** por local: Floresta/Campo 2min · Rio&Praia/Pântano 2,5min · Mina 3min · Montanha 3,5min
- Sem energia? O botão mostra "⚡ sem energia" e a coleta recarrega com o tempo — trabalho mesmo 💪

### 👤 Perfil de qualquer jogador — direto do feed/chat (estilo TikTok)

- **Toque no nome ou avatar de qualquer post, comentário, mensagem ou contato** e abre o **perfil da pessoa**: capa (a capa cosmética que a pessoa mais recente usava, quando houver), avatar grande, nome com os cosméticos equipados, títulos e emblemas
- Abaixo, **todos os posts daquele usuário em ordem (mais recentes primeiro)** — os posts funcionam de verdade (curtir, comentar, NSFW, enquetes) sem sair do perfil
- "Carregar mais posts ⬇️" pagina a lista; **"Enviar mensagem 💬"** abre a conversa privada (criptografada) com a pessoa na hora
- Os contadores de posts vêm direto do Firestore (query `userId == uid`, ordenada no cliente — sem precisar de índice composto)

> Honestidade técnica, de novo: tudo isso continua **client-authoritative** — o craft, a energia e o minigame rodam no seu celular (o Firestore guarda o seu baú/energia, mas nada impede um console esperto de forjar o doc). E o **perfil público mostra o que os posts mostram**: capa e avatar vêm do último post público da pessoa (e do doc `users/{uid}`, que qualquer logado consegue ler por design — inclusive nome e avatar; a chave PIX também fica nesse doc, visível pra quem souber olhar o Console. Se quiser, num próximo passo eu blindo esses campos de outros usuários com regras).

## ✨ Cosméticos de verdade (v4.1.0 — o visual agora muda mesmo)

Os 1.000 cosméticos deixaram de ser "um nome ao lado do nick" e viraram **efeitos visuais reais**:

- **🖼️ Moldura** — anel gradiente animado do tema em volta do seu avatar no feed, comentários e chat
- **✨ Aura** — brilho pulsante em anéis atrás do seu avatar
- **🎨 Nome** — seu nome com o gradiente do tema no feed, comentários e chat
- **🎖️ Título** — pílula com o nome do tema ("Solar do Refúgio"…) ao lado do nick
- **🏅 Emblema** — medalha animada com brilho varrendo ao lado do nick (combinável com o título)
- **🌅 Fundo** — tinge os seus posts (degradê + borda) e o seu perfil
- **📸 Efeito de Post** — animação de borda no post: 🔥 chama · ⚡ flash · 💜 neon · ✨ faísca · 🌌 aurora · 🌈 rainbow (hue-rotate) · ☄️ cometa · 🌞 glow · 🌊 shimmer — cada tema tem o seu
- **🌄 Capa** — capa temática animada no topo do seu perfil (com o fundo do tema como reserva)
- **🏷️ Selo** — fita rotacionada no canto dos seus posts
- **🎉 Reação** — botão de reação **exclusivo seu** com o seu emoji no feed, com contador próprio (visível para todos)

**Loadout por categoria** — agora são **10 slots** (um por categoria): dá para equipar moldura + aura + nome + título ao mesmo tempo. O baú lista todos os slots equipados com swatch do tema (toque para remover). A migração do cosmético único antigo é automática.

**Vale a pena comprar** — cada card da loja e do baú mostra **exatamente o efeito que você leva** ("O que este cosmético faz"), e os 20 temas têm cores próprias (c1/c2) aplicadas em gradientes, glows e bordas.

> Honestidade técnica, como sempre: os efeitos são renderizados **no cliente** a partir do dado do post/mensagem (`authorCosmetics`, com fallback para posts antigos). Dá para forjar visualmente pelo Console — o cosmético nunca muda seu gold, só o visual. Contadores de reação usam merge no Firestore (`reactions.<emoji>`) e as regras de post agora aceitam `reactions` no update — **republicar `firestore.rules` de novo** (Console → Firestore → Regras → Publicar) para curtidas/reações funcionarem para todo mundo.

## 🛒 Mercado entre jogadores + Banco mais punitivo (v4.2.0)

### 🛒 Mercado do Refúgio (app próprio — 15º app na grade)

**O sistema não compra mais os seus itens.** Agora quem compra é a galera: anuncie qualquer material (bruto ou refinado) no **Mercado**, cobre o preço por unidade que quiser, e o item fica **travado no anúncio (escrow)** até alguém comprar ou você retirar. Na venda:

- Quem compra paga na hora — os itens vão pro baú dele
- O gold vai pro vendedor num documento `gifts` (tipo `market`), resgatado quando ele abre o app — **sem o sistema no meio e sem taxas**
- "Retirar" devolve os itens pro seu baú
- Anúncio não pode ser comprado por você mesmo; só quem anunciou pode retirar (regras do Firestore)
- Na Loja, a aba "Vender" (sistema comprava por 60%) virou um botão pro Mercado

### 🏦 Banco do Refúgio — punição piorada (v4.2)

| Coisa | Era | Agora |
|---|---|---|
| Mora | 3%/dia | **8%/dia** |
| Surcharge após 30 dias | +25% | **+50%** |
| Penhora sobre ganhos | 50% | **70%** (**100%** com 60+ dias de atraso) |
| Nome na Caderneta dos Devedores | após 30 dias | **após 14 dias** |
| Score ao pagar atrasado | −10 | **−18** (**−30** com 60+ dias) |

Pagar em dia continua +12. Mora continua crescendo ao infinito (cap de 90 dias no cálculo). O banco não tem dó.

> ⚠️ **Publicar o `firestore.rules` de novo** (Console → Firestore → Regras → cole → Publicar): além dos blocos da v4.0, agora tem a coleção **`market`** (anúncios + escrow + compra entre jogadores) e a chave **`marketId`** nos presentes.
>
> ⚠️ Como tudo no refúgio, o Mercado é client-authoritative: as regras impedem auto-compra e retirada alheia, mas nada impede um programador de forjar o doc do próprio baú pelo Console. O escrow é "de boa fé" como o resto da economia.

## 🏦 Banco do Refúgio & Quadro de Freelas (v4.0)

O ouro agora tem **dono registrado** e o trabalho é **definido pela própria galera**:

- **🏦 Banco do Refúgio (app próprio)** — conta do refúgio com saldo e **extrato completo** de todo gold que entra ou sai (renda, trabalhos, compras, presentes, penhoras…). Empréstimo com taxas transparentes: **6%** na liberação · **mora de 8%/dia** · **+50%** de surcharge após 30 dias · **penhora de 70%** de tudo que você ganhar até quitar (**100%** com 60+ dias) · **Caderneta dos Devedores** (pública no app) após 14 dias de atraso. Score de crédito (0–100) sobe pagando em dia (+12) e cai pagando atrasado (−18, ou −30 com 60+ dias) — e o **limite de crédito** (até 3.000 gold) depende do score
- **📜 Quadro de Freelas (Trabalho → Quadro)** — **os usuários definem o trabalho**: publique qualquer tarefa com recompensa (mín. 10, máx. 10.000 gold). O gold sai do seu bolso na publicação (**escrow**) e só vai para quem aceitar e concluir — você paga quando aprovar, ou o trabalhador libera sozinho após **7 dias sem resposta**. Cancelar devolve tudo pro autor. "Trabalhinhos da ilha" continuam disponíveis como renda casual
- **💳 Débito** — transferências de gold instantâneas pelo banco (via sistema; a pessoa recebe ao abrir o app)
- **📒 Posse registrada** — cada movimento de gold vira entrada no seu **extrato** (`users/{uid}/ledger`); ninguém altera depois

> ⚠️ **Ainda exige publicar as regras do Firestore** (`firestore.rules`): os blocos `loans` (empréstimos), `jobs` (freelas), `users/{uid}/ledger` (extrato) e a atualização de `gifts` para aceitar `type`/`jobId`. Sem publicar, o Quadro e o Empréstimo falham em silêncio. **É a terceira vez que peço esse republish — faça de uma vez, são 2 minutos** 🙏
>
> ⚠️ Sem servidor, nada impede trapaça via Console (gerar gold do nada) — o extrato prova o histórico, mas a fonte continua client-side. Para inviolabilidade total: Cloud Functions (Blaze). O banco pune, mas não faz milagre.

## 🪙 Economia do Refúgio (v3.0 — a maior atualização até agora)

A rede social agora tem uma **economia própria**, com a moeda **gold**:

- **🪙 Loja** — 1.000 cosméticos (10 categorias × 20 temas × 5 raridades: molduras, emblemas, títulos, auras, fundos, capas, selos…), comprados com gold e equipáveis
- **🧺 Comprar e Vender materiais** — 100 matérias-primas brutas (madeira, pedra, minério de ferro a platina, cristais, flores, pérolas…) com preço de vitrine +26 refinados
- **💼 Trabalho** — 8 freelas (de Carregador de Feira à Lenda do Surf) com cooldown próprio e bônus de material, e **🌿 Coleta** em 6 pontos (Floresta, Mina Velha, Rio & Praia, Campo Florido, Montanha, Pântano), 25s de recarga, 2 drops por visita
- **⚒️ Refinaria** — 36 receitas transformando matéria-prima em refinados (barras, tijolos, gemas lapidadas, pergaminho…)
- **🏗️ Construção** — 12 estruturas (Barraca → 👑 Trono do Refúgio) com custo em gold/materiais e **renda passiva em gold/min** (até 12h acumuladas, botão Coletar)
- **🎒 Inventário** — saldo de gold, baú visual com todos os materiais, baú de cosméticos + equipar — e o botão **🎁 Enviar presente**: mande gold ou materiais para qualquer amigo direto de lá (o presente é resgatado quando a pessoa abre o app, via coleção `gifts`)
- **🏦 Economia de verdade** — o gold é salvo no Firestore (`users/{uid}`), funciona offline nos lançamentos e re-sincroniza ao abrir
- Starter: 250 gold de presente de boas-vindas

> ⚠️ **Honesto como sempre:** a economia é **autoritativa no cliente** (não há servidor): tecnicamente dá para se dar gold pelo Console do navegador. Ela vale como diversão e conquista social, não como dinheiro. Se quiser economia à prova de trapaça, só com backend/Cloud Functions + Blaze — posso montar depois.
>
> ⚠️ **Para os presentes funcionarem**, publique as novas regras do `firestore.rules` (bloco `gifts`): Firebase Console → Firestore → Regras → cole → Publicar. Sem isso, envio/resgate de presente falha em silêncio (o resto da economia funciona normalmente — ela usa sua própria `users/{uid}`).

## ✨ O que há de novo na v2.0

- **Atualização de app funcionando de verdade** 🔧 — o Service Worker pré-cacheia a versão nova ignorando o cache HTTP do GitHub Pages e tudo mesma origem agora é *network-first*: ao tocar em **Atualizar 🔄**, a página recarrega com o código novo de verdade (antes servia o velho). Se nenhum worker novo estiver esperando, o botão apaga o cache do app shell e recarrega da rede
- 🌊 **Energia da casa** — a cada 3 minutos com o app aberto, a casa curte (80%) ou descurtida (20%) um post recente de outra pessoa. Transparente (está nas regras), ignora posts próprios, 🔞 e mais velhos de 7 dias, e não precisa de servidor nem de contas robô

🎬 **Citações no feed**

💬 **Notificação de PV**
- Mensagens privadas (chat direto) agora disparam aviso em tempo real para o destinatário — toast, badge no app Chat, chime e notificação do sistema (se ativada). Tocar no aviso **abre a conversa direto**. Funciona via coleção-índice `dms` (ver `firestore.rules`)

🔄 **Aviso de nova versão**
- O app verifica a cada 1 minuto (e sempre que volta para o primeiro plano) se há deploy novo — via Service Worker e via `version.json` — e mostra uma barrinha “Nova versão disponível!” com o botão **Atualizar 🔄** (e um “✕” para lembrar depois)

👤 **Cadastro aberto**
- Aba “Criar conta” na tela de login (nome de exibição + e-mail + senha), com criação automática do perfil no Firestore, boas-vindas e tratamento amigável de erros (e-mail já usado, senha fraca etc.)

🖼️ **Home de telefone de verdade**
- Tela de bloqueio animada (relógio, saudação, lanterna funcional 🔦 e câmera)
- Tela inicial com widget de relógio + frase do dia, grade de apps e dock translúcido
- Cada menu abre como um app em tela cheia (animação de zoom estilo iOS), com botão voltar e suporte à tecla `Esc` / botão voltar do Android

📷 **Galeria → Post em um toque**
- Botão **Galeria** no compositor (e nos Ajustes/Perfil e no Chat): escolha a foto na galeria, ela é enviada para a nuvem e o **link é colado direto no input do post**, com prévia automática
- Botão **🎥 Vídeo** no compositor: escolha o vídeo na galeria, ele é enviado pela mesma nuvem (Cloudinary) e o **link cola direto no input do post**, com prévia em vídeo — o feed renderiza como player

🔔 **Notificações reescritas**
- Bolinhas com **contador** nos ícones (Feed, Chat e Avisos)
- Central de Avisos com agrupamento (Hoje/Ontem/Anteriores), filtro *Todas/Não lidas*, "Ler todas" e "Limpar"
- Toasts in-app animados, chime suave (WebAudio) e notificação do sistema (opcional, ativada nas Ajustes)
- Comentários no seu post geram aviso para você (via coleção `inbox` do Firestore)

🐛 **Bugs corrigidos**
- XSS em posts, comentários, chat e busca (todo conteúdo passa por escape + URLs validadas)
- Upload da galeria travava com `closeModal('media-modal')` inexistente → fluxo reescrito
- `likePost`/`votarEnquete`/`sharePost` eram redefinidas a cada render do feed → agora no topo do módulo
- Notificação de "novo post" disparava para TODOS os posts antigos ao abrir o app → só conta após a carga inicial
- Enquetes agora funcionam de verdade: o mapa de votos é criado na publicação
- `comments-list` duplicado, tema/cor sem persistência local (flash no carregamento), autoscroll teimoso no chat, `alert()`/`confirm()` nativos → modais/toasts próprios

📲 **PWA (aplicativo para celular)**
- `manifest.json` + Service Worker (offline básico, cache do app shell)
- Ícones 192/512 (+ maskable e Apple touch icon) gerados a partir da arte oficial
- "Instalar app" aparece nos Ajustes quando o aparelho suporta
- No celular (≤560px) vira tela cheia, sem moldura, com safe-area do iPhone

## 🚀 Rodar localmente

```bash
python3 -m http.server 8080
# abra http://localhost:8080
```

No desktop você verá o app **dentro de um telefone**; em telas de até 560px, ele ocupa a tela inteira.

## 📱 Instalar no celular (PWA)

- **Android/Chrome:** menu ⋮ → *Instalar app* (ou o card "Instalar o Good Vibes" nos Ajustes)
- **iPhone/Safari:** Compartilhar → *Adicionar à Tela de Início*

## 🗂️ Estrutura

```
index.html        # Marcação (tela de bloqueio, login, home, 8 apps, modais)
css/style.css     # Design system: moldura do telefone, temas claro/escuro, animações
js/app.js         # Lógica (ES module): Firebase, feed, chat, notificações, PWA
manifest.json     # Manifest PWA
sw.js             # Service Worker (app shell offline + cache de CDN)
version.json      # Versão publicada — o app compara com a APP_VERSION local para avisar de deploys
firestore.rules   # Regras de segurança do Firestore (publicar no Console)
icons/            # Ícones do app (192/512/maskable/apple-touch/favicon)
tests/smoke.mjs   # Teste de fumaça offline (jsdom, Firebase stubado)
```

## 🔄 Como funciona o aviso de nova versão (e como lançar uma)

O app avisa os usuários quando existe versão nova por **dois canais**:

1. **Service Worker**: o worker novo fica `waiting` (não assume o controle sozinho); o app detecta via `updatefound`/`waiting` e exibe a barrinha. Ao tocar em **Atualizar**, ele envia `SKIP_WAITING` e recarrega na versão nova.
2. **`version.json`**: o app busca o arquivo a cada 5 minutos (e ao voltar para o primeiro plano) com `cache: 'no-store'`. Se a `version` remota for diferente da `APP_VERSION` do `js/app.js`, a barrinha aparece — mesmo sem Service Worker.

### Para publicar uma atualização

1. `js/app.js` → mude `const APP_VERSION = 'x.y.z'`
2. `version.json` → `{ "version": "x.y.z", "notes": "o que mudou" }`
3. `sw.js` → mude `CACHE_VERSION` para `'good-vibes-vX.Y.Z'`
4. Commit + push no branch de deploy → pronto. Na próxima vez que os usuários abrirem o app (no máx. 1–5 min após o deploy, ou ao voltar para o app), todos verão **“Nova versão disponível!” → Atualizar 🔄**

O botão **✕** dispensa o aviso **daquela versão específica** (`localStorage`) — um deploy novo (versão diferente) volta a avisar. Se o app já está na versão do `version.json`, o aviso não aparece e a dispensa antiga é limpa automaticamente. O botão **Atualizar** recarrega em no máximo 4s mesmo se o Service Worker travar, e o ✕ nunca se aplica a versões futuras.

## 🔐 Firestore: corrigindo "Missing or insufficient permissions"

Se **você** vê tudo funcionando mas os **amigos** recebem `FirebaseError: Missing or insufficient permissions` (perfil, feed, chat, inbox), o problema está nas **Regras de Segurança do Firestore** — elas são avaliadas no servidor, no Console do Firebase, e nenhum código do site pode burlá-las.

Causa provável: as regras do seu projeto só liberam acesso à sua conta (ex.: `request.auth.uid == 'seu-uid'` ou e-mail fixo) **ou** o modo de teste do Firestore expirou (as regras com `request.time < timestamp.date(...)` vencem em 30 dias).

### Como resolver (2 minutos)

1. Acesse o [Console do Firebase](https://console.firebase.google.com) → seu projeto **good-vibes-8a13d**
2. **Firestore Database → Regras**
3. Cole o conteúdo do arquivo [`firestore.rules`](firestore.rules) deste repositório (versão refinada: cada usuário só escreve no próprio perfil, posts só alteram contadores, DM só entre os dois uids da sala, inbox só para o destinatário)
4. Clique em **Publicar**

Se preferir a versão simples (recomendada só para testes rápidos entre amigos):

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

Depois de publicar, peça para os amigos **recarregarem a página** (Ctrl+Shift+R). Nos logs vai aparecer `✅` no lugar dos erros. O app já mostra mensagens amigáveis em pt-BR quando as regras barram o acesso.

## 🧪 Teste de fumaça

```bash
npm install --no-save jsdom@24
node tests/smoke.mjs
```

Verifica boot do app, grade de apps, fluxo de desbloqueio → login simulado → abertura/fechamento de apps, lista de notificações e contador de caracteres do compositor.

## 🔒 Notas de segurança

- O chat usa AES **do lado do cliente** apenas como ofuscação; não é criptografia ponta-a-ponta real.
- As chaves da API (Firebase, Giphy, ImgBB, Cloudinary preset) são públicas por natureza em apps client-side; proteja-as por regras do Firestore e restrições de domínio/app.
- Recomenda-se configurar as regras do Firestore para leitura/escrita apenas de usuários autenticados.

## 🌐 Deploy (GitHub Pages)

Configuração → Pages → Branch `main` (ou o branch desejado) → `/ (root)`. O app já está pronto para ser servido estaticamente; o Service Worker só ativa em HTTPS (ou localhost).
