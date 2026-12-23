# Política de privacidade do bot · The bot's privacy policy · Política de privacidad del bot

[Português](#português) · [English](#english) · [Español](#español)

_Última atualização / Last updated / Última actualización: 24 nov 2026._

---

## Português

O bot é um bot de moderação e utilidades para o Stoat (a moderação não usa modelo de
linguagem; os classificadores que ela usa rodam na máquina do operador). Esta
política vale para a instância oficial, mantida pelo autor do projeto (GhisoOF). Quem
roda a sua próprio bot é responsável pela própria instância e deve publicar a sua
política.

**Contato:** [issues do repositório](https://github.com/GhisoOF/stoat_bot/issues).

### O princípio (desde 24 nov 2026)

> **1. O conteúdo de um usuário (mensagem, imagem, perfil) só é guardado quando é objeto de
> uma ação de moderação — uma punição ou um alerta — e só para a staff DAQUELE servidor,
> pelo prazo da tabela abaixo.**
>
> **2. Nenhum conteúdo de usuário vai ao dono do bot (o operador) por nenhum canal
> automático.** Ele vê só **números**: quantas mensagens foram punidas, alertadas à staff,
> quantas punições a staff desfez e quantos ✅/❌ ela deu, por servidor, dia e detector —
> sem texto, sem ID de pessoa, de mensagem ou de canal.
>
> **3. Nenhum conteúdo de usuário alimenta treino de modelo.** O classificador de texto é
> treinado fora do bot, só com texto gerado, bases públicas e as frases que o próprio dono
> escreve (`&frase`).

Em 24 nov 2026, depois de uma notificação da equipe do Stoat, saíram do bot: a **amostra
diária do dono do bot** (que sorteava mensagens, imagens e perfis não punidos e os mandava
por DM a ele), a **segunda análise** (os casos que a staff desfez ou marcou ❌, também por
DM a ele) e a **impressão de treino** (os pedaços de palavra por hash, guardados para
treinar o classificador). O que elas tinham guardado foi apagado na mesma atualização: os
casos (com trecho, link, IDs e pseudônimo do servidor), os limiares calculados com os
vereditos do dono, as impressões de treino (também as dos casos da staff) e o arquivo de
treino ao lado do banco; os cartões de caso que ainda mostravam trecho e link na DM do
dono são apagados pelo bot na primeira subida. As cópias de segurança de antes saem no
prazo delas (30 dias). O **verificador de perfil** passou a vir **desligado** e foi
desligado em todos os servidores: só lê o perfil de alguém no servidor cuja staff o ligar.

### O que o bot guarda, e por quanto tempo

| O quê | Quando | Por quanto tempo |
|---|---|---|
| Avisos e punições | quando a moderação de um servidor age | enquanto forem relevantes (os avisos zeram depois de 30 dias sem um novo) |
| Silêncio por causa do perfil: o servidor, a conta, **quais partes** do perfil apitaram (ex. "bio") e o motivo — nunca o conteúdo | quando o filtro de perfil silencia alguém | até a pessoa trocar o que apitou (no máximo 28 dias) |
| **Casos duvidosos com a staff do servidor**: o servidor, a pessoa, o canal e a mensagem (ou a parte do perfil, ex. "bio"), a categoria, a nota do detector, um hash da imagem (não permite reconstruí-la) ou uma impressão do texto (em texto curto, como um nome ou uma frase curta, ela **permite remontar o texto**: é tratada como o próprio texto) e o alerta enviado à staff | quando a moderação automática fica em dúvida (certeza média ou baixa, ou dois detectores discordam): ninguém é punido e a staff **daquele servidor** recebe um alerta com ✅/❌ no canal de alertas do sentinela (sem ele, no canal de log; sem nenhum dos dois, nada é enviado nem guardado) | esperando a staff: no máximo **14 dias**. Julgado: a pessoa, o canal, a mensagem e o alerta saem na hora; fica só o hash da imagem, a categoria, o tipo, a nota, o veredito, o servidor e as datas — vale só naquele servidor (a impressão do texto fica até 7 dias depois do alerta, ligada à pessoa só por um pseudônimo, para o `&privacidade apagar` a achar; depois disso um texto parecido já não herda o veredito); ficam só os 500 mais recentes de cada servidor e categoria, e tudo sai 30 dias depois de o bot sair dele. Nada disso vai ao dono do bot nem é usado em treino. O alerta em si fica no canal do servidor (é do Stoat) |
| **Contagem da moderação** (o que o dono do bot vê): o dia, o servidor, o detector (sentinela, anti-ódio, regra fixa, ruído, temas, perfil, imagem), o desfecho (punida, alertada, desfeita pela staff, ✅ ou ❌ da staff) e **um número** — nenhum texto, nenhum ID de pessoa, de mensagem ou de canal | quando o automod pune ou alerta a staff, quando a staff desfaz uma punição automática (`&unban`, `&untimeout`, liberar) e quando ela reage ✅/❌ num alerta. O dono vê no painel dele (`&servidores`, só na DM) e, somado, no relatório por hora: pelo nome só os servidores dele, por um código os que aderiram ao relatório, e os demais somados numa linha só | **30 dias**; sai 30 dias depois de o bot sair do servidor |
| **Qual detector puniu por último** cada pessoa em cada servidor (o servidor, a conta e o nome do detector — nenhum conteúdo), **só na memória do processo** | quando o automod pune alguém sozinho; serve só para contar a "desfeita" se a staff desfizer a punição. Uma punição manual da staff apaga a lembrança | até 7 dias, no máximo 200 pessoas, ou até o bot reiniciar; o `&privacidade apagar` tira você |
| Lista global de bans (ID, nome, motivo, servidor de origem) | quando alguém é banido em **qualquer** servidor que tenha o bot. Os outros servidores veem só "banido em N servidores" e a data — nunca o motivo nem de qual servidor; ban automático do automod só gera alerta | enquanto for relevante; sai quando o servidor de origem remove o bot |
| Lista de quem o ban global deve ignorar (ID, nome, motivo e quem pôs) | quando o dono do bot tira alguém da lista global para não voltar a entrar | enquanto for relevante (o dono do bot pode tirar) |
| XP e nível (a contagem de mensagens, não o texto) | só nos servidores que **ligaram** o XP — o bot avisa ao ligar, e `&privacidade xp sair` deixa você de fora | até você sair, apagar, ou o servidor zerar |
| A marca de que você saiu do XP (o servidor e a sua conta, sem mais nada) | quando você usa `&privacidade xp sair` | até você voltar (`&privacidade xp voltar`) ou o bot sair do servidor; o `&privacidade apagar` não a tira, para o XP não voltar a contar |
| Saldo da economia | quando **você** usa a economia | até você apagar (`&privacidade apagar`) ou o servidor zerar |
| Palavras usadas como comando que não existe: só a palavra normalizada, por servidor e mês (sem quem digitou nem a mensagem), no máximo 200 por servidor; e quantas vezes cada comando é usado (sem servidor nem pessoa). Só o dono do bot vê, para descobrir comandos que faltam — e só as palavras tentadas em **2 ou mais servidores** (a que aparece num servidor só nunca é mostrada) | quando alguém digita o prefixo com uma palavra | **30 dias** (as palavras) |
| Tickets (quem abriu, motivo, situação) e a transcrição, enviada ao canal de log de tickets do servidor ao fechar | quando você abre um ticket | enquanto o servidor tiver o bot. O `&privacidade apagar` apaga do banco do bot o **motivo** que você escreveu ao abrir; o registro do ticket (quem abriu, quando, a categoria, a situação e quem fechou) fica para a staff, sem o texto. A descrição e a mensagem de abertura do canal do ticket e a transcrição já enviada ao canal de log são do servidor: o bot não as apaga — fale com a staff do servidor ou com o operador |
| Configuração do servidor (canais, cargos, módulos) | sempre | até 30 dias depois de o bot sair do servidor |
| Relatório por hora ao operador: o **tipo** de cada evento do log de moderação e quantas vezes aconteceu — nunca a pessoa, o canal, a mensagem nem um trecho | só se o servidor **aderir** (`&config log relatorio on`), e **anônimo**: o servidor vira um código, e só entram bans, punições, raids e imagens suspeitas. Nos servidores do próprio operador entram o nome do servidor, o ritmo de mensagens e todos os tipos de evento — também sem pessoa, canal nem mensagem. O relatório leva ainda a contagem da moderação do dia, somada de todos os servidores (a linha acima). Sai do código (sem modelo de IA nem trecho de conversa) e chega ao operador por **mensagem privada com o bot**, nunca num canal | 48 horas |
| Log técnico do bot, na máquina do operador (eventos e erros, com os IDs trocados por **pseudônimos**). Do que o automod decide ficam só rótulos e números: o filtro, a nota, quantos sinais, a categoria e a ação. **Não vão ao log**: o texto da mensagem, os termos que casaram, a frase de motivo do juiz dos temas nem a descrição que o modelo faz de uma imagem (isso vai só à staff do servidor, no alerta). Com a depuração ligada pelo dono do bot (`&automod debug`, desligada por padrão) entram mais linhas — o tamanho de cada mensagem, o comando usado, os nomes dos sinais (rótulos fixos do código) —, nunca o texto | sempre | tamanho limitado — os mais antigos saem primeiro |
| Imagens de teste que o dono do bot envia na DM com o bot (`&bateria`): só o link do anexo no Stoat, a categoria que ele dá e os metadados do anexo que o Stoat informa (nome, tipo, tamanho, largura e altura) — **nunca a imagem**: o bot não baixa nem copia; o programa de teste da moderação de imagem do dono lê esses links num arquivo ao lado do banco e abre cada imagem no Stoat na hora | só quando o dono do bot manda imagens com `&bateria` na DM com o bot (no máximo 5000) | até o dono remover (`&bateria remover` ou `limpar`) |
| Frases de exemplo que o dono do bot escreve na DM com o bot (`&frase`): o texto que ele mandou (até 2000 caracteres), o rótulo que ele dá (golpe, ameaça, ódio, chocante ou ok) e a data — **sem autor, sem servidor e sem canal**. **Antes de gravar, toda menção (pessoa, cargo, canal), todo ID do Stoat e todo @nome viram um marcador fixo**, e a resposta diz quantos foram trocados; as frases guardadas antes de 24 nov 2026 passaram pela mesma troca. Ficam num arquivo ao lado do banco, que o programa de treino do dono lê para treinar e medir o classificador de texto. Guardar a frase não age sobre ninguém. O `&privacidade apagar` não alcança essas frases (elas não têm pessoa registrada) | só quando o dono do bot manda `&frase` com um rótulo e um texto na DM com o bot (no máximo 5000) | até o dono remover (`&frase remover`) |
| Comandos do dono do bot num servidor que não é dele | quando ele usa um comando ali, ou age nele pela DM com o bot (os comandos só dele — painel, lista global, lista de bloqueio, imagens de teste, frases de exemplo — só funcionam na DM; os que mexem num servidor recebem o ID dele) | vão para o **canal de log daquele servidor**, para a staff ver |
| O texto das respostas em páginas (as listas com ◀ ▶: bans, avisos, ajuda) e quem as pediu, para as setas continuarem funcionando depois de um reinício | quando uma resposta tem mais de uma página | **7 dias**; as que você abriu saem com o `&privacidade apagar` |
| Cópias de segurança do banco | a cada atualização do bot | **30 dias** |

Em 2 nov 2026 a conversa com o bot e o RPG saíram, e os dados deles foram apagados do
banco nessa atualização: a memória da IA, o histórico da conversa, os fatos, o perfil
mapeado, os pedidos de silêncio e as respostas ao pedido de memória; e todos os
personagens, itens, moedas, aliados, ofertas e duelos do RPG, de todas as eras. A
contagem do teto de imagens geradas (um arquivo ao lado do banco) é apagada na primeira
subida. As cópias de segurança de antes saem no prazo delas (30 dias).

### O que o bot lê e não guarda

- **Mensagens**, para o automod dos servidores que o ligaram. Com os temas proibidos
  ligados, o bot guarda as últimas mensagens de cada canal (até 12, dos últimos 15
  minutos, até 300 caracteres cada) só na memória do processo, para a nota de uma
  mensagem levar em conta o que veio antes no canal. **A moderação não usa modelo de
  linguagem:** quem decide é a nota, feita de regras e listas de termos. Só onde o
  operador configurou um modelo de linguagem (opcional, desligado por padrão, sempre na
  máquina dele), quando a nota passa do limiar esse modelo lê a mensagem e até 8 dessas
  anteriores, com quem escreveu trocado por uma letra (A, B…). Nada vai ao banco.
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
  sinais. O modelo é treinado fora do bot, só com texto gerado, bases públicas e as
  frases de exemplo do dono (`&frase`): nenhuma mensagem, imagem ou perfil de usuário
  entra no treino.
- **Quanto tempo o automod leva por mensagem**: só os tempos, somados por hora, na
  memória do processo (as últimas 3 horas; um reinício zera), sem pessoa, servidor,
  canal nem texto. Só o operador vê (relatório por hora e painel dos servidores, por
  mensagem privada).
- **Imagens**, nos servidores com o filtro de imagens ligado (ele vem ligado; a staff
  desliga com `&automod sentinela imagens off`): classificadores de imagem
  pequenos (na máquina do operador, sem modelo de linguagem) dão notas a cada imagem
  enviada, de qualquer conta (com mais rigor para contas novas) — nudez
  e as categorias que o operador treinou em imagens que ele mesmo reuniu e rotulou;
  nenhuma imagem de usuário treina esses classificadores. Onde o operador configurou um
  modelo de visão, ele pode descrever a imagem no lugar das notas. Nada é guardado. Se a
  imagem apita, as notas (ou a descrição) vão só ao alerta da staff daquele servidor, e
  ninguém é punido sozinho; a que não apita não deixa registro (nem no log).
- **O perfil de quem entra ou troca o perfil**, **só** nos servidores em que a staff
  ligou o filtro de perfil (`&automod sentinela avatar on`; ele vem **desligado**, e o
  `&automod on` não o liga): a foto (a do perfil e a do servidor), o banner, a bio, o
  nome de exibição, o apelido e o status. Quem não está em nenhum servidor com o filtro
  ligado não tem o perfil lido, guardado nem analisado. O texto passa pelo mesmo filtro
  das mensagens e por uma checagem de desenho feito de caracteres (braille, blocos); a
  foto e o banner, pelos mesmos classificadores de imagem das imagens em mensagem (na
  máquina do operador, sem modelo de linguagem) e por uma impressão da imagem (um número
  de 64 bits que não permite reconstruí-la). A foto ou o banner que apita **só alerta a
  staff**: ninguém é silenciado, expulso nem banido pela nota de um classificador. Onde o
  operador configurou um modelo de visão, ele pode descrever a imagem no lugar das notas. Nome, status e fotos vêm do que o Stoat já manda
  ao bot; a bio e o banner, do aviso de troca do Stoat e, quando alguém entra, de **uma**
  consulta ao perfil. Nada disso vai para o banco, exceto os casos duvidosos com a
  staff (ver a linha acima) e o silêncio por causa do perfil; o resto fica só na memória
  do processo, para não analisar de novo — a bio e o banner por 6 horas, o resultado de
  cada imagem por 6 horas, a impressão da imagem por 24 horas. O perfil que não apitou
  não deixa registro. O bot nunca republica a imagem nem o texto do perfil, e nada do
  perfil vai ao dono do bot: a staff recebe só o que apitou e as notas dos
  classificadores (ou a descrição do modelo de visão, onde há um). (A
  staff também pode pedir a análise da foto de uma pessoa, com
  `&automod sentinela avatar checar`: o resultado vai só ao canal em que ela pediu.)
- **Voz nas calls**: o texto lido em voz alta (TTS) não é guardado.

### Para onde os dados vão

- Tudo o que analisa conteúdo roda **na máquina do operador**: as regras e listas de
  termos, o classificador de texto e os classificadores de imagem — nenhum é modelo de
  linguagem. Um modelo de linguagem ou de visão é opcional, vem desligado e, onde o
  operador liga, também é local. Nada vai a empresas ou serviços de IA de fora.
- Os classificadores de imagem são baixados uma vez (Hugging Face e npm, versão fixa e
  hash conferido); nesse download não vai nenhum dado de usuário.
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
- O bot lê os feeds RSS que o servidor cadastrou (`&rss`).
- Webhooks: o que um serviço de fora (GitHub, Crafty…) manda ao gancho é publicado no
  canal escolhido pela staff, sem menções em massa nem links disfarçados.
- A bateria de teste do dono do bot pode mandar resumos à DM dele por um canal interno da
  máquina (só dentro do container, com chave; ele liga e desliga com `&bateria avisos`), sem
  dados de usuários: a bateria usa mensagens e imagens de teste.
- O que o bot escreve nos canais (inclusive o canal de log de um servidor) fica no
  próprio Stoat.
- Os **casos duvidosos** ficam com a staff do servidor onde aconteceram: o alerta, com
  ✅/❌, vai só ao canal da staff daquele servidor e nunca republica a imagem, o desenho
  nem o texto do perfil (vale a menção à pessoa, o canal, o ID da mensagem e as notas
  dos classificadores, ou a descrição do modelo de visão onde há um). Só conta a reação de quem modera ali: ✅ aplica a ação do módulo, e o log
  do servidor diz quem decidiu; ❌ não pune ninguém. O que a staff decide ensina o bot
  **só naquele servidor** (casos parecidos e o limiar dali) e não treina modelo nenhum;
  um ban aplicado pelo ✅ entra na lista global de bans, como qualquer ban. As punições
  manuais da staff não vão para o dono do bot. Do ✅/❌ e da punição desfeita, o dono do
  bot recebe só a contagem (a linha "Contagem da moderação" da tabela).
- **O que chega ao dono do bot**, sempre por mensagem privada com o bot e nunca num
  canal: a **contagem da moderação** (só números), o relatório por hora (tipos de evento
  e quantidades), o tempo que o automod leva, os erros do bot (só a etiqueta) e as
  palavras tentadas como comando em 2 ou mais servidores. **Nenhuma mensagem, imagem,
  perfil, trecho ou link de usuário**, e nenhum ID de pessoa, de mensagem ou de canal.
  Os comandos do dono do bot (`&servidores`, `&bateria`, `&frase`, os dele no
  `&banglobal` e na lista de bloqueio) só funcionam na DM com o bot.
- Nada é vendido nem usado para anúncios.

### Seus direitos

- `&privacidade` — o que o bot guarda sobre você (inclusive quantos tickets você abriu,
  e de quando), e o link desta política.
- `&privacidade xp sair` — o seu XP neste servidor é apagado e para de contar
  (`&privacidade xp voltar` volta a contar, do zero).
- `&privacidade apagar` — apaga **tudo** o que é seu (XP e saldo), em todos os
  servidores, e apaga os casos duvidosos seus que ainda esperam a staff de um servidor,
  as respostas em páginas que você abriu e o motivo que você escreveu ao abrir tickets.
  A impressão do texto dos seus casos já julgados pela staff sai junto, e o bot esquece
  qual detector puniu você por último. **Ficam**: os registros de
  moderação dos servidores (avisos, punições, o silêncio por causa do perfil, a lista
  global de bans e a de quem ela deve ignorar), o registro dos seus tickets (quem abriu,
  quando e quem fechou — sem o motivo que você escreveu) e a marca de que você saiu do XP; o `&privacidade`
  mostra quantos há de cada. Para esses, fale com a staff do servidor ou com o operador.

---

## English

The bot is a moderation and utility bot for Stoat (moderation uses no language model; the
classifiers it uses run on the operator's machine). This policy
covers the official instance, run by the project's author (GhisoOF). Anyone running
their own the bot is responsible for that instance and should publish their own policy.

**Contact:** [repository issues](https://github.com/GhisoOF/stoat_bot/issues).

### The principle (since 24 Nov 2026)

> **1. A user's content (message, image, profile) is only kept when it is the object of a
> moderation action — a punishment or an alert — and only for the staff OF THAT server,
> for the period in the table below.**
>
> **2. No user content goes to the bot owner (the operator) through any automatic
> channel.** The owner only sees **numbers**: how many messages were punished, alerted to
> the staff, how many punishments the staff undid and how many ✅/❌ it gave, per server,
> day and detector — no text, no person, message or channel ID.
>
> **3. No user content feeds model training.** The text classifier is trained outside the
> bot, only with generated text, public datasets and the phrases the owner writes himself
> (`&phrase`).

On 24 Nov 2026, after a notice from the Stoat team, these were removed from the bot: the
**bot owner's daily sample** (which drew unpunished messages, images and profiles and sent
them to the owner by DM), the **second review** (the cases the staff undid or marked ❌,
also sent to the owner by DM) and the **training fingerprint** (hashed word pieces kept to
train the classifier). What they had stored was deleted in the same update: the cases
(with excerpt, link, IDs and the server's pseudonym), the thresholds computed from the
owner's verdicts, the training fingerprints (those of the staff's cases too) and the
training file next to the database; the case cards that still showed an excerpt and a
link in the owner's DM are deleted by the bot on the first start. The backups from before go
after their usual period (30 days). The **profile checker** now comes **off** and was
turned off on every server: it only reads someone's profile on a server whose staff turns
it on.

### What the bot keeps, and for how long

| What | When | For how long |
|---|---|---|
| Warnings and punishments | when a server's moderation acts | while relevant (warnings reset after 30 days without a new one) |
| Timeout because of the profile: the server, the account, **which parts** of the profile were flagged (e.g. "bio") and the reason — never the content | when the profile filter silences someone | until the person changes what was flagged (28 days at most) |
| **Doubtful cases with the server's staff**: the server, the person, the channel and the message (or the part of the profile, e.g. "bio"), the category, the detector's score, an image hash (it can't rebuild the image) or a text fingerprint (for a short text, such as a name or a short sentence, it **can be used to rebuild the text**: it is handled like the text itself) and the alert sent to the staff | when automatic moderation is unsure (medium or low certainty, or two detectors disagree): nobody is punished and the staff **of that server** gets an alert with ✅/❌ in the sentinel's alert channel (without one, in the log channel; without either, nothing is sent or kept) | waiting for the staff: **14 days** at most. Judged: the person, the channel, the message and the alert are removed right away; only the image hash, the category, the type, the score, the verdict, the server and the dates remain — it only counts on that server (the text fingerprint stays up to 7 days after the alert, linked to the person only by a pseudonym, so `&privacy delete` can find it; after that a similar text no longer inherits the verdict); only the 500 most recent per server and category are kept, and everything goes 30 days after the bot leaves it. None of it goes to the bot owner or is used for training. The alert itself stays in the server's channel (it's Stoat's) |
| **Moderation counts** (what the bot owner sees): the day, the server, the detector (sentinel, anti-hate, fixed rule, noise, topics, profile, image), the outcome (punished, alerted, undone by the staff, the staff's ✅ or ❌) and **a number** — no text, no person, message or channel ID | when the automod punishes or alerts the staff, when the staff undoes an automatic punishment (`&unban`, `&untimeout`, dismiss) and when it reacts ✅/❌ on an alert. The owner sees them in the owner panel (`&servers`, DM only) and, added up, in the hourly report: by name only the owner's own servers, by a code those that opted in to the report, and the rest added up in a single line | **30 days**; removed 30 days after the bot leaves the server |
| **Which detector last punished** each person on each server (the server, the account and the detector's name — no content), **only in the process memory** | when the automod punishes someone on its own; it only serves to count the "undone" if the staff undoes the punishment. A manual punishment by the staff erases it | up to 7 days, at most 200 people, or until the bot restarts; `&privacy delete` removes you |
| Global ban list (ID, name, reason, origin server) | when someone is banned on **any** server that has the bot. Other servers only see "banned on N servers" and the date — never the reason or which server; an automod automatic ban only raises an alert | while relevant; removed when the origin server removes the bot |
| List of people the global ban must ignore (ID, name, reason and who added them) | when the bot owner takes someone off the global list so they don't get listed again | while relevant (the bot owner can remove it) |
| XP and level (the message count, not the text) | only on servers that **turned XP on** — the bot announces it, and `&privacy xp leave` keeps you out | until you leave, delete it, or the server resets it |
| The mark that you left XP (the server and your account, nothing else) | when you use `&privacy xp leave` | until you come back (`&privacy xp back`) or the bot leaves the server; `&privacy delete` doesn't remove it, so XP doesn't start counting again |
| Economy balance | when **you** use the economy | until you delete it (`&privacy delete`) or the server resets it |
| Words used as a command that doesn't exist: only the normalized word, per server and month (not who typed it nor the message), at most 200 per server; and how many times each command is used (no server or person). Only the bot owner sees it, to find missing commands — and only the words tried on **2 or more servers** (a word seen on a single server is never shown) | when someone types the prefix with a word | **30 days** (the words) |
| Tickets (who opened, reason, status) and the transcript, sent to the server's ticket log channel on close | when you open a ticket | while the server has the bot. `&privacy delete` erases from the bot's database the **reason** you wrote when opening; the ticket record (who opened, when, the category, the status and who closed) stays for the staff, without the text. The ticket channel's description and opening message and the transcript already sent to the log channel belong to the server: The bot doesn't delete them — talk to the server's staff or to the operator |
| Server configuration (channels, roles, modules) | always | until 30 days after the bot leaves the server |
| Hourly report to the operator: the **kind** of each moderation-log event and how many times it happened — never the person, the channel, the message or an excerpt | only if the server **opts in** (`&config log report on`), and **anonymous**: the server becomes a code, and only bans, punishments, raids and suspicious images go in. On the operator's own servers the server's name, the message pace and every kind of event go in — also with no person, channel or message. The report also carries the day's moderation counts, added up across all servers (the row above). It comes from the code (no AI model, no conversation excerpts) and reaches the operator by **direct message with the bot**, never in a channel | 48 hours |
| Bot technical log, on the operator's machine (events and errors, with IDs replaced by **pseudonyms**). Of what the automod decides, only labels and numbers are kept: the filter, the score, how many signals, the category and the action. **These never go to the log**: the message's text, the terms that matched, the topic judge's one-sentence reason or the model's description of an image (those only go to the server's staff, in the alert). With debugging turned on by the bot owner (`&automod debug`, off by default) more lines go in — each message's length, the command used, the names of the signals (fixed labels from the code) — never the text | always | size-capped — the oldest goes first |
| Test images the bot owner sends in their DM with the bot (`&testset`): only the attachment's Stoat link, the category they give and the attachment's metadata as Stoat reports it (name, type, size, width and height) — **never the image**: The bot doesn't download or copy it; the owner's image moderation test program reads those links from a file next to the database and opens each image on Stoat when it runs | only when the bot owner sends images with `&testset` in their DM with the bot (at most 5000) | until the owner removes them (`&testset remove` or `clear`) |
| Example phrases the bot owner writes in their DM with the bot (`&phrase`): the text they sent (up to 2000 characters), the label they give (scam, threat, hate, shocking or ok) and the date — **no author, no server and no channel**. **Before saving, every mention (person, role, channel), every Stoat ID and every @name becomes a fixed marker**, and the reply says how many were replaced; the phrases stored before 24 Nov 2026 went through the same replacement. They stay in a file next to the database, which the owner's training program reads to train and measure the text classifier. Storing a phrase acts on no one. `&privacy delete` doesn't reach these phrases (no person is recorded with them) | only when the bot owner sends `&phrase` with a label and a text in their DM with the bot (at most 5000) | until the owner removes them (`&phrase remove`) |
| The bot owner's commands on a server that isn't theirs | when they use a command there, or act on it from their DM with the bot (their own commands — panel, global list, blocklist, test images, example phrases — only work in that DM; the ones that change a server take its ID) | go to **that server's log channel**, for its staff to see |
| The text of paged replies (the lists with ◀ ▶: bans, warnings, help) and who asked for them, so the arrows keep working after a restart | when a reply has more than one page | **7 days**; the ones you opened are removed by `&privacy delete` |
| Database backups | on each bot update | **30 days** |

On 2 Nov 2026 chatting with the bot and the RPG were removed, and their data was deleted
from the database in that update: the AI memory, the chat history, the facts, the
mapped profiles, the silence requests and the answers to the memory request; and every
RPG character, item, coin, ally, offer and duel, from every era. The generated-image
cap count (a file next to the database) is deleted on the first start. The backups from
before go after their usual period (30 days).

### What the bot reads and doesn't keep

- **Messages**, for the automod on servers that enabled it. With banned topics on, the
  bot keeps each channel's latest messages (up to 12, from the last 15 minutes, up to
  300 characters each) only in the process memory, so a message's score can take into
  account what came before it in the channel. **Moderation uses no language model:**
  the score, made of rules and term lists, decides. Only where the operator configured
  a language model (optional, off by default, always on their own machine), when the
  score passes the threshold that model reads the message and up to 8 of those before
  it, with whoever wrote each one replaced by a letter (A, B…). Nothing goes to the
  database.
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
  the other signals. The model is trained outside the bot, only with generated text,
  public datasets and the owner's example phrases (`&phrase`): no user's message, image
  or profile goes into training.
- **How long the automod takes per message**: only the times, added up per hour, in the
  process memory (the last 3 hours; a restart clears them), with no person, server,
  channel or text. Only the operator sees them (hourly report and servers panel, by
  direct message).
- **Images**, on servers with the image filter on (it comes on; staff turn it off with
  `&automod sentinel images off`): small image classifiers (on the
  operator's machine, no language model) score every image sent, from any account
  (stricter for new accounts) — nudity and the categories the
  operator trained on images he gathered and labelled himself; no user image trains these
  classifiers. Where the operator configured a vision model, it may describe the image
  instead of the scores. Nothing is kept. If the image is flagged, the scores (or the
  description) only go to that server's staff alert, and nobody is punished
  automatically; one that isn't flagged leaves no record (not even in the log).
- **The profile of whoever joins or changes their profile**, **only** on servers whose
  staff turned the profile filter on (`&automod sentinel avatar on`; it comes **off**,
  and `&automod on` doesn't turn it on): the picture (profile and server picture), the
  banner, the bio, the display name, the nickname and the status. Someone who isn't on
  any server with the filter on doesn't have their profile read, kept or analysed. The
  text goes through the same filter as messages and a check for drawings made of
  characters (braille, blocks); the picture and the banner through the same image
  classifiers as images in messages (on the operator's machine, no language model) and
  an image fingerprint (a 64-bit number that can't rebuild the image). A flagged picture
  or banner **only alerts the staff**: nobody is silenced, kicked or banned by a
  classifier's score. Where the operator configured a vision model, it may describe the
  image instead of the scores. Name, status and
  pictures come from what Stoat already sends the bot; the bio and the banner from Stoat's
  change notice and, when someone joins, from **one** profile lookup. None of it goes to
  the database, except the doubtful cases with the staff (see the row above) and the
  timeout because of the profile; the rest stays only in the process memory, so it
  isn't analysed twice — the bio and banner for 6 hours, each image's result for 6
  hours, the image fingerprint for 24 hours. A profile that wasn't flagged leaves no
  record. The bot never reposts the image or the profile text, and nothing from the
  profile goes to the bot owner: the staff only gets what was flagged and the
  classifiers' scores (or the vision model's description, where there is one). (The staff can also ask for one person's picture to be analysed, with
  `&automod sentinel avatar check`: the result only goes to the channel where they
  asked.)
- **Voice in calls**: text read aloud (TTS) isn't kept.

### Where data goes

- Everything that analyses content runs **on the operator's machine**: the rules and
  term lists, the text classifier and the image classifiers — none of them is a language
  model. A language or vision model is optional, comes off and, where the operator turns
  it on, is local too. Nothing goes to outside AI companies or services.
- The image classifiers are downloaded once (Hugging Face and npm, pinned version and
  verified hash); no user data goes along with that download.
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
- The bot reads the RSS feeds the server added (`&rss`).
- Webhooks: what an outside service (GitHub, Crafty…) sends to the hook is posted in the
  channel the staff chose, without mass mentions or disguised links.
- The bot owner's test set may send summaries to their DM through a channel internal to the
  machine (only inside the container, with a key; they turn it on and off with
  `&testset alerts`), with no user data: the test set uses test messages and images.
- What the bot writes in channels (including a server's log channel) stays on Stoat.
- **Doubtful cases** stay with the staff of the server where they happened: the alert,
  with ✅/❌, goes only to that server's staff channel and never reposts the image, the
  drawing or the profile text (it has the mention of the person, the channel, the
  message ID and the classifiers' scores, or the vision model's description where there
  is one). Only a reaction from someone who moderates
  there counts: ✅ applies the module's action, and the server's log says who decided; ❌
  punishes no one. What the staff decides teaches the bot **only on that server** (similar
  cases and its threshold) and trains no model; a ban applied by the ✅ enters the
  global ban list, like any ban. The staff's manual punishments don't go to the bot
  owner. Of the ✅/❌ and of an undone punishment, the bot owner only gets the count (the
  "Moderation counts" row of the table).
- **What reaches the bot owner**, always by direct message with the bot and never in a
  channel: the **moderation counts** (numbers only), the hourly report (kinds of event
  and how many), how long the automod takes, the bot's errors (the tag only) and the
  words tried as a command on 2 or more servers. **No user's message, image, profile,
  excerpt or link**, and no person, message or channel ID. The bot owner's commands
  (`&servers`, `&testset`, `&phrase`, their `&globalban` and blocklist ones) only work
  in the DM with the bot.
- Nothing is sold or used for ads.

### Your rights

- `&privacy` — what the bot keeps about you (including how many tickets you opened, and
  when), and a link to this policy.
- `&privacy xp leave` — your XP on this server is erased and stops counting
  (`&privacy xp back` starts counting again, from zero).
- `&privacy delete` — erases **everything** that's yours (XP and balance) on every
  server, and deletes your doubtful cases still waiting for a server's staff, the paged
  replies you opened and the reason you wrote when opening tickets. The text fingerprint
  of your cases the staff already judged goes with them, and the bot forgets which detector
  last punished you. **What stays**: the servers'
  moderation records (warnings, punishments, profile timeouts, the global ban list and
  the list of people it must ignore), the record of your tickets (who opened, when and
  who closed — without the reason you wrote) and the mark that you left XP; `&privacy` shows how many there are of
  each. For those, talk to the server's staff or to the operator.

---

## Español

El bot es un bot de moderación y utilidades para Stoat (la moderación no usa modelo de
lenguaje; los clasificadores que usa corren en la máquina del operador).
Esta política vale para la instancia oficial, mantenida por el autor del proyecto
(GhisoOF). Quien ejecuta su propia el bot es responsable de esa instancia y debe publicar
su propia política.

**Contacto:** [issues del repositorio](https://github.com/GhisoOF/stoat_bot/issues).

### El principio (desde el 24 nov 2026)

> **1. El contenido de un usuario (mensaje, imagen, perfil) solo se guarda cuando es
> objeto de una acción de moderación — un castigo o una alerta — y solo para el staff DE
> ESE servidor, por el plazo de la tabla de abajo.**
>
> **2. Ningún contenido de usuario va al dueño del bot (el operador) por ningún canal
> automático.** Él solo ve **números**: cuántos mensajes fueron castigados, alertados al
> staff, cuántos castigos deshizo el staff y cuántos ✅/❌ dio, por servidor, día y
> detector — sin texto, sin ID de persona, de mensaje ni de canal.
>
> **3. Ningún contenido de usuario alimenta el entrenamiento de un modelo.** El
> clasificador de texto se entrena fuera del bot, solo con texto generado, bases públicas
> y las frases que escribe el propio dueño (`&frase`).

El 24 nov 2026, tras una notificación del equipo de Stoat, salieron del bot: la **muestra
diaria del dueño del bot** (que sorteaba mensajes, imágenes y perfiles no castigados y se
los enviaba por DM), el **segundo análisis** (los casos que el staff deshizo o marcó ❌,
también por DM a él) y la **huella de entrenamiento** (los trozos de palabra por hash,
guardados para entrenar el clasificador). Lo que tenían guardado se borró en la misma
actualización: los casos (con fragmento, enlace, IDs y el seudónimo del servidor), los
umbrales calculados con los veredictos del dueño, las huellas de entrenamiento (también
las de los casos del staff) y el archivo de entrenamiento junto a la base de datos; las
tarjetas de caso que aún mostraban fragmento y enlace en el DM del dueño las borra el bot en
el primer arranque. Las copias de seguridad anteriores salen en su plazo (30 días). El
**verificador de perfil** ahora viene **desactivado** y se desactivó en todos los
servidores: solo lee el perfil de alguien en el servidor cuyo staff lo active.

### Lo que el bot guarda, y por cuánto tiempo

| Qué | Cuándo | Por cuánto tiempo |
|---|---|---|
| Advertencias y sanciones | cuando la moderación de un servidor actúa | mientras sean relevantes (las advertencias se reinician tras 30 días sin una nueva) |
| Silencio por el perfil: el servidor, la cuenta, **qué partes** del perfil se detectaron (p. ej. "bio") y el motivo — nunca el contenido | cuando el filtro de perfil silencia a alguien | hasta que la persona cambie lo detectado (28 días como máximo) |
| **Casos dudosos con el staff del servidor**: el servidor, la persona, el canal y el mensaje (o la parte del perfil, p. ej. "bio"), la categoría, la nota del detector, un hash de la imagen (no permite reconstruirla) o una huella del texto (en un texto corto, como un nombre o una frase corta, **permite recomponer el texto**: se trata como el propio texto) y la alerta enviada al staff | cuando la moderación automática duda (certeza media o baja, o dos detectores no coinciden): nadie es castigado y el staff **de ese servidor** recibe una alerta con ✅/❌ en el canal de alertas del centinela (sin él, en el canal de log; sin ninguno de los dos, no se envía ni se guarda nada) | esperando al staff: **14 días** como máximo. Juzgado: la persona, el canal, el mensaje y la alerta salen al momento; solo quedan el hash de la imagen, la categoría, el tipo, la nota, el veredicto, el servidor y las fechas — vale solo en ese servidor (la huella del texto queda hasta 7 días después de la alerta, ligada a la persona solo por un seudónimo, para que `&privacidad borrar` la encuentre; después, un texto parecido ya no hereda el veredicto); se guardan solo los 500 más recientes de cada servidor y categoría, y todo sale 30 días después de que el bot salga de él. Nada de esto va al dueño del bot ni se usa para entrenar. La alerta en sí se queda en el canal del servidor (es de Stoat) |
| **Conteo de la moderación** (lo que ve el dueño del bot): el día, el servidor, el detector (centinela, anti-odio, regla fija, ruido, temas, perfil, imagen), el resultado (castigada, alertada, deshecha por el staff, ✅ o ❌ del staff) y **un número** — ningún texto, ningún ID de persona, de mensaje ni de canal | cuando el automod castiga o alerta al staff, cuando el staff deshace un castigo automático (`&desbanear`, `&untimeout`, liberar) y cuando reacciona ✅/❌ en una alerta. El dueño lo ve en su panel (`&servidores`, solo por DM) y, sumado, en el informe por hora: por el nombre solo sus propios servidores, por un código los que se adhirieron al informe, y los demás sumados en una sola línea | **30 días**; sale 30 días después de que el bot salga del servidor |
| **Qué detector castigó por última vez** a cada persona en cada servidor (el servidor, la cuenta y el nombre del detector — ningún contenido), **solo en la memoria del proceso** | cuando el automod castiga a alguien por sí solo; solo sirve para contar la "deshecha" si el staff deshace el castigo. Un castigo manual del staff borra el recuerdo | hasta 7 días, como máximo 200 personas, o hasta que el bot se reinicie; `&privacidad borrar` te quita |
| Lista global de bans (ID, nombre, motivo, servidor de origen) | cuando alguien es baneado en **cualquier** servidor que tenga al bot. Los demás servidores solo ven "baneado en N servidores" y la fecha — nunca el motivo ni de qué servidor; el ban automático del automod solo genera una alerta | mientras sea relevante; sale cuando el servidor de origen quita al bot |
| Lista de quienes el ban global debe ignorar (ID, nombre, motivo y quién lo puso) | cuando el dueño del bot saca a alguien de la lista global para que no vuelva a entrar | mientras sea relevante (el dueño del bot puede quitarlo) |
| XP y nivel (el conteo de mensajes, no el texto) | solo en los servidores que **activaron** el XP — el bot lo anuncia, y `&privacidad xp salir` te deja fuera | hasta que salgas, lo borres, o el servidor lo reinicie |
| La marca de que saliste del XP (el servidor y tu cuenta, nada más) | cuando usas `&privacidad xp salir` | hasta que vuelvas (`&privacidad xp volver`) o el bot salga del servidor; `&privacidad borrar` no la quita, para que el XP no vuelva a contar |
| Saldo de la economía | cuando **tú** usas la economía | hasta que lo borres (`&privacidad borrar`) o el servidor lo reinicie |
| Palabras usadas como comando que no existe: solo la palabra normalizada, por servidor y mes (sin quién la escribió ni el mensaje), como máximo 200 por servidor; y cuántas veces se usa cada comando (sin servidor ni persona). Solo el dueño del bot lo ve, para descubrir comandos que faltan — y solo las palabras intentadas en **2 o más servidores** (la que aparece en un solo servidor nunca se muestra) | cuando alguien escribe el prefijo con una palabra | **30 días** (las palabras) |
| Tickets (quién abrió, motivo, estado) y la transcripción, enviada al canal de log de tickets del servidor al cerrar | cuando abres un ticket | mientras el servidor tenga al bot. `&privacidad borrar` borra de la base de datos del bot el **motivo** que escribiste al abrir; el registro del ticket (quién abrió, cuándo, la categoría, el estado y quién cerró) queda para el staff, sin el texto. La descripción y el mensaje de apertura del canal del ticket y la transcripción ya enviada al canal de log son del servidor: El bot no los borra — habla con el staff del servidor o con el operador |
| Configuración del servidor (canales, roles, módulos) | siempre | hasta 30 días después de que el bot salga del servidor |
| Informe por hora al operador: el **tipo** de cada evento del log de moderación y cuántas veces ocurrió — nunca la persona, el canal, el mensaje ni un fragmento | solo si el servidor **se adhiere** (`&config log informe on`), y **anónimo**: el servidor se vuelve un código, y solo entran bans, sanciones, raids e imágenes sospechosas. En los servidores del propio operador entran el nombre del servidor, el ritmo de mensajes y todos los tipos de evento — también sin persona, canal ni mensaje. El informe lleva además el conteo de la moderación del día, sumado de todos los servidores (la fila de arriba). Sale del código (sin modelo de IA ni fragmentos de conversación) y llega al operador por **mensaje privado con el bot**, nunca en un canal | 48 horas |
| Log técnico del bot, en la máquina del operador (eventos y errores, con los IDs cambiados por **seudónimos**). De lo que decide el automod solo quedan etiquetas y números: el filtro, la nota, cuántas señales, la categoría y la acción. **No van al log**: el texto del mensaje, los términos que coincidieron, la frase de motivo del juez de los temas ni la descripción que el modelo hace de una imagen (eso solo va al staff del servidor, en la alerta). Con la depuración activada por el dueño del bot (`&automod debug`, desactivada por defecto) entran más líneas — el tamaño de cada mensaje, el comando usado, los nombres de las señales (etiquetas fijas del código) —, nunca el texto | siempre | tamaño limitado — los más antiguos salen primero |
| Imágenes de prueba que el dueño del bot envía por DM al bot (`&bateria`): solo el enlace del adjunto en Stoat, la categoría que él da y los metadatos del adjunto que informa Stoat (nombre, tipo, tamaño, ancho y alto) — **nunca la imagen**: El bot no la descarga ni la copia; el programa de prueba de la moderación de imágenes del dueño lee esos enlaces en un archivo junto a la base de datos y abre cada imagen en Stoat en el momento | solo cuando el dueño del bot envía imágenes con `&bateria` por DM al bot (como máximo 5000) | hasta que el dueño las quite (`&bateria quitar` o `vaciar`) |
| Frases de ejemplo que el dueño del bot escribe por DM al bot (`&frase`): el texto que envió (hasta 2000 caracteres), la etiqueta que le da (estafa, amenaza, odio, impactante u ok) y la fecha — **sin autor, sin servidor y sin canal**. **Antes de guardar, toda mención (persona, rol, canal), todo ID de Stoat y todo @nombre se cambian por un marcador fijo**, y la respuesta dice cuántos se cambiaron; las frases guardadas antes del 24 nov 2026 pasaron por el mismo cambio. Quedan en un archivo junto a la base de datos, que el programa de entrenamiento del dueño lee para entrenar y medir el clasificador de texto. Guardar la frase no actúa sobre nadie. `&privacidad borrar` no alcanza estas frases (no tienen persona registrada) | solo cuando el dueño del bot envía `&frase` con una etiqueta y un texto por DM al bot (como máximo 5000) | hasta que el dueño las quite (`&frase quitar`) |
| Comandos del dueño del bot en un servidor que no es suyo | cuando usa un comando allí, o actúa en él desde su DM con el bot (sus propios comandos — panel, lista global, lista de bloqueo, imágenes de prueba, frases de ejemplo — solo funcionan en ese DM; los que cambian un servidor reciben su ID) | van al **canal de log de ese servidor**, para que su staff lo vea |
| El texto de las respuestas en páginas (las listas con ◀ ▶: bans, advertencias, ayuda) y quién las pidió, para que las flechas sigan funcionando después de un reinicio | cuando una respuesta tiene más de una página | **7 días**; las que abriste salen con `&privacidad borrar` |
| Copias de seguridad de la base de datos | en cada actualización del bot | **30 días** |

El 2 nov 2026 la conversación con el bot y el RPG salieron, y sus datos se borraron de la
base de datos en esa actualización: la memoria de la IA, el historial de la
conversación, los datos aprendidos, los perfiles mapeados, las peticiones de silencio y
las respuestas a la petición de memoria; y todos los personajes, objetos, monedas,
aliados, ofertas y duelos del RPG, de todas las eras. El conteo del tope de imágenes
generadas (un archivo junto a la base de datos) se borra en el primer arranque. Las
copias de seguridad de antes salen en su plazo (30 días).

### Lo que el bot lee y no guarda

- **Mensajes**, para el automod de los servidores que lo activaron. Con los temas
  prohibidos activados, el bot guarda los últimos mensajes de cada canal (hasta 12, de
  los últimos 15 minutos, hasta 300 caracteres cada uno) solo en la memoria del proceso,
  para que la nota de un mensaje tenga en cuenta lo que vino antes en el canal. **La
  moderación no usa modelo de lenguaje:** decide la nota, hecha de reglas y listas de
  términos. Solo donde el operador configuró un modelo de lenguaje (opcional,
  desactivado por defecto, siempre en su máquina), cuando la nota pasa del umbral ese
  modelo lee el mensaje y hasta 8 de esos anteriores, con quien escribió cambiado por
  una letra (A, B…). Nada va a la base de datos.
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
  como las otras señales. El modelo se entrena fuera del bot, solo con texto generado,
  bases públicas y las frases de ejemplo del dueño (`&frase`): ningún mensaje, imagen o
  perfil de usuario entra en el entrenamiento.
- **Cuánto tarda el automod por mensaje**: solo los tiempos, sumados por hora, en la
  memoria del proceso (las últimas 3 horas; un reinicio los borra), sin persona,
  servidor, canal ni texto. Solo el operador los ve (informe por hora y panel de
  servidores, por mensaje privado).
- **Imágenes**, en los servidores con el filtro de imágenes activado (viene activado; el
  staff lo desactiva con `&automod centinela imagenes off`): clasificadores de imagen
  pequeños (en la máquina del operador, sin modelo de lenguaje) dan notas a cada imagen
  enviada, de cualquier cuenta (con más rigor para cuentas nuevas) —
  desnudez y las categorías que el operador entrenó con imágenes que él mismo reunió y
  etiquetó; ninguna imagen de usuario entrena estos clasificadores. Donde el operador
  configuró un modelo de visión, este puede describir la imagen en lugar de las notas. No
  se guarda nada. Si la imagen salta, las notas (o la descripción) solo van a la alerta
  del staff de ese servidor, y nadie es sancionado automáticamente; la que no salta no
  deja registro (ni en el log).
- **El perfil de quien entra o cambia su perfil**, **solo** en los servidores cuyo staff
  activó el filtro de perfil (`&automod centinela avatar on`; viene **desactivado**, y
  `&automod on` no lo activa): la foto (la del perfil y la del servidor), el banner, la
  bio, el nombre visible, el apodo y el estado. Quien no está en ningún servidor con el
  filtro activado no tiene su perfil leído, guardado ni analizado. El texto pasa por el
  mismo filtro de los mensajes y por una revisión de dibujos hechos con caracteres
  (braille, bloques); la foto y el banner, por los mismos clasificadores de imagen de
  las imágenes en mensajes (en la máquina del operador, sin modelo de lenguaje) y por
  una huella de la imagen (un número de 64 bits que no permite reconstruirla). La foto o
  el banner que salta **solo avisa al staff**: nadie es silenciado, expulsado ni baneado
  por la nota de un clasificador. Donde el operador configuró un modelo de visión, este
  puede describir la imagen en lugar de las notas. El nombre, el estado y
  las fotos vienen de lo que Stoat ya le envía al bot; la bio y el banner, del aviso de
  cambio de Stoat y, cuando alguien entra, de **una** consulta al perfil. Nada de esto
  va a la base de datos, salvo los casos dudosos con el staff (ver la fila de arriba) y
  el silencio por el perfil; el resto queda solo en la memoria del proceso, para no
  analizarlo otra vez — la bio y el banner por 6 horas, el resultado de cada imagen por
  6 horas, la huella de la imagen por 24 horas. El perfil que no saltó no deja
  registro. El bot nunca vuelve a publicar la imagen ni el texto del perfil, y nada del
  perfil va al dueño del bot: el staff recibe solo lo que saltó y las notas de los
  clasificadores (o la descripción del modelo de visión, donde lo hay). (El staff también puede pedir el análisis de la foto de una persona, con
  `&automod centinela avatar revisar`: el resultado solo va al canal donde lo pidió.)
- **Voz en las llamadas**: el texto leído en voz alta (TTS) no se guarda.

### A dónde van los datos

- Todo lo que analiza contenido corre **en la máquina del operador**: las reglas y
  listas de términos, el clasificador de texto y los clasificadores de imagen — ninguno
  es un modelo de lenguaje. Un modelo de lenguaje o de visión es opcional, viene
  desactivado y, donde el operador lo activa, también es local. Nada va a empresas ni
  servicios de IA de fuera.
- Los clasificadores de imagen se descargan una vez (Hugging Face y npm, versión fija y
  hash verificado); en esa descarga no va ningún dato de usuario.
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
- El bot lee los feeds RSS que el servidor registró (`&rss`).
- Webhooks: lo que un servicio externo (GitHub, Crafty…) envía al gancho se publica en el
  canal que eligió el staff, sin menciones masivas ni enlaces disfrazados.
- La batería de prueba del dueño del bot puede enviar resúmenes a su DM por un canal interno
  de la máquina (solo dentro del contenedor, con clave; él lo activa y desactiva con
  `&bateria avisos`), sin datos de usuarios: la batería usa mensajes e imágenes de prueba.
- Lo que el bot escribe en los canales (incluido el canal de log de un servidor) queda en
  el propio Stoat.
- Los **casos dudosos** se quedan con el staff del servidor donde ocurrieron: la alerta,
  con ✅/❌, va solo al canal del staff de ese servidor y nunca vuelve a publicar la
  imagen, el dibujo ni el texto del perfil (lleva la mención a la persona, el canal, el
  ID del mensaje y las notas de los clasificadores, o la descripción del modelo de
  visión donde lo hay). Solo cuenta la reacción de quien modera
  allí: ✅ aplica la acción del módulo, y el log del servidor dice quién decidió; ❌ no
  castiga a nadie. Lo que decide el staff le enseña al bot **solo en ese servidor**
  (casos parecidos y su umbral) y no entrena ningún modelo; un ban aplicado por el ✅
  entra en la lista global de bans, como cualquier ban. Los castigos manuales del staff
  no van al dueño del bot. Del ✅/❌ y del castigo deshecho, el dueño del bot solo
  recibe el conteo (la fila "Conteo de la moderación" de la tabla).
- **Lo que llega al dueño del bot**, siempre por mensaje privado con el bot y nunca en un
  canal: el **conteo de la moderación** (solo números), el informe por hora (tipos de
  evento y cantidades), cuánto tarda el automod, los errores del bot (solo la etiqueta)
  y las palabras intentadas como comando en 2 o más servidores. **Ningún mensaje,
  imagen, perfil, fragmento o enlace de usuario**, y ningún ID de persona, de mensaje
  ni de canal. Los comandos del dueño del bot (`&servidores`, `&bateria`, `&frase`, los
  suyos en `&banglobal` y en la lista de bloqueo) solo funcionan por DM con el bot.
- Nada se vende ni se usa para anuncios.

### Tus derechos

- `&privacidad` — lo que el bot guarda sobre ti (incluso cuántos tickets abriste, y de
  cuándo), y el enlace a esta política.
- `&privacidad xp salir` — tu XP en este servidor se borra y deja de contar
  (`&privacidad xp volver` vuelve a contarlo, desde cero).
- `&privacidad borrar` — borra **todo** lo tuyo (XP y saldo) en todos los servidores, y
  borra tus casos dudosos que aún esperan al staff de un servidor, las respuestas en
  páginas que abriste y el motivo que escribiste al abrir tickets. La huella del texto
  de tus casos ya juzgados por el staff sale con ellos, y el bot olvida qué detector te
  castigó por última vez. **Quedan**: los registros de
  moderación de los servidores (advertencias, sanciones, el silencio por el perfil, la
  lista global de bans y la de quienes debe ignorar), el registro de tus tickets (quién
  abrió, cuándo y quién cerró — sin el motivo que escribiste) y la marca de que saliste del XP; `&privacidad`
  muestra cuántos hay de cada uno. Para esos, habla con el staff del servidor o con el
  operador.
