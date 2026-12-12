# Relógio de Bolso e Presilha — desenho da v11.2.0

> Resultado da entrevista hora por hora. Este desenho **substitui todos os mecanismos da v10.0.0**.
> **As sete etapas foram construídas** (v11.0.0): as doze horas funcionam no app. A **Presilha**, a segunda arma do Oblívio, entrou na v11.1.0 e foi ajustada na v11.2.0 (seção 7).

## 1. Base

- **Item:** Relógio de Bolso. O nome e o mostrador de ponteiro ficam; todo o resto foi refeito.
- **Unicidade:** existe um só no mundo. Quem carrega abre o app **Relógio** na tela inicial; quem perde o item perde o app e os poderes.
- **Forja:** o dono forja com um código secreto. O código passa a ser conferido pelas regras do banco de dados, não só pelo aparelho.
- **Escolha:** o ponteiro é arrastado até a hora; confirmar executa.
- **Alvo:** misto — cada hora decide quem atinge.
- **Energia:** 10 pontos, volta 10 por hora.
- **Idade:** começa aos 20; sobe 1 ano por minuto enquanto o app do portador está aberto; o Rejuvenescer (12h, grátis) baixa 8 anos; aos 60 o portador perde tudo.
- **Passar adiante ou guardar:** o portador entrega o Relógio a alguém (*Presentear*) ou abre mão dele sem perder a conta (*Guardar o Relógio*). Nos dois casos perde o app e os poderes, e quem fica com ele começa aos 20 anos; guardado, quem tiver o código do dono forja de novo.

## 2. As 12 horas

| Hora | Nome | Custo | Quem atinge | Tem volta |
|---|---|---|---|---|
| 1h | Impostor | 6 | pessoa escolhida | só o portador fecha |
| 2h | Olhos em você | 2 | pessoa escolhida | o portador encerra |
| 3h | Repassar | 4 | pessoa escolhida | o portador desfaz, ou alguém sem marca descobre |
| 4h | Chantagem | 3 | pessoa escolhida | o portador cancela antes do prazo |
| 5h | Pausa | 6 | todos, menos o portador | acaba sozinha |
| 6h | Ilusão | 3 | pessoa escolhida (todos veem) | o portador desfaz, ou ela quebra sozinha |
| 7h | Pirataria | 3 | pessoa escolhida | não tem |
| 8h | Teletransporte | 5 | conta de origem e conta de destino | não tem |
| 9h | Mecanismo | 5 | todos | acaba sozinha |
| 10h | Réplica | 4 | o portador (contra todos) | acaba sozinha |
| 11h | Comunicação | 1 | pessoa escolhida | o portador desfaz |
| 12h | Rejuvenescer | 0 | só o portador | não tem |

### 1h — Impostor (custo 6)
Você escolhe uma pessoa e cria uma **marca temporal**.
- Enquanto a marca existe, a pessoa escolhe de quem vai se passar: posts, comentários e mensagens saem com o nome e a foto de quem ela escolher. Quem abriu a marca também pode (a escolha dele fica na própria conta, no cartão da marca na tela inicial).
- Enquanto a marca existe, você não pode se rejuvenecer.
- Só você consome a marca, quando quiser.
- Ao consumir, **o app inteiro volta ao momento em que a marca foi ativada**, inclusive o que outras pessoas fizeram no intervalo.
- A volta **não tem prazo**: se o app fechar no meio, ela continua sozinha quando o app de quem abriu a marca abrir de novo (e, com o app aberto, de 30 em 30 segundos). O que é feito durante a volta não volta atrás.

### 2h — Olhos em você (custo 2)
Você escolhe uma pessoa. Por 2 h, ou até você encerrar, **você e quem você escolher** leem tudo dela: posts, baú, extrato e mensagens, inclusive as privadas. Somente leitura. Ela não fica sabendo.

### 3h — Repassar (custo 4)
Você escolhe uma pessoa e **uma das 12 horas** e põe nela uma marca. Ela usa o poder por conta própria, gastando a energia dela.
- Para quebrar: alguém sem marca usa o Olhos em você nela, descobre a marca e resolve um **enigma sobre os dados dela** (por exemplo, quantos posts ela tem ou qual é o último item do baú).

### 4h — Chantagem (custo 3)
Você escolhe uma pessoa e manda um **ultimato anônimo**, com valor e prazo definidos por você.
- Se ela pagar, está resolvido.
- Se não pagar até o prazo, é publicado tudo: mensagens, extrato, posts e o conteúdo do baú.
- Você só desfaz cancelando antes do prazo.

### 5h — Pausa (custo 6)
Por 5 minutos, **o app inteiro congela para todo mundo, menos para você**.
- Durante a pausa, você transfere gold e itens entre as contas, tirando e colocando.
- Quando a pausa acaba, as pessoas veem o que mudou, mas não sabem quem foi.

### 6h — Ilusão (custo 3)
Você escolhe uma pessoa e **monta o app falso dela**: nome, foto, gold, baú, posts e mensagens.
- Todos veem a ilusão, inclusive ela.
- Não tem prazo: dura até você desfazer, ou até ela tentar usar algo que a ilusão mostra — aí a ilusão se desfaz.

### 7h — Pirataria (custo 3)
Você escolhe uma pessoa, vê o baú dela e **copia até 3 itens** para o seu. Ela não fica sabendo. Não tem volta.

### 8h — Teletransporte (custo 5)
Você escolhe a conta de origem e a de destino, que pode ser você ou um terceiro, e **move o que quiser**: itens, gold, posts e mensagens.
- O que foi teleportado some da origem.
- A pessoa não fica sabendo. Não tem volta.

### 9h — Mecanismo (custo 5)
Por 6 h, você monta **máquinas** com itens emprestados dos baús de todo mundo, junto com os seus. Os itens não somem dos baús.
- A máquina faz o que você programar: qualquer ação que o app sabe fazer.
- Quando acaba, as máquinas se desfazem e os itens voltam.

### 10h — Réplica (custo 4)
Por 1 h, o **último poder usado contra você** — do Relógio ou de outra Arma do Oblívio — é anulado e fica guardado com você, para usar uma vez. Uma cópia por vez.

### 11h — Comunicação (custo 1)
Você escolhe uma pessoa e abre um **espaço reservado** entre vocês dois.
- Ela recebe sem saber quem você é, e pode responder.
- Nenhum outro poder lê nem publica o que está lá.
- Quando você desfaz, as mensagens se apagam para os dois.

### 12h — Rejuvenescer (grátis)
Só para você. Baixa 8 anos. Se você chegar aos 60, perde tudo, inclusive os poderes, e o Relógio fica guardado até alguém forjar de novo.

## 3. Decisões que tomei para fechar o desenho

Diga se alguma está errada.

1. **1h:** o Relógio em si (idade e energia do portador) não volta com a marca; volta todo o resto. O retorno alcança apenas o que foi criado ou alterado entre a abertura e o fechamento da marca. Contas novas criadas nesse intervalo não são apagadas.
2. **3h:** as horas repassáveis são 2h, 4h, 6h, 7h, 8h, 9h, 10h e 11h. A 1h, a 3h e a 12h não são repassadas. A pessoa marcada tem energia própria (10, +10 por hora).
3. **4h:** o vazamento é publicado no feed em nome do "Relógio de Bolso", sem o seu nome. O preço é em gold e o prazo é entre 5 minutos e 24 horas.
4. **5h:** durante a pausa, os tempos de cada um (trabalho, coleta, plantações, fornalha) param e depois continuam de onde pararam.
5. **6h:** a ilusão tem uma parte pública, que todos veem (nome, foto, texto dos posts e uma vitrine de gold e baú no perfil), e uma parte particular, que só ela vê (as mensagens e o app inteiro dela).
6. **7h:** de cada item escolhido você copia a quantidade que quiser. Itens únicos não podem ser copiados.
7. **8h:** posts e mensagens mudam de autor e passam a ser da conta de destino; comentários e curtidas vão junto. Itens únicos não podem ser teleportados.
8. **9h:** cada item emprestado dá à máquina uma ação no programa (3 itens = 3 ações). A máquina age em seu nome, no seu aparelho.
9. **10h:** a cópia guardada é usada de graça.
10. **12h:** aos 60, perdem-se posts, gold, itens do baú, o Relógio e os poderes. Perfil, cosméticos e o resto da conta ficam. A idade não desce abaixo de 20.

## 4. Riscos que você precisa conhecer

- **O portador vira superusuário.** Com "o Relógio muda a conta na hora", as regras do banco vão deixar o portador ler qualquer conversa, mover gold e itens e apagar o que for criado durante uma marca da 1h. Se a conta dele for invadida, o estrago é em todo mundo. Quem tem o código do dono consegue suspender o Relógio.
- **Hoje qualquer pessoa pode criar conta no app, e o código da forja (`oblivio`) está no código-fonte público.** Com os novos poderes, um estranho que crie uma conta e descubra o código poderia virar portador. Recomendo duas coisas: trocar o código por um segredo longo, conferido pelas regras; e desligar o cadastro aberto no Console do Firebase (Authentication → Settings → User actions).
- **As regras não conferem a lógica dos poderes** (custo, valores, se podia usar). Um portador que mexer no próprio app pode trapacear. É o preço de o efeito ser aplicado na hora.
- **Efeitos de tela** (5h, 6h, e a personificação da 1h) funcionam no aparelho de cada um: quem editar o próprio app pode não ver.
- **Sem navegador neste ambiente:** a conferência visual fica com você.

## 5. O que sai da v10.0.0

Saem os doze mecanismos da v10 (Fragmentado, Retrasar, Sanguessuga, Alarme, Acelerador, Estase, Eco, Âncora, Desvio, Fratura, Aurora e Crepúsculo), os golpes por presentes, os níveis, as habilidades, os ferimentos e os ciclos.

Ficam: o item único, a forja com código, o registro de unicidade e o mostrador de ponteiro.

## 6. Ordem de construção

Cada etapa termina com testes automáticos e um commit. As sete estão concluídas.

1. **Base:** dados, mostrador, energia, idade, forja e regras do banco.
2. **Leitura e movimento simples:** 2h, 11h e 7h.
3. **Movimento entre contas:** 8h e 5h.
4. **Marcas:** 3h e 10h.
5. **Interface:** 6h e 4h.
6. **Volta no tempo:** 1h.
7. **Automação:** 9h.

## 7. Presilha (v12.0.0) — a segunda arma do Oblívio: joias numa grade

A Presilha 🧷 é a outra arma do Oblívio. O dono escolheu: **existe uma só no mundo**, é **barata** de criar, **fragmentos viram joias**, **mais joias de um tipo encaixadas deixam a skill mais forte** e **joias diferentes lado a lado formam uma skill combinada** — não existe liberação de vez.

- **Como nasce:** na Mesa de Trabalho, com 1 Barra de Cobre e 1 Quartzo (a barra em cima, o quartzo embaixo). O registro de unicidade (`oblivion_weapons/arma_presilha`) guarda quem está com ela, a caixa (as 11 joias, de 0 a 3 de cada), a grade (12 encaixes, 4 por linha) e o último rastro coletado.
- **Uma arma exclui a outra:** quem está com o Relógio não cria a Presilha; quem está com a Presilha não forja o Relógio; a Presilha não é entregue a quem está com o Relógio.
- **Rastros:** cada uso de uma hora deixa um rastro (a hora, quando começou, até quando vale e qual documento é o efeito), escrito pelo app de quem usou. A magia que já estava ativa quando a Presilha nasce também vira rastro. O que já tinha acabado não entra. Rastro nunca é apagado.
- **Joias:** quem está com a Presilha **coleta os rastros** (um a um, ou todos de uma vez). Cada rastro coletado dá **1 joia da hora**, que fica na **caixa** — no máximo 3 de cada tipo, contando as que estão na grade. Joia solta na caixa não libera nada.
- **Grade:** 12 encaixes. Encaixar tira a joia da caixa; devolver, trocar, mover e trocar de lugar passam pelas regras, que conferem um encaixe por vez.
- **Nível:** quantas joias do mesmo tipo estão **encaixadas** é o nível da skill — 1, 2 ou 3. O nível 2 é o que o Relógio faz; o nível 3 rende mais. 1h (marca): não muda de tamanho. 2h: Olhos por 1 h, 2 h ou 3 h. 4h: Chantagem com prazo de até 6 h, 12 h ou 24 h. 5h: Pausa de 3, 5 ou 8 min. 6h: Ilusão com até 3, 5 ou 8 posts e mensagens. 7h: Pirataria de até 2, 3 ou 5 itens. 8h: Teletransporte de até 15, 30 ou 50 posts, 60, 120 ou 200 mensagens e 8, 15 ou 25 privadas. 9h: 1, 2 ou 3 máquinas de até 6, 9 ou 12 passos. 10h: Réplica por 30 min, 1 h ou 2 h. 11h: mensagens de até 1000, 1500 ou 2000 caracteres.
- **Usar:** as horas 1h, 2h, 4h, 5h, 6h, 7h, 8h, 9h, 10h e 11h podem ser usadas como se fosse o portador. **Usar gasta todas as joias encaixadas daquele tipo** (as da caixa ficam). Não gasta a energia do Relógio e não deixa rastro. A 3h não se usa (a Presilha não empresta horas) e a 12h é a idade do próprio Relógio.
- **Skill combinada:** duas joias **diferentes lado a lado** (na horizontal ou na vertical) formam um par: as duas horas acontecem em um só procedimento, cada uma no seu nível, sem bônus extra. A 1h age por último. Só é gasta a joia cuja parte funcionou.
- **Ler tudo:** quem tem 1 joia da 2h ou da 8h encaixada lê as conversas privadas e os extratos de todo mundo. Ler não gasta.
- **2h depois de gastar as joias:** o olhar continua funcionando. Sem a lista geral de conversas, o app procura sala por sala (até 40 salas, a da própria portadora primeiro) e guarda para quem olha junto só as que têm mensagens (no máximo 20).
- **8h:** move gold, itens, posts e mensagens — inclusive as privadas. Na pausa aberta pela Presilha, **cada transferência gasta todas as joias da 8h encaixadas**.
- **9h:** com joia da 9h encaixada, a Presilha monta máquinas; sem, só mexe nas que já montou (um ciclo roda, uma acaba), sem aumentar a lista nem os passos.
- **Desfazer:** 1h, 2h, 3h, 4h, 5h, 6h, 9h, 10h e 11h — a magia em andamento de qualquer um, gastando as joias encaixadas da hora. A 7h e a 8h não têm volta. Na 1h, só a marca **aberta**; a que já está voltando termina sozinha com quem a abriu.
- **Trocar de mãos:** só pelo app Presilha (*Presentear* ou *Guardar a Presilha*). Guardada, quem montar a receita de novo fica com ela; as joias e a grade vão junto.
- **Registro antigo (v11.2):** quem estava com a Presilha na v11.2 começa com até 3 joias de cada hora na caixa e a grade vazia.
- **Regras do banco (v6.9.0):** a coleção `oblivion_trails`, o registro da Presilha (a grade é uma lista de 12) e `isClipHolder()` nas regras que já existiam. Sem publicar, a Presilha não é criada.
