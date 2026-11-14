# Política de privacidade da Judy · Judy's privacy policy · Política de privacidad de Judy

[Português](#português) · [English](#english) · [Español](#español)

_Última atualização / Last updated / Última actualización: 3 nov 2026._

---

## Português

A Judy é um bot de moderação e utilidades para o Stoat (com IA só na moderação). Esta
política vale para a instância oficial, mantida pelo autor do projeto (GhisoOF). Quem
roda a sua própria Judy é responsável pela própria instância e deve publicar a sua
política.

**Contato:** [issues do repositório](https://github.com/GhisoOF/stoat_bot/issues).

### O que a Judy guarda, e por quanto tempo

| O quê | Quando | Por quanto tempo |
|---|---|---|
| Avisos e punições | quando a moderação de um servidor age | enquanto forem relevantes (os avisos zeram depois de 30 dias sem um novo) |
| Silêncio por causa do perfil: o servidor, a conta, **quais partes** do perfil apitaram (ex. "bio") e o motivo — nunca o conteúdo | quando o filtro de perfil silencia alguém | até a pessoa trocar o que apitou (no máximo 28 dias) |
| **Casos duvidosos com a staff do servidor**: o servidor, a pessoa, o canal e a mensagem (ou a parte do perfil, ex. "bio"), a categoria, a nota do detector, um hash da imagem (não permite reconstruí-la) ou uma impressão do texto (em texto curto, como um nome ou uma frase curta, ela **permite remontar o texto**: é tratada como a impressão de treino), a impressão de treino (ver abaixo) e o alerta enviado à staff | quando a moderação automática fica em dúvida (certeza média ou baixa, ou dois detectores discordam): ninguém é punido e a staff **daquele servidor** recebe um alerta com ✅/❌ no canal de alertas do sentinela (sem ele, no canal de log; sem nenhum dos dois, nada é enviado nem guardado) | esperando a staff: no máximo **14 dias**. Julgado: a pessoa, o canal, a mensagem e o alerta saem na hora; fica só o hash da imagem, a categoria, o tipo, a nota, o veredito, o servidor e as datas — vale só naquele servidor (a impressão do texto e a impressão de treino ficam até 7 dias depois do alerta, ligadas à pessoa só por um pseudônimo, para o `&privacidade apagar` as achar; depois disso um texto parecido já não herda o veredito); ficam só os 500 mais recentes de cada servidor e categoria, e tudo sai 30 dias depois de a Judy sair dele. O alerta em si fica no canal do servidor (é do Stoat) |
| **Amostra diária do dono do bot**: o servidor, a pessoa, o canal e a mensagem, a categoria, a nota do detector, o que o bot fez, um trecho de até 300 caracteres e, se for imagem, o link de origem dela no Stoat e um hash perceptual (imagem de perfil) ou um resumo do tamanho e das dimensões do arquivo (imagem numa mensagem) — nunca a imagem nem a descrição que o modelo fez dela | as **decisões dos detectores que julgam** — o sentinela e o filtro de ódio nas mensagens, os temas, as imagens e o perfil —, quando o bot puniu ou alertou a staff (por padrão todas, até o teto), e uma **amostra aleatória de 2%** do que eles olharam e não puniram, de todos os servidores. No máximo **3 casos por servidor por dia e 40 por dia** no total; com o teto cheio, a vaga é sorteada entre os candidatos do dia (não fica com quem chegou primeiro) e o caso que perde a vaga é apagado na hora. As regras fixas (convite, link da lista, caixa alta, spam, repetição, caracteres) não entram. O resto **não é guardado** | trecho, link, impressão do texto e impressão de treino: **7 dias** — com 7 dias, a mensagem do caso na DM do dono é editada para tirar o trecho e o link. Caso não julgado: **14 dias**. Amostra não escolhida para o dia: apagada na mesma noite. Caso julgado: depois de 7 dias fica só o hash da imagem, a categoria, a nota e o veredito — sem pessoa nem servidor (nem o código/pseudônimo dele) |
| **Segunda análise do dono do bot**: o mesmo que a amostra, e o motivo | à parte da amostra, só os casos que deram problema: a staff desfez uma punição automática da Judy (`&unban`, `&untimeout`, ↩️, liberar), marcou ❌ num alerta, os detectores discordaram ou a punição falhou (quarentena) — no máximo 10 por dia e 3 por servidor. Para saber que uma punição desfeita era automática, a Judy lembra a última punição automática de cada pessoa em cada servidor **só na memória do processo** (só o trecho, nunca o texto inteiro nem a impressão de treino), por até 7 dias ou até ela reiniciar; e, de cada alerta que espera a staff, o trecho de até 300 caracteres e o link de origem da imagem — também só na memória, até 14 dias (para o caso do ❌) | os mesmos prazos da amostra |
| **Impressão de treino**: os pedaços de palavra do texto (sequências de 3 a 5 letras, palavras e pares de palavras) passados por hash para números; menções, links, IDs e números (telefone, valores) viram marcadores antes | quando um caso de **texto** (mensagem, tema, texto do perfil) entra na amostra, na segunda análise ou num alerta à staff; imagem não tem. **Ela permite reconstruir a mensagem** (testando pedaços candidatos), por isso é tratada como o próprio texto. Os casos julgados pelo dono **treinam** o classificador de texto; os julgados pela staff **só medem** o acerto, nunca treinam. O programa de teste do dono lê os casos julgados num arquivo ao lado do banco, sem servidor nem pessoa, e não guarda as linhas nem as impressões: soma tudo no treino e as descarta. O que fica é o **modelo** (pesos somados de muitos casos), que não guarda os casos um a um — mas **não há garantia formal de anonimato** (numa rodada com um só caso novo, ele pesa sozinho) | o mesmo prazo do trecho: **7 dias** depois do registro, em todo caso (amostra, segunda análise e staff); `&privacidade apagar` a apaga enquanto ela existir |
| Lista global de bans (ID, nome, motivo, servidor de origem) | quando alguém é banido em **qualquer** servidor que tenha a Judy. Os outros servidores veem só "banido em N servidores" e a data — nunca o motivo nem de qual servidor; ban automático do automod só gera alerta | enquanto for relevante; sai quando o servidor de origem remove a Judy |
| Lista de quem o ban global deve ignorar (ID, nome, motivo e quem pôs) | quando o dono do bot tira alguém da lista global para não voltar a entrar | enquanto for relevante (o dono do bot pode tirar) |
| XP e nível (a contagem de mensagens, não o texto) | só nos servidores que **ligaram** o XP — a Judy avisa ao ligar, e `&privacidade xp sair` deixa você de fora | até você sair, apagar, ou o servidor zerar |
| A marca de que você saiu do XP (o servidor e a sua conta, sem mais nada) | quando você usa `&privacidade xp sair` | até você voltar (`&privacidade xp voltar`) ou a Judy sair do servidor; o `&privacidade apagar` não a tira, para o XP não voltar a contar |
| Saldo da economia | quando **você** usa a economia | até você apagar (`&privacidade apagar`) ou o servidor zerar |
| Palavras usadas como comando que não existe: só a palavra normalizada, por servidor e mês (sem quem digitou nem a mensagem), no máximo 200 por servidor; e quantas vezes cada comando é usado (sem servidor nem pessoa). Só o dono do bot vê, para descobrir comandos que faltam | quando alguém digita o prefixo com uma palavra | **30 dias** (as palavras) |
| Tickets (quem abriu, motivo, situação) e a transcrição, enviada ao canal de log de tickets do servidor ao fechar | quando você abre um ticket | enquanto o servidor tiver a Judy. O `&privacidade apagar` apaga do banco da Judy o **motivo** que você escreveu ao abrir; o registro do ticket (quem abriu, quando, a categoria, a situação e quem fechou) fica para a staff, sem o texto. A descrição e a mensagem de abertura do canal do ticket e a transcrição já enviada ao canal de log são do servidor: a Judy não as apaga — fale com a staff do servidor ou com o operador |
| Configuração do servidor (canais, cargos, módulos) | sempre | até 30 dias depois de a Judy sair do servidor |
| Relatório de ataques ao operador | só se o servidor **aderir** (`&config log relatorio on`), e **anônimo**: o servidor vira um código, e só entram bans, punições, raids e imagens suspeitas — sem nomes, IDs nem conversa. Nos servidores do próprio operador, o relatório é completo. Sai do código (sem modelo de IA nem trecho de conversa) e chega ao operador por **mensagem privada com a Judy**, nunca num canal | 48 horas |
| Log técnico do bot (eventos e erros, com os IDs trocados por **pseudônimos**). O filtro do automod não grava a mensagem, mas grava o que ele achou nela: os sinais e os termos que casaram, a frase de motivo que o juiz dos temas escreveu e, no filtro de imagens, a descrição que o modelo fez da imagem (até 500 caracteres; pode citar o texto escrito nela); trechos curtos das mensagens e dos comandos só entram com a depuração ligada pelo dono do bot (`&automod debug`, desligada por padrão) | sempre | tamanho limitado — os mais antigos saem primeiro |
| Imagens de teste que o dono do bot envia na DM com a Judy (`&bateria`): só o link do anexo no Stoat, a categoria que ele dá e os metadados do anexo que o Stoat informa (nome, tipo, tamanho, largura e altura) — **nunca a imagem**: a Judy não baixa nem copia; o programa de teste da moderação de imagem do dono lê esses links num arquivo ao lado do banco e abre cada imagem no Stoat na hora | só quando o dono do bot manda imagens com `&bateria` na DM com a Judy (no máximo 5000) | até o dono remover (`&bateria remover` ou `limpar`) |
| Frases de exemplo que o dono do bot escreve na DM com a Judy (`&frase`): o texto como ele mandou (até 2000 caracteres), o rótulo que ele dá (golpe, ameaça, ódio, chocante ou ok) e a data — **sem autor, sem servidor e sem canal**. Ficam num arquivo ao lado do banco, que o programa de treino do dono lê para treinar e medir o classificador de texto. Guardar a frase não age sobre ninguém. Se o dono copiar a frase de uma mensagem, o que estiver escrito nela (um nome de usuário, por exemplo) fica como texto, e o `&privacidade apagar` não alcança essas frases (elas não têm pessoa registrada) | só quando o dono do bot manda `&frase` com um rótulo e um texto na DM com a Judy (no máximo 5000) | até o dono remover (`&frase remover`) |
| Comandos do dono do bot num servidor que não é dele | quando ele usa um comando ali, ou age nele pela DM com a Judy (os comandos só dele — painel, lista global, lista de bloqueio, amostra, imagens de teste, frases de exemplo — só funcionam na DM; os que mexem num servidor recebem o ID dele) | vão para o **canal de log daquele servidor**, para a staff ver |
| O texto das respostas em páginas (as listas com ◀ ▶: bans, avisos, ajuda, os casos na DM do dono do bot) e quem as pediu, para as setas continuarem funcionando depois de um reinício | quando uma resposta tem mais de uma página | **7 dias**; as que você abriu saem com o `&privacidade apagar` |
| Cópias de segurança do banco | a cada atualização do bot | **30 dias** |

Em 2 nov 2026 a conversa com a Judy e o RPG saíram, e os dados deles foram apagados do
banco nessa atualização: a memória da IA, o histórico da conversa, os fatos, o perfil
mapeado, os pedidos de silêncio e as respostas ao pedido de memória; e todos os
personagens, itens, moedas, aliados, ofertas e duelos do RPG, de todas as eras. A
contagem do teto de imagens geradas (um arquivo ao lado do banco) é apagada na primeira
subida. As cópias de segurança de antes saem no prazo delas (30 dias).

### O que a Judy lê e não guarda

- **Mensagens**, para o automod e a moderação por IA dos servidores que as ligaram. Com
  os temas proibidos ligados, a Judy guarda as últimas mensagens de cada canal (até 12,
  dos últimos 15 minutos, até 300 caracteres cada) só na memória do processo; quando a
  nota de uma mensagem passa do limiar, o juiz (o modelo local) lê a mensagem e até 8
  dessas anteriores, com quem escreveu trocado por uma letra (A, B…). Nada vai ao banco.
- **A forma reduzida das últimas mensagens de cada pessoa** (só letras e números, de
  qualquer escrita, em minúsculas e sem acento), para o anti-duplicata comparar uma com
  a outra: as últimas 40 de cada pessoa em cada servidor, na memória do processo (só as
  da janela do anti-duplicata, 2 minutos por padrão, contam; um reinício apaga). Nada
  vai ao banco.
- **Trechos das mensagens com sinal de dano a pessoas** (desafio perigoso, autolesão,
  humilhação, exposição de dados, ameaça, ódio, convite para outro servidor), nos
  servidores com o sentinela ligado: até 140 caracteres de cada uma, por pessoa e
  servidor, pelas últimas 12 horas (no máximo 50 por pessoa), só na memória do processo
  — é o que a staff daquele servidor recebe (os 6 últimos) quando o padrão se repete.
  Nada vai ao banco e um reinício apaga; o `&privacidade apagar` não alcança a memória:
  eles saem sozinhos em até 12 horas.
- **A escrita do texto** (latina, cirílica, árabe…) é calculada na hora. Quando não é a
  latina, só aparece como um sinal (`escrita_nao_coberta`) no alerta à staff e no log de
  punições daquele servidor (e no log de depuração da máquina, se o operador o ligar).
- **O classificador de texto** (um modelo pequeno, na máquina do operador, só quando há
  o arquivo do modelo) dá à mensagem que o automod já analisa uma nota a mais: nada sai
  da máquina e ele não guarda nada — o resultado só entra na nota, como os outros
  sinais.
- **Quanto tempo o automod leva por mensagem**: só os tempos, somados por hora, na
  memória do processo (as últimas 3 horas; um reinício zera), sem pessoa, servidor,
  canal nem texto. Só o operador vê (relatório por hora e painel dos servidores, por
  mensagem privada).
- **Imagens**, quando um servidor liga o filtro de imagens: um modelo de visão (na
  máquina do operador) descreve a imagem; nada é guardado — exceto quando a imagem entra
  na amostra do dono (a linha da tabela acima): aí ficam o link de origem dela no Stoat e
  um resumo do tamanho do arquivo, nunca a imagem nem a descrição.
- **O perfil de quem entra ou troca o perfil**, nos servidores com o filtro de perfil
  ligado (`&automod sentinela avatar`): a foto (a do perfil e a do servidor), o banner,
  a bio, o nome de exibição, o apelido e o status. O texto passa pelo mesmo filtro das
  mensagens e por uma checagem de desenho feito de caracteres (braille, blocos); a foto
  e o banner, pelo modelo de visão e por uma impressão da imagem (um número de 64 bits
  que não permite reconstruí-la). Nome, status e fotos vêm do que o Stoat já manda à
  Judy; a bio e o banner, do aviso de troca do Stoat e, quando alguém entra, de **uma**
  consulta ao perfil. Nada disso vai para o banco, exceto os casos duvidosos com a
  staff, a amostra do dono e a segunda análise (ver as linhas acima); o resto fica só na
  memória do processo, para não analisar de novo — a bio e o banner por 6 horas, o
  resultado de cada imagem por 6 horas, a impressão da imagem por 24 horas. A Judy nunca
  republica a imagem nem o texto do perfil: a staff recebe só o que apitou e a descrição
  do modelo.
- **Voz nas calls**: o texto lido em voz alta (TTS) não é guardado.

### Para onde os dados vão

- A IA da instância oficial (só na moderação: o juiz dos temas proibidos e a visão das
  imagens e do perfil) roda **na máquina do operador** (modelo local); nada vai a
  empresas ou serviços de IA de fora.
- Quando o DNS da máquina falha, os nomes dos sites consultados vão a um DNS público
  (Cloudflare/Google).
- Música: o link ou o nome pedido vai ao YouTube, SoundCloud ou Spotify. A conta do
  operador só é usada quando um vídeo pede confirmação de idade.
- **Canal de log do servidor** (só onde a staff configurou um, com `&config log`): quando
  uma mensagem é apagada, o texto dela (até 500 caracteres) e uma **cópia da mídia**
  (imagem ou vídeo de até 10 MB; no máximo 3 por mensagem e 3 por autor a cada 10 min)
  são publicados ali e ficam lá até a staff apagar. A mídia de uma mensagem que o
  **automod** apagou nunca é copiada (o log só diz quantos anexos havia), e sem canal de
  log nada é baixado.
- A Judy lê os feeds RSS que o servidor cadastrou (`&rss`).
- Webhooks: o que um serviço de fora (GitHub, Crafty…) manda ao gancho é publicado no
  canal escolhido pela staff, sem menções em massa nem links disfarçados.
- A bateria de teste do dono do bot pode mandar resumos à DM dele por um canal interno da
  máquina (só dentro do container, com chave; ele liga e desliga com `&bateria avisos`), sem
  dados de usuários: a bateria usa mensagens e imagens de teste.
- O que a Judy escreve nos canais (inclusive o canal de log de um servidor) fica no
  próprio Stoat.
- Os **casos duvidosos** ficam com a staff do servidor onde aconteceram: o alerta, com
  ✅/❌, vai só ao canal da staff daquele servidor e nunca republica a imagem, o desenho
  nem o texto do perfil (vale a menção à pessoa, o canal, o ID da mensagem e a descrição
  do modelo). Só conta a reação de quem modera ali: ✅ aplica a ação do módulo, e o log
  do servidor diz quem decidiu; ❌ não pune ninguém. O que a staff decide ensina a Judy
  só naquele servidor (casos parecidos e o limiar dali); no modelo global, só mede o
  acerto (pela impressão de treino, sem servidor) e nunca treina; um ban aplicado pelo ✅
  entra na lista global de bans, como qualquer ban. As punições manuais da staff não vão
  para o dono do bot. Quando a staff marca ❌ num alerta ou desfaz uma punição automática
  da Judy, o caso vai também à segunda análise do dono, que nunca muda o que ela
  decidiu.
- A **amostra diária** chega só ao dono do bot, por mensagem privada com a Judy — nunca
  num canal. O servidor aparece como um código (pseudônimo); a imagem nunca é copiada
  nem reenviada: ele a abre pelo link de origem no Stoat. Até 10 casos por dia,
  sorteados, em rodízio entre os servidores (um de cada, depois o segundo de cada…). O
  veredito dele mede o acerto, calibra o padrão global da moderação e treina o
  classificador de texto (só com a impressão de treino) — nunca age sobre ninguém nem
  muda o que a staff de um servidor decidiu. À parte, a **segunda análise** (🔁) chega do
  mesmo jeito, com as mesmas regras, até 10 por dia; esse veredito só treina (não entra
  no acerto nem no limiar) e não desfaz nada. O arquivo que ele pode exportar não tem
  nome, ID de pessoa nem de servidor (imagem só como hash). Os comandos do dono do bot
  (`&caso`, `&servidores`, `&bateria`, `&frase`, os dele no `&banglobal` e na lista de
  bloqueio)
  só funcionam na DM com a Judy. O caso fica pelo prazo acima; com `&privacidade
  apagar`, sai dele a sua conta, o canal, a mensagem, o trecho, a impressão do texto, o
  link, a impressão de treino e o código do servidor, e a mensagem do caso na DM do dono
  é editada para tirar o trecho e o link. Num desenho feito de caracteres no perfil, o
  trecho é só um resumo em números e o idioma do texto ao lado, **nunca o desenho** nem
  o texto.
- Nada é vendido nem usado para anúncios.

### Seus direitos

- `&privacidade` — o que a Judy guarda sobre você (inclusive quantos tickets você abriu,
  e de quando), e o link desta política.
- `&privacidade xp sair` — o seu XP neste servidor é apagado e para de contar
  (`&privacidade xp voltar` volta a contar, do zero).
- `&privacidade apagar` — apaga **tudo** o que é seu (XP e saldo), em todos os
  servidores, tira você dos casos da amostra e da segunda análise do dono do bot (com a
  impressão de treino deles) e apaga os casos duvidosos seus que ainda esperam a staff
  de um servidor, as respostas em páginas que você abriu e o motivo que você escreveu ao
  abrir tickets. A impressão do texto desses
  casos sai junto. **Ficam**: os registros de
  moderação dos servidores (avisos, punições, o silêncio por causa do perfil, a lista
  global de bans e a de quem ela deve ignorar), o registro dos seus tickets (quem abriu,
  quando e quem fechou — sem o motivo que você escreveu) e a marca de que você saiu do XP; o `&privacidade`
  mostra quantos há de cada. Para esses, fale com a staff do servidor ou com o operador.

---

## English

Judy is a moderation and utility bot for Stoat (with AI only in moderation). This policy
covers the official instance, run by the project's author (GhisoOF). Anyone running
their own Judy is responsible for that instance and should publish their own policy.

**Contact:** [repository issues](https://github.com/GhisoOF/stoat_bot/issues).

### What Judy keeps, and for how long

| What | When | For how long |
|---|---|---|
| Warnings and punishments | when a server's moderation acts | while relevant (warnings reset after 30 days without a new one) |
| Timeout because of the profile: the server, the account, **which parts** of the profile were flagged (e.g. "bio") and the reason — never the content | when the profile filter silences someone | until the person changes what was flagged (28 days at most) |
| **Doubtful cases with the server's staff**: the server, the person, the channel and the message (or the part of the profile, e.g. "bio"), the category, the detector's score, an image hash (it can't rebuild the image) or a text fingerprint (for a short text, such as a name or a short sentence, it **can be used to rebuild the text**: it is handled like the training fingerprint), the training fingerprint (see below) and the alert sent to the staff | when automatic moderation is unsure (medium or low certainty, or two detectors disagree): nobody is punished and the staff **of that server** gets an alert with ✅/❌ in the sentinel's alert channel (without one, in the log channel; without either, nothing is sent or kept) | waiting for the staff: **14 days** at most. Judged: the person, the channel, the message and the alert are removed right away; only the image hash, the category, the type, the score, the verdict, the server and the dates remain — it only counts on that server (the text fingerprint and the training fingerprint stay up to 7 days after the alert, linked to the person only by a pseudonym, so `&privacy delete` can find them; after that a similar text no longer inherits the verdict); only the 500 most recent per server and category are kept, and everything goes 30 days after Judy leaves it. The alert itself stays in the server's channel (it's Stoat's) |
| **Bot owner's daily sample**: the server, the person, the channel and the message, the category, the detector's score, what the bot did, an excerpt of up to 300 characters and, for images, the image's original Stoat link and a perceptual hash (profile image) or a digest of the file's size and dimensions (image in a message) — never the image or the model's description of it | the **decisions of the detectors that judge** — the sentinel and the hate filter on messages, topics, images and profiles —, when the bot punished or alerted the staff (by default all of them, up to the cap), and a **2% random sample** of what they looked at and didn't punish, from every server. At most **3 cases per server per day and 40 per day** in total; when the cap is full, the slot is drawn among the day's candidates (it doesn't go to whoever came first) and the case that loses its slot is deleted right away. Fixed rules (invites, listed links, caps, spam, repetition, characters) don't go in. The rest **isn't kept** | excerpt, link, text fingerprint and training fingerprint: **7 days** — at 7 days, the case's message in the owner's DM is edited to remove the excerpt and the link. Unjudged case: **14 days**. Sample not picked for the day: deleted that same night. Judged case: after 7 days only the image hash, the category, the score and the verdict remain — no person, no server (not even its code/pseudonym) |
| **Bot owner's second review**: the same as the sample, and the reason | apart from the sample, only the cases that went wrong: the staff undid an automatic punishment by Judy (`&unban`, `&untimeout`, ↩️, release), marked ❌ on an alert, the detectors disagreed or the punishment failed (quarantine) — at most 10 a day and 3 per server. To know that an undone punishment was automatic, Judy remembers each person's last automatic punishment on each server **only in the process memory** (only the excerpt, never the whole text or the training fingerprint), for up to 7 days or until she restarts; and, for each alert waiting for the staff, the excerpt of up to 300 characters and the image's original link — also only in memory, up to 14 days (for the ❌ case) | the same periods as the sample |
| **Training fingerprint**: the text's word pieces (runs of 3 to 5 letters, words and word pairs) hashed into numbers; mentions, links, IDs and numbers (phone numbers, amounts) become placeholders first | when a **text** case (message, topic, profile text) enters the sample, the second review or a staff alert; images have none. **It can be used to rebuild the message** (by trying candidate pieces), so it's treated as the text itself. Cases judged by the owner **train** the text classifier; those judged by the staff **only measure** accuracy, never train. The owner's test program reads the judged cases from a file next to the database, with no server or person, and doesn't keep the lines or the fingerprints: it adds everything into the training and discards them. What remains is the **model** (weights summed over many cases), which doesn't keep cases one by one — but **there's no formal guarantee of anonymity** (in a run with a single new case, that case weighs alone) | the same period as the excerpt: **7 days** after it's recorded, in every case (sample, second review and staff); `&privacy delete` deletes it while it exists |
| Global ban list (ID, name, reason, origin server) | when someone is banned on **any** server that has Judy. Other servers only see "banned on N servers" and the date — never the reason or which server; an automod automatic ban only raises an alert | while relevant; removed when the origin server removes Judy |
| List of people the global ban must ignore (ID, name, reason and who added them) | when the bot owner takes someone off the global list so they don't get listed again | while relevant (the bot owner can remove it) |
| XP and level (the message count, not the text) | only on servers that **turned XP on** — Judy announces it, and `&privacy xp leave` keeps you out | until you leave, delete it, or the server resets it |
| The mark that you left XP (the server and your account, nothing else) | when you use `&privacy xp leave` | until you come back (`&privacy xp back`) or Judy leaves the server; `&privacy delete` doesn't remove it, so XP doesn't start counting again |
| Economy balance | when **you** use the economy | until you delete it (`&privacy delete`) or the server resets it |
| Words used as a command that doesn't exist: only the normalized word, per server and month (not who typed it nor the message), at most 200 per server; and how many times each command is used (no server or person). Only the bot owner sees it, to find missing commands | when someone types the prefix with a word | **30 days** (the words) |
| Tickets (who opened, reason, status) and the transcript, sent to the server's ticket log channel on close | when you open a ticket | while the server has Judy. `&privacy delete` erases from Judy's database the **reason** you wrote when opening; the ticket record (who opened, when, the category, the status and who closed) stays for the staff, without the text. The ticket channel's description and opening message and the transcript already sent to the log channel belong to the server: Judy doesn't delete them — talk to the server's staff or to the operator |
| Server configuration (channels, roles, modules) | always | until 30 days after Judy leaves the server |
| Attack report to the operator | only if the server **opts in** (`&config log report on`), and **anonymous**: the server becomes a code, and only bans, punishments, raids and suspicious images go in — no names, IDs or conversation. On the operator's own servers, the report is complete. It comes from the code (no AI model, no conversation excerpts) and reaches the operator by **direct message with Judy**, never in a channel | 48 hours |
| Bot technical log (events and errors, with IDs replaced by **pseudonyms**). The automod filter doesn't record the message, but it records what it found in it: the signals and terms that matched, the one-sentence reason the topic judge wrote and, for the image filter, the model's description of the image (up to 500 characters; it may quote text written in it); short excerpts of messages and commands only go in with debugging turned on by the bot owner (`&automod debug`, off by default) | always | size-capped — the oldest goes first |
| Test images the bot owner sends in their DM with Judy (`&testset`): only the attachment's Stoat link, the category they give and the attachment's metadata as Stoat reports it (name, type, size, width and height) — **never the image**: Judy doesn't download or copy it; the owner's image moderation test program reads those links from a file next to the database and opens each image on Stoat when it runs | only when the bot owner sends images with `&testset` in their DM with Judy (at most 5000) | until the owner removes them (`&testset remove` or `clear`) |
| Example phrases the bot owner writes in their DM with Judy (`&phrase`): the text as they sent it (up to 2000 characters), the label they give (scam, threat, hate, shocking or ok) and the date — **no author, no server and no channel**. They stay in a file next to the database, which the owner's training program reads to train and measure the text classifier. Storing a phrase acts on no one. If the owner copies the phrase from a message, whatever is written in it (a username, for example) stays as text, and `&privacy delete` doesn't reach these phrases (no person is recorded with them) | only when the bot owner sends `&phrase` with a label and a text in their DM with Judy (at most 5000) | until the owner removes them (`&phrase remove`) |
| The bot owner's commands on a server that isn't theirs | when they use a command there, or act on it from their DM with Judy (their own commands — panel, global list, blocklist, sample, test images, example phrases — only work in that DM; the ones that change a server take its ID) | go to **that server's log channel**, for its staff to see |
| The text of paged replies (the lists with ◀ ▶: bans, warnings, help, the cases in the bot owner's DM) and who asked for them, so the arrows keep working after a restart | when a reply has more than one page | **7 days**; the ones you opened are removed by `&privacy delete` |
| Database backups | on each bot update | **30 days** |

On 2 Nov 2026 chatting with Judy and the RPG were removed, and their data was deleted
from the database in that update: the AI memory, the chat history, the facts, the
mapped profiles, the silence requests and the answers to the memory request; and every
RPG character, item, coin, ally, offer and duel, from every era. The generated-image
cap count (a file next to the database) is deleted on the first start. The backups from
before go after their usual period (30 days).

### What Judy reads and doesn't keep

- **Messages**, for the automod and AI moderation on servers that enabled them. With
  banned topics on, Judy keeps each channel's latest messages (up to 12, from the last
  15 minutes, up to 300 characters each) only in the process memory; when a message's
  score passes the threshold, the judge (the local model) reads the message and up to 8
  of those before it, with whoever wrote each one replaced by a letter (A, B…). Nothing
  goes to the database.
- **A reduced form of each person's latest messages** (only letters and numbers, in any
  script, lowercase and without accents), so the anti-duplicate can compare them: the
  last 40 per person on each server, in the process memory (only those within the
  anti-duplicate window, 2 minutes by default, count; a restart erases them). Nothing
  goes to the database.
- **Excerpts of messages with a sign of harm to people** (dangerous challenge,
  self-harm, humiliation, exposing someone's data, threat, hate, an invite to another
  server), on servers with the sentinel on: up to 140 characters of each, per person and
  server, for the last 12 hours (at most 50 per person), only in the process memory — it
  is what that server's staff receives (the last 6) when the pattern repeats. Nothing
  goes to the database and a restart erases them; `&privacy delete` doesn't reach the
  memory: they go on their own within 12 hours.
- **The text's script** (Latin, Cyrillic, Arabic…) is worked out on the spot. When it
  isn't Latin, it only shows up as a signal (`escrita_nao_coberta`) in the staff alert
  and in that server's punishment log (and in the machine's debug log, if the operator
  turns it on).
- **The text classifier** (a small model, on the operator's machine, only when the model
  file is there) gives the message the automod already analyzes one more score: nothing
  leaves the machine and it keeps nothing — the result only goes into the score, like
  the other signals.
- **How long the automod takes per message**: only the times, added up per hour, in the
  process memory (the last 3 hours; a restart clears them), with no person, server,
  channel or text. Only the operator sees them (hourly report and servers panel, by
  direct message).
- **Images**, when a server enables the image filter: a vision model (on the operator's
  machine) describes the image; nothing is kept — except when the image enters the
  owner's sample (the table row above): then its original Stoat link and a digest of the
  file size are kept, never the image or the description.
- **The profile of whoever joins or changes their profile**, on servers with the profile
  filter on (`&automod sentinel avatar`): the picture (profile and server picture), the
  banner, the bio, the display name, the nickname and the status. The text goes through
  the same filter as messages and a check for drawings made of characters (braille,
  blocks); the picture and the banner through the vision model and an image fingerprint
  (a 64-bit number that can't rebuild the image). Name, status and pictures come from
  what Stoat already sends Judy; the bio and the banner from Stoat's change notice and,
  when someone joins, from **one** profile lookup. None of it goes to the database,
  except the doubtful cases with the staff, the owner's sample and the second review
  (see the rows above); the rest stays only in the process memory, so it isn't analysed
  twice — the bio and banner for 6 hours, each image's result for 6 hours, the image
  fingerprint for 24 hours. Judy never reposts the image or the profile text: the staff
  only gets what was flagged and the model's description.
- **Voice in calls**: text read aloud (TTS) isn't kept.

### Where data goes

- The official instance's AI (only in moderation: the banned-topics judge and the vision
  for images and profiles) runs **on the operator's machine** (local model); nothing
  goes to outside AI companies or services.
- When the machine's DNS fails, the names of the sites looked up go to a public DNS
  (Cloudflare/Google).
- Music: the requested link or name goes to YouTube, SoundCloud or Spotify. The
  operator's account is only used when a video asks for age confirmation.
- **The server's log channel** (only where the staff set one up, with `&config log`): when
  a message is deleted, its text (up to 500 characters) and a **copy of the media** (an
  image or video of up to 10 MB; at most 3 per message and 3 per author every 10 min) are
  posted there and stay until the staff deletes them. Media from a message the
  **automod** deleted is never copied (the log only says how many attachments there
  were), and without a log channel nothing is downloaded.
- Judy reads the RSS feeds the server added (`&rss`).
- Webhooks: what an outside service (GitHub, Crafty…) sends to the hook is posted in the
  channel the staff chose, without mass mentions or disguised links.
- The bot owner's test set may send summaries to their DM through a channel internal to the
  machine (only inside the container, with a key; they turn it on and off with
  `&testset alerts`), with no user data: the test set uses test messages and images.
- What Judy writes in channels (including a server's log channel) stays on Stoat.
- **Doubtful cases** stay with the staff of the server where they happened: the alert,
  with ✅/❌, goes only to that server's staff channel and never reposts the image, the
  drawing or the profile text (it has the mention of the person, the channel, the
  message ID and the model's description). Only a reaction from someone who moderates
  there counts: ✅ applies the module's action, and the server's log says who decided; ❌
  punishes no one. What the staff decides only teaches Judy on that server (similar
  cases and its threshold); in the global model it only measures accuracy (through the
  training fingerprint, with no server) and never trains; a ban applied by the ✅ enters
  the global ban list, like any ban. The staff's manual punishments don't go to the bot
  owner. When the staff marks ❌ on an alert or undoes an automatic punishment by Judy,
  the case also goes to the owner's second review, which never changes what the staff
  decided.
- The **daily sample** only reaches the bot owner, by direct message with Judy — never
  in a channel. The server shows up as a code (pseudonym); images are never copied or
  re-sent: the owner opens them through their original Stoat link. Up to 10 cases a day,
  drawn at random, taking turns between servers (one from each, then each one's second…).
  The owner's verdict measures accuracy, calibrates moderation's global default and
  trains the text classifier (only with the training fingerprint) — it never acts on
  anyone or changes what a server's staff decided. Apart from it, the **second review**
  (🔁) arrives the same way, with the same rules, up to 10 a day; that verdict only
  trains (it doesn't count toward accuracy or the threshold) and undoes nothing. The
  file the owner can export has no names, no user IDs and no server IDs (images only as
  a hash). The bot owner's commands (`&caso`, `&servidores`, `&bateria`, `&frase`,
  their `&banglobal` and blocklist ones) only work in the DM with Judy. A case stays for the
  period above; with `&privacy delete`, your account, the channel, the message, the
  excerpt, the text fingerprint, the link, the training fingerprint and the server's
  code are removed from it, and the case's message in the owner's DM is edited to remove
  the excerpt and the link. For a drawing made of characters in a profile, the excerpt
  is only a summary in numbers and the language of the text next to it, **never the
  drawing** or the text.
- Nothing is sold or used for ads.

### Your rights

- `&privacy` — what Judy keeps about you (including how many tickets you opened, and
  when), and a link to this policy.
- `&privacy xp leave` — your XP on this server is erased and stops counting
  (`&privacy xp back` starts counting again, from zero).
- `&privacy delete` — erases **everything** that's yours (XP and balance) on every
  server, removes you from the cases in the bot owner's sample and second review (with
  their training fingerprint) and deletes your doubtful cases still waiting for a
  server's staff, the paged replies you opened and the reason you wrote when opening
  tickets. Those cases' text fingerprint goes
  with them. **What stays**: the servers'
  moderation records (warnings, punishments, profile timeouts, the global ban list and
  the list of people it must ignore), the record of your tickets (who opened, when and
  who closed — without the reason you wrote) and the mark that you left XP; `&privacy` shows how many there are of
  each. For those, talk to the server's staff or to the operator.

---

## Español

Judy es un bot de moderación y utilidades para Stoat (con IA solo en la moderación).
Esta política vale para la instancia oficial, mantenida por el autor del proyecto
(GhisoOF). Quien ejecuta su propia Judy es responsable de esa instancia y debe publicar
su propia política.

**Contacto:** [issues del repositorio](https://github.com/GhisoOF/stoat_bot/issues).

### Lo que Judy guarda, y por cuánto tiempo

| Qué | Cuándo | Por cuánto tiempo |
|---|---|---|
| Advertencias y sanciones | cuando la moderación de un servidor actúa | mientras sean relevantes (las advertencias se reinician tras 30 días sin una nueva) |
| Silencio por el perfil: el servidor, la cuenta, **qué partes** del perfil se detectaron (p. ej. "bio") y el motivo — nunca el contenido | cuando el filtro de perfil silencia a alguien | hasta que la persona cambie lo detectado (28 días como máximo) |
| **Casos dudosos con el staff del servidor**: el servidor, la persona, el canal y el mensaje (o la parte del perfil, p. ej. "bio"), la categoría, la nota del detector, un hash de la imagen (no permite reconstruirla) o una huella del texto (en un texto corto, como un nombre o una frase corta, **permite recomponer el texto**: se trata como la huella de entrenamiento), la huella de entrenamiento (ver abajo) y la alerta enviada al staff | cuando la moderación automática duda (certeza media o baja, o dos detectores no coinciden): nadie es castigado y el staff **de ese servidor** recibe una alerta con ✅/❌ en el canal de alertas del centinela (sin él, en el canal de log; sin ninguno de los dos, no se envía ni se guarda nada) | esperando al staff: **14 días** como máximo. Juzgado: la persona, el canal, el mensaje y la alerta salen al momento; solo quedan el hash de la imagen, la categoría, el tipo, la nota, el veredicto, el servidor y las fechas — vale solo en ese servidor (la huella del texto y la huella de entrenamiento quedan hasta 7 días después de la alerta, ligadas a la persona solo por un seudónimo, para que `&privacidad borrar` las encuentre; después, un texto parecido ya no hereda el veredicto); se guardan solo los 500 más recientes de cada servidor y categoría, y todo sale 30 días después de que Judy salga de él. La alerta en sí se queda en el canal del servidor (es de Stoat) |
| **Muestra diaria del dueño del bot**: el servidor, la persona, el canal y el mensaje, la categoría, la nota del detector, lo que hizo el bot, un fragmento de hasta 300 caracteres y, si es una imagen, su enlace de origen en Stoat y un hash perceptual (imagen de perfil) o un resumen del tamaño y las dimensiones del archivo (imagen en un mensaje) — nunca la imagen ni la descripción que hizo el modelo | las **decisiones de los detectores que juzgan** — el centinela y el filtro de odio en los mensajes, los temas, las imágenes y el perfil —, cuando el bot castigó o alertó al staff (por defecto todas, hasta el tope), y una **muestra aleatoria del 2%** de lo que miraron y no castigaron, de todos los servidores. Como máximo **3 casos por servidor al día y 40 al día** en total; con el tope lleno, el lugar se sortea entre los candidatos del día (no se lo queda quien llegó primero) y el caso que pierde su lugar se borra en el momento. Las reglas fijas (invitaciones, enlaces de la lista, mayúsculas, spam, repetición, caracteres) no entran. El resto **no se guarda** | fragmento, enlace, huella del texto y huella de entrenamiento: **7 días** — a los 7 días, el mensaje del caso en el DM del dueño se edita para quitar el fragmento y el enlace. Caso sin juzgar: **14 días**. Muestra no elegida para el día: se borra esa misma noche. Caso juzgado: después de 7 días solo quedan el hash de la imagen, la categoría, la nota y el veredicto — sin persona ni servidor (ni su código/seudónimo) |
| **Segundo análisis del dueño del bot**: lo mismo que la muestra, y el motivo | aparte de la muestra, solo los casos que salieron mal: el staff deshizo un castigo automático de Judy (`&unban`, `&untimeout`, ↩️, liberar), marcó ❌ en una alerta, los detectores discreparon o el castigo falló (cuarentena) — como máximo 10 al día y 3 por servidor. Para saber que un castigo deshecho era automático, Judy recuerda el último castigo automático de cada persona en cada servidor **solo en la memoria del proceso** (solo el fragmento, nunca el texto entero ni la huella de entrenamiento), hasta 7 días o hasta que se reinicie; y, de cada alerta que espera al staff, el fragmento de hasta 300 caracteres y el enlace de origen de la imagen — también solo en la memoria, hasta 14 días (para el caso del ❌) | los mismos plazos que la muestra |
| **Huella de entrenamiento**: los trozos de palabra del texto (secuencias de 3 a 5 letras, palabras y pares de palabras) pasados por hash a números; menciones, enlaces, IDs y números (teléfono, importes) se vuelven marcadores antes | cuando un caso de **texto** (mensaje, tema, texto del perfil) entra en la muestra, en el segundo análisis o en una alerta al staff; las imágenes no tienen. **Permite reconstruir el mensaje** (probando trozos candidatos), por eso se trata como el propio texto. Los casos juzgados por el dueño **entrenan** el clasificador de texto; los juzgados por el staff **solo miden** el acierto, nunca entrenan. El programa de prueba del dueño lee los casos juzgados en un archivo junto a la base de datos, sin servidor ni persona, y no guarda las líneas ni las huellas: lo suma todo en el entrenamiento y las descarta. Lo que queda es el **modelo** (pesos sumados de muchos casos), que no guarda los casos uno a uno — pero **no hay garantía formal de anonimato** (en una ronda con un solo caso nuevo, ese caso pesa solo) | el mismo plazo que el fragmento: **7 días** después del registro, en todo caso (muestra, segundo análisis y staff); `&privacidad borrar` la borra mientras exista |
| Lista global de bans (ID, nombre, motivo, servidor de origen) | cuando alguien es baneado en **cualquier** servidor que tenga a Judy. Los demás servidores solo ven "baneado en N servidores" y la fecha — nunca el motivo ni de qué servidor; el ban automático del automod solo genera una alerta | mientras sea relevante; sale cuando el servidor de origen quita a Judy |
| Lista de quienes el ban global debe ignorar (ID, nombre, motivo y quién lo puso) | cuando el dueño del bot saca a alguien de la lista global para que no vuelva a entrar | mientras sea relevante (el dueño del bot puede quitarlo) |
| XP y nivel (el conteo de mensajes, no el texto) | solo en los servidores que **activaron** el XP — Judy lo anuncia, y `&privacidad xp salir` te deja fuera | hasta que salgas, lo borres, o el servidor lo reinicie |
| La marca de que saliste del XP (el servidor y tu cuenta, nada más) | cuando usas `&privacidad xp salir` | hasta que vuelvas (`&privacidad xp volver`) o Judy salga del servidor; `&privacidad borrar` no la quita, para que el XP no vuelva a contar |
| Saldo de la economía | cuando **tú** usas la economía | hasta que lo borres (`&privacidad borrar`) o el servidor lo reinicie |
| Palabras usadas como comando que no existe: solo la palabra normalizada, por servidor y mes (sin quién la escribió ni el mensaje), como máximo 200 por servidor; y cuántas veces se usa cada comando (sin servidor ni persona). Solo el dueño del bot lo ve, para descubrir comandos que faltan | cuando alguien escribe el prefijo con una palabra | **30 días** (las palabras) |
| Tickets (quién abrió, motivo, estado) y la transcripción, enviada al canal de log de tickets del servidor al cerrar | cuando abres un ticket | mientras el servidor tenga a Judy. `&privacidad borrar` borra de la base de datos de Judy el **motivo** que escribiste al abrir; el registro del ticket (quién abrió, cuándo, la categoría, el estado y quién cerró) queda para el staff, sin el texto. La descripción y el mensaje de apertura del canal del ticket y la transcripción ya enviada al canal de log son del servidor: Judy no los borra — habla con el staff del servidor o con el operador |
| Configuración del servidor (canales, roles, módulos) | siempre | hasta 30 días después de que Judy salga del servidor |
| Informe de ataques al operador | solo si el servidor **se adhiere** (`&config log informe on`), y **anónimo**: el servidor se vuelve un código, y solo entran bans, sanciones, raids e imágenes sospechosas — sin nombres, IDs ni conversación. En los servidores del propio operador, el informe es completo. Sale del código (sin modelo de IA ni fragmentos de conversación) y llega al operador por **mensaje privado con Judy**, nunca en un canal | 48 horas |
| Log técnico del bot (eventos y errores, con los IDs cambiados por **seudónimos**). El filtro del automod no guarda el mensaje, pero sí lo que encontró en él: las señales y los términos que coincidieron, la frase de motivo que escribió el juez de los temas y, en el filtro de imágenes, la descripción que el modelo hizo de la imagen (hasta 500 caracteres; puede citar el texto escrito en ella); fragmentos cortos de los mensajes y de los comandos solo entran con la depuración activada por el dueño del bot (`&automod debug`, desactivada por defecto) | siempre | tamaño limitado — los más antiguos salen primero |
| Imágenes de prueba que el dueño del bot envía por DM a Judy (`&bateria`): solo el enlace del adjunto en Stoat, la categoría que él da y los metadatos del adjunto que informa Stoat (nombre, tipo, tamaño, ancho y alto) — **nunca la imagen**: Judy no la descarga ni la copia; el programa de prueba de la moderación de imágenes del dueño lee esos enlaces en un archivo junto a la base de datos y abre cada imagen en Stoat en el momento | solo cuando el dueño del bot envía imágenes con `&bateria` por DM a Judy (como máximo 5000) | hasta que el dueño las quite (`&bateria quitar` o `vaciar`) |
| Frases de ejemplo que el dueño del bot escribe por DM a Judy (`&frase`): el texto como lo envió (hasta 2000 caracteres), la etiqueta que le da (estafa, amenaza, odio, impactante u ok) y la fecha — **sin autor, sin servidor y sin canal**. Quedan en un archivo junto a la base de datos, que el programa de entrenamiento del dueño lee para entrenar y medir el clasificador de texto. Guardar la frase no actúa sobre nadie. Si el dueño copia la frase de un mensaje, lo que esté escrito en ella (un nombre de usuario, por ejemplo) queda como texto, y `&privacidad borrar` no alcanza estas frases (no tienen persona registrada) | solo cuando el dueño del bot envía `&frase` con una etiqueta y un texto por DM a Judy (como máximo 5000) | hasta que el dueño las quite (`&frase quitar`) |
| Comandos del dueño del bot en un servidor que no es suyo | cuando usa un comando allí, o actúa en él desde su DM con Judy (sus propios comandos — panel, lista global, lista de bloqueo, muestra, imágenes de prueba, frases de ejemplo — solo funcionan en ese DM; los que cambian un servidor reciben su ID) | van al **canal de log de ese servidor**, para que su staff lo vea |
| El texto de las respuestas en páginas (las listas con ◀ ▶: bans, advertencias, ayuda, los casos en el DM del dueño del bot) y quién las pidió, para que las flechas sigan funcionando después de un reinicio | cuando una respuesta tiene más de una página | **7 días**; las que abriste salen con `&privacidad borrar` |
| Copias de seguridad de la base de datos | en cada actualización del bot | **30 días** |

El 2 nov 2026 la conversación con Judy y el RPG salieron, y sus datos se borraron de la
base de datos en esa actualización: la memoria de la IA, el historial de la
conversación, los datos aprendidos, los perfiles mapeados, las peticiones de silencio y
las respuestas a la petición de memoria; y todos los personajes, objetos, monedas,
aliados, ofertas y duelos del RPG, de todas las eras. El conteo del tope de imágenes
generadas (un archivo junto a la base de datos) se borra en el primer arranque. Las
copias de seguridad de antes salen en su plazo (30 días).

### Lo que Judy lee y no guarda

- **Mensajes**, para el automod y la moderación por IA de los servidores que los
  activaron. Con los temas prohibidos activados, Judy guarda los últimos mensajes de
  cada canal (hasta 12, de los últimos 15 minutos, hasta 300 caracteres cada uno) solo
  en la memoria del proceso; cuando la nota de un mensaje pasa del umbral, el juez (el
  modelo local) lee el mensaje y hasta 8 de esos anteriores, con quien escribió
  cambiado por una letra (A, B…). Nada va a la base de datos.
- **La forma reducida de los últimos mensajes de cada persona** (solo letras y números,
  de cualquier escritura, en minúsculas y sin tildes), para que el antiduplicado los
  compare: los últimos 40 de cada persona en cada servidor, en la memoria del proceso
  (solo cuentan los de la ventana del antiduplicado, 2 minutos por defecto; un reinicio
  los borra). Nada va a la base de datos.
- **Fragmentos de los mensajes con señal de daño a personas** (reto peligroso,
  autolesión, humillación, exposición de datos, amenaza, odio, invitación a otro
  servidor), en los servidores con el centinela activado: hasta 140 caracteres de cada
  uno, por persona y servidor, durante las últimas 12 horas (como máximo 50 por
  persona), solo en la memoria del proceso — es lo que recibe el staff de ese servidor
  (los 6 últimos) cuando el patrón se repite. Nada va a la base de datos y un reinicio
  los borra; `&privacidad borrar` no alcanza la memoria: salen solos en 12 horas como
  máximo.
- **La escritura del texto** (latina, cirílica, árabe…) se calcula en el momento. Cuando
  no es la latina, solo aparece como una señal (`escrita_nao_coberta`) en la alerta al
  staff y en el registro de castigos de ese servidor (y en el registro de depuración de
  la máquina, si el operador lo activa).
- **El clasificador de texto** (un modelo pequeño, en la máquina del operador, solo
  cuando está el archivo del modelo) le da al mensaje que el automod ya analiza una nota
  más: nada sale de la máquina y no guarda nada — el resultado solo entra en la nota,
  como las otras señales.
- **Cuánto tarda el automod por mensaje**: solo los tiempos, sumados por hora, en la
  memoria del proceso (las últimas 3 horas; un reinicio los borra), sin persona,
  servidor, canal ni texto. Solo el operador los ve (informe por hora y panel de
  servidores, por mensaje privado).
- **Imágenes**, cuando un servidor activa el filtro de imágenes: un modelo de visión (en
  la máquina del operador) describe la imagen; no se guarda nada — salvo cuando la imagen
  entra en la muestra del dueño (la fila de la tabla de arriba): entonces quedan su enlace
  de origen en Stoat y un resumen del tamaño del archivo, nunca la imagen ni la descripción.
- **El perfil de quien entra o cambia su perfil**, en los servidores con el filtro de
  perfil activado (`&automod sentinela avatar`): la foto (la del perfil y la del
  servidor), el banner, la bio, el nombre visible, el apodo y el estado. El texto pasa
  por el mismo filtro que los mensajes y por una revisión de dibujos hechos con
  caracteres (braille, bloques); la foto y el banner, por el modelo de visión y por una
  huella de la imagen (un número de 64 bits que no permite reconstruirla). El nombre, el
  estado y las fotos vienen de lo que Stoat ya le envía a Judy; la bio y el banner, del
  aviso de cambio de Stoat y, cuando alguien entra, de **una** consulta al perfil. Nada
  de esto va a la base de datos, salvo los casos dudosos con el staff, la muestra del
  dueño y el segundo análisis (ver las filas de arriba); el resto queda solo en la
  memoria del proceso, para no analizarlo otra vez — la bio y el banner durante 6 horas,
  el resultado de cada imagen durante 6 horas, la huella de la imagen durante 24 horas.
  Judy nunca vuelve a publicar la imagen ni el texto del perfil: el staff recibe solo lo
  que se detectó y la descripción del modelo.
- **Voz en las llamadas**: el texto leído en voz alta (TTS) no se guarda.

### A dónde van los datos

- La IA de la instancia oficial (solo en la moderación: el juez de los temas prohibidos
  y la visión de imágenes y perfiles) corre **en la máquina del operador** (modelo
  local); nada va a empresas ni servicios de IA de fuera.
- Cuando el DNS de la máquina falla, los nombres de los sitios consultados van a un DNS
  público (Cloudflare/Google).
- Música: el enlace o el nombre pedido va a YouTube, SoundCloud o Spotify. La cuenta del
  operador solo se usa cuando un vídeo pide confirmar la edad.
- **El canal de log del servidor** (solo donde el staff configuró uno, con `&config log`):
  cuando se borra un mensaje, su texto (hasta 500 caracteres) y una **copia de la
  multimedia** (imagen o vídeo de hasta 10 MB; como máximo 3 por mensaje y 3 por autor
  cada 10 min) se publican allí y quedan hasta que el staff los borre. La multimedia de
  un mensaje que borró el **automod** nunca se copia (el log solo dice cuántos adjuntos
  había), y sin canal de log no se descarga nada.
- Judy lee los feeds RSS que el servidor registró (`&rss`).
- Webhooks: lo que un servicio externo (GitHub, Crafty…) envía al gancho se publica en el
  canal que eligió el staff, sin menciones masivas ni enlaces disfrazados.
- La batería de prueba del dueño del bot puede enviar resúmenes a su DM por un canal interno
  de la máquina (solo dentro del contenedor, con clave; él lo activa y desactiva con
  `&bateria avisos`), sin datos de usuarios: la batería usa mensajes e imágenes de prueba.
- Lo que Judy escribe en los canales (incluido el canal de log de un servidor) queda en
  el propio Stoat.
- Los **casos dudosos** se quedan con el staff del servidor donde ocurrieron: la alerta,
  con ✅/❌, va solo al canal del staff de ese servidor y nunca vuelve a publicar la
  imagen, el dibujo ni el texto del perfil (lleva la mención a la persona, el canal, el
  ID del mensaje y la descripción del modelo). Solo cuenta la reacción de quien modera
  allí: ✅ aplica la acción del módulo, y el log del servidor dice quién decidió; ❌ no
  castiga a nadie. Lo que decide el staff le enseña a Judy solo en ese servidor (casos
  parecidos y su umbral); en el modelo global, solo mide el acierto (por la huella de
  entrenamiento, sin servidor) y nunca entrena; un ban aplicado por el ✅ entra en la
  lista global de bans, como cualquier ban. Los castigos manuales del staff no van al
  dueño del bot. Cuando el staff marca ❌ en una alerta o deshace un castigo automático
  de Judy, el caso va también al segundo análisis del dueño, que nunca cambia lo que
  decidió el staff.
- La **muestra diaria** solo le llega al dueño del bot, por mensaje privado con Judy —
  nunca en un canal. El servidor aparece como un código (seudónimo); la imagen nunca se
  copia ni se reenvía: él la abre por su enlace de origen en Stoat. Hasta 10 casos al
  día, sorteados, por turnos entre los servidores (uno de cada uno, luego el segundo de
  cada uno…). Su veredicto mide el acierto, calibra el valor global de la moderación y entrena
  el clasificador de texto (solo con la huella de entrenamiento) — nunca actúa sobre
  nadie ni cambia lo que decidió el staff de un servidor. Aparte, el **segundo
  análisis** (🔁) llega del mismo modo, con las mismas reglas, hasta 10 al día; ese
  veredicto solo entrena (no cuenta para el acierto ni el umbral) y no deshace nada. El
  archivo que puede exportar no tiene nombres, ni IDs de personas ni de servidores
  (imágenes solo como hash). Los comandos del dueño del bot (`&caso`, `&servidores`,
  `&bateria`, `&frase`, los suyos del `&banglobal` y de la lista de bloqueo) solo
  funcionan por DM
  con Judy. El caso se queda por el plazo de arriba; con `&privacidad borrar`, salen de
  él tu cuenta, el canal, el mensaje, el fragmento, la huella del texto, el enlace, la
  huella de entrenamiento y el código del servidor, y el mensaje del caso en el DM del
  dueño se edita para quitar el fragmento y el enlace. En un dibujo hecho con caracteres
  en el perfil, el fragmento es solo un resumen en números y el idioma del texto de al
  lado, **nunca el dibujo** ni el texto.
- Nada se vende ni se usa para anuncios.

### Tus derechos

- `&privacidad` — lo que Judy guarda sobre ti (incluso cuántos tickets abriste, y de
  cuándo), y el enlace a esta política.
- `&privacidad xp salir` — tu XP en este servidor se borra y deja de contar
  (`&privacidad xp volver` vuelve a contarlo, desde cero).
- `&privacidad borrar` — borra **todo** lo tuyo (XP y saldo) en todos los servidores, te
  saca de los casos de la muestra y del segundo análisis del dueño del bot (con su
  huella de entrenamiento) y borra tus casos dudosos que aún esperan al staff de un
  servidor, las respuestas en páginas que abriste y el motivo que escribiste al abrir
  tickets. La huella del texto de esos casos
  sale con ellos. **Quedan**: los registros de
  moderación de los servidores (advertencias, sanciones, el silencio por el perfil, la
  lista global de bans y la de quienes debe ignorar), el registro de tus tickets (quién
  abrió, cuándo y quién cerró — sin el motivo que escribiste) y la marca de que saliste del XP; `&privacidad`
  muestra cuántos hay de cada uno. Para esos, habla con el staff del servidor o con el
  operador.
