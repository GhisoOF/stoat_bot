# Stoat bot — moderação e utilidades para o Stoat

![Licença](https://img.shields.io/badge/licen%C3%A7a-WTFPL-green) ![Node](https://img.shields.io/badge/node-%E2%89%A522-brightgreen) ![Docker](https://img.shields.io/badge/docker-multi--arch-blue) ![Idiomas](https://img.shields.io/badge/bot-pt--BR%20%C2%B7%20en%20%C2%B7%20es-orange)

🇬🇧 [English](README.md) · 🇪🇸 [Español](README.es.md) · 🔒 [Política de privacidade](PRIVACIDADE.md)

Bot para a plataforma **Stoat** (o fork do Revolt), em Node.js com a [`stoat.js`](https://github.com/stoatchat/javascript-client-sdk). Prefixo padrão: **`&`**. Roda em vários servidores ao mesmo tempo, cada um com a sua configuração, em inglês, português ou espanhol (`&config idioma`). Tudo mora num banco **SQLite** embutido e num **container só** — a IA também, se você quiser.

## Subir o seu

```bash
git clone https://github.com/GhisoOF/stoat_bot && cd stoat_bot
cp .env.example .env    # BOT_TOKEN e DONO — o resto é opcional
docker compose up -d --build
```

Sem Docker: `npm install && node iniciar.js` (ou `node main.js` só para o bot). Num servidor novo, comece por `&assistente` (configuração guiada) e `&help`.

## A IA por dentro

- **Sem modelo de linguagem:** a moderação não usa LLM. Os temas proibidos (`&automod sentinela assuntos`) decidem pela nota — regras e listas de termos —, e imagens e fotos de perfil passam por classificadores pequenos de imagem, na CPU. Na dúvida, só a staff é alertada, com ✅/❌. O bot não conversa, não busca na web e não gera imagem.
- **LLM opcional, desligado por padrão:** quem quiser um juiz ou uma visão por modelo define `MODELO`, `MODELO_MODERACAO` ou `MODELO_VISAO` (llama.cpp, baixado no primeiro arranque). Sem eles nada sobe nem é baixado, e o log do boot diz qual variável ligou o LLM.
- **Só local:** classificadores e modelos rodam na sua máquina; nada vai a um serviço de IA de fora.
- **Num ponto só:** tudo o que fala com o modelo e com o serviço das imagens mora em `modulos/moderacao/modelo.js`.

## O que a máquina expõe

- Imagens só do CDN do Stoat, com teto de tamanho; páginas, RSS e listas só da internet pública (IP conferido na conexão, cada redirect conferido).
- Música só de YouTube, SoundCloud e Spotify. Webhooks: token de 128 bits por gancho, URL por DM, a porta só abre se houver gancho.
- Um servidor não mexe no outro: nada é publicado em canal de outro servidor.
- Serviços internos ouvem em `127.0.0.1` com chave; o container roda sem privilégios.
- Toda busca para fora sai pela conexão da máquina — use uma VPN para esconder o IP.

## Comandos

Gerado do registro de comandos (`modulos/comandos/`); `&help <comando>` explica cada um.

<!-- gerado:comandos -->
**🚀 Começar**

| Comando | O que faz |
|---|---|
| `&ping` | Mostra a latência entre o envio da mensagem e o processamento do bot |
| `&userinfo` | Mostra ID, criação da conta, entrada no servidor, cargos e a foto de perfil |
| `&tutorial` | por onde começar e os conceitos |
| `&assistente` | configuração guiada: o bot pergunta, você responde |
| `&staff` | quem é a equipe; marcar os cargos que moderam |
| `&servidor` | O servidor em que você está: dono, criação, membros e descrição |
| `&help` | esta ajuda: o índice, um grupo ou um comando |
| `&sobre` | o bot neste servidor, os créditos e o suporte |
| `&config` | tudo o que este servidor configura, num lugar só |
| `&reset` | Volta o bot à configuração de fábrica neste servidor: automod (tudo desligado), punição, canal de log, boas-vi |
| `&privacidade` | o que o bot guarda sobre você, e apagar |

**🛡️ Proteger**

| Comando | O que faz |
|---|---|
| `&kick` | Expulsa alguém |
| `&ban` | Bane alguém (vale o ID de quem já saiu) |
| `&unban` | Sem nada, lista os banidos com um número; `&unban 3` desbane o 3º |
| `&untimeout` | Sem nada, lista quem está silenciado com um número; `&untimeout 2` devolve a voz ao 2º |
| `&silenciar` | Silencia alguém por um tempo: a pessoa só vê o servidor até o tempo acabar |
| `&limpar` | Apaga as últimas mensagens do canal (1–100) |
| `&warn` | Dá um aviso |
| `&automod` | A moderação automática em quatro grupos, cada um com partes |
| `&banglobal` | Lista de bans compartilhada entre os servidores do bot |

**🎨 Personalizar**

| Comando | O que faz |
|---|---|
| `&cor` | Pinta um cargo |
| `&embed` | Publica uma mensagem embed |
| `&reactionrole` | Quem reage com o emoji ganha o cargo; quem tira a reação perde |
| `&rss` | O telejornal do servidor: as notícias dos feeds saem num resumo por dia, no horário do servidor |
| `&autorole` | Todo membro novo recebe esse cargo ao entrar |
| `&boasvindas` | Embed publicado quando alguém entra no servidor |
| `&adeus` | Embed publicado quando alguém sai do servidor (saída, expulsão ou ban) |
| `&fuso` | Converte um horário em timestamp: cada pessoa vê a hora no próprio fuso |
| `&webhook` | Serviços externos publicam num canal seu: GitHub (push, issues, PR, releases, Actions…), Crafty/Minecraft e qu |
| `&ticket` | Suporte com canal privado, por reação |

**🎮 Diversão**

| Comando | O que faz |
|---|---|
| `&xp` | Níveis por mensagem, de cada servidor |
| `&tts` | O bot fala nas calls |
| `&entrar` | Traz o bot para a call e ele passa a falar tudo que for escrito ali |
| `&sair` | Tira o bot da call: para de ler o chat e para a música |
| `&musica` | Música na call — YouTube, SoundCloud e Spotify, com fila |
| `&rolar` | Dados de RPG de mesa, com tudo |
| `&economia` | A moeda deste servidor — cada servidor tem a sua |
| `&entretenimento` | A família das brincadeiras |

**🩺 Diagnóstico**

| Comando | O que faz |
|---|---|
| `&debug` | O diagnóstico do bot neste servidor |

**👑 Dono do bot**

| Comando | O que faz |
|---|---|
| `&servidores` | onde o bot está, o relatório por hora, avisos a todos os servidores |
| `&bateria` | imagens rotuladas para a bateria de teste da visão (por DM) |
| `&frase` | frases de exemplo para treinar o classificador de texto (por DM) |
<!-- /gerado:comandos -->

## Variáveis de ambiente

Geradas do `.env.example` (onde cada uma é explicada por inteiro).

<!-- gerado:variaveis -->
| Variável | Exemplo | Descrição (do `.env.example`) |
|---|---|---|
| `BOT_TOKEN` | — | Token do bot (crie um bot no Stoat/Revolt e cole o token aqui) |
| `DONO` | — | ID do perfil do DONO do bot (clique no seu perfil → copiar ID). |
| `BOT_NOME` | — | O nome do bot onde um nome próprio aparece (o adversário do jogo da velha, o título do &info quando a conta não tem nome de exibição). |
| `CRIADOR` | — | Quem criou o bot — aparece nos créditos do &info ("Criado por …"). |
| `IA` | `1` | (24 dez 2026, P10) A moderação roda SEM modelo de linguagem (LLM): os temas proibidos (&automod sentinela assuntos) decidem pela nota — regras e listas de termo |
| `IA_TTL` | `300` | Só com modelo de linguagem: ele sai da memória depois de 5 min parado (IA_TTL, em segundos) — os pedidos da moderação são esporádicos. |
| `LLAMA_CTX` | `8192` | Contexto do modelo (LLAMA_CTX, padrão 8192): a visão precisa de espaço para a imagem. |
| `IA_MODO` | `local` | Onde o modelo de linguagem OPCIONAL roda: "local" roda os modelos na sua máquina (sem custo, sem token, ~2–4 GB de RAM livre; nada sai da máquina). |
| `MODELO` | `bartowski/Qwen2.5-3B-Instruct-GGUF:Q4_K_M` | OPCIONAL — o JUIZ dos temas proibidos por modelo de linguagem: um GGUF do Hugging Face (usuario/repo:quantização), baixado no primeiro arranque e guardado no vo |
| `MODELO_MODERACAO` | `ggml-org/gemma-3-1b-it-GGUF:Q4_K_M` | Um modelo SÓ para o juiz, se quiser outro que o MODELO (vence o MODELO; ~0,8 GB em Q4): |
| `LLAMA_CTX_MODERACAO` | `4096` | Contexto do juiz (vazio = o LLAMA_CTX de todos; com o mesmo modelo na visão, não fica menor que o LLAMA_CTX): |
| `MODELO_VISAO` | `LiquidAI/LFM2.5-VL-3B-GGUF:Q4_K_M` | OPCIONAL — modelo multimodal para DESCREVER imagens e fotos de perfil. |
| `LLAMA_SWAP_YAML` | `/data/llama-swap.yaml` | Onde o iniciar.js grava a configuração do llama-swap (gerada no boot). |
| `IDIOMA_PADRAO` | `en` | O idioma oficial do bot é o inglês: servidor novo (e o &reset) começa nele. |
| `CONFIG_PATH` | `./dados/automod-config.json` | SÓ para rodar FORA do Docker (node main.js direto). |
| `DB_PATH` | `./dados/stoat.db` | — |
| `TZ` | `America/Sao_Paulo` | — |
| `IA_SERVICO_URL` | — | Serviço de IA (a visão e o hash das imagens): sobe embutido no container (localhost:8090). |
| `LLM_URL` | `http://host.docker.internal:8081` | OPCIONAL — inferência (llama.cpp / llama-swap, formato OpenAI) num servidor de modelos de FORA (no modo local o iniciar.js define tudo). |
| `LLM_MODEL_JUIZ` | — | — |
| `LLM_MODEL_VISAO` | — | — |
| `VOZ_ATIVA` | `0` | Voz nas calls (opcional): VOZ_ATIVA=1 e pronto — o Piper vem na imagem e as vozes são baixadas sozinhas no primeiro arranque (para o volume). |
| `VOZES` | `pt_BR-faber-medium` | Quais vozes baixar (nomes do catálogo https://huggingface.co/rhasspy/piper-voices, separados por vírgula; a primeira vira a padrão). |
| `VOZ_CHAVE` | — | Senha do serviço de voz embutido. |
| `IA_SERVICO_CHAVE` | — | — |
| `SERVICO_HOST` | `127.0.0.1` | (IA_CHAVE também vale como chave do serviço de IA — o bot e o serviço leem as duas.) Serviço de voz NATIVO (fora do container): sem VOZ_CHAVE ele não sobe, e el |
| `SUPER_ADMINS` | — | Super-admins do bot (IDs separados por vírgula). |
| `LLM_PARALELO` | `2` | Dois papéis: LLM_MODEL_JUIZ (o juiz dos temas proibidos; sem ele, o LLM_MODEL) e LLM_MODEL_VISAO. |
| `LLM_ESPERAS_429` | `2000,5000,10000` | Esperas (ms) antes de repetir quando o llama-swap responde 429 (lotado): |
| `LLM_TIMEOUT_MS` | `300000` | Teto de espera de um pedido ao modelo (ms): |
| `PRIORIDADE_SERVIDORES` | — | Prioridade no limite: o dono do bot (DONO) e o servidor dele passam na frente no teto de músicas. |
| `MUSICA_MAX_SIMULTANEAS` | `3` | Músicas tocando ao mesmo tempo (cada uma é um yt-dlp + ffmpeg). |
| `SLOWMODE_ESPERA_MAX_S` | `30` | Canal com modo lento: o bot espera a vez (o Stoat aplica o modo lento ao bot sem a permissão "Ignorar modo lento"). |
| `CANAIS_CONFERIR_S` | `10` | Canal liberado ao bot pela permissão do próprio canal: o Stoat não avisa a conexão e o bot escrevia lá sem ouvir comando nenhum. |
| `AUTOMOD_CONFIRMAR_HORAS` | `24` | O silêncio é o timeout nativo do Stoat (o bot precisa de TimeoutMembers). |
| `CLASSIFICADOR_TEXTO` | `1` | Classificador de texto pequeno (P5): um sinal a mais na nota do sentinela, lido do arquivo classificador-texto.json que a bateria do dono gera. |
| `CLASSIFICADOR_TEXTO_ARQUIVO` | `/data/classificador-texto.json` | Onde está o arquivo do modelo (caminho absoluto). |
| `PAGINAS_DIAS` | `7` | Botões ◀ ▶ das mensagens paginadas continuam valendo por estes dias, mesmo depois de o bot reiniciar. |
| `RELATORIO_SERVIDOR` | — | O servidor do dono do bot. |
| `BATERIA_AVISO_PORTA` | `8097` | Porta interna por onde a bateria de teste do dono avisa o bot, que repassa à DM dele. |
| `WEBHOOK_BIND` | `127.0.0.1` | Em que endereço da máquina o receptor de webhooks fica: 127.0.0.1 (padrão, só a máquina; o Tailscale Funnel segue funcionando) · 172.17.0.1 (só os containers, e |
| `WEBHOOK_SERVIDORES` | `*` | Quais servidores podem criar webhooks (ids separados por vírgula; * = todos). |
| `WEBHOOK_MAX_POR_SERVIDOR` | `10` | Tetos do receptor: ganchos por servidor, publicações por minuto (todos os ganchos somados) e tentativas com token errado por minuto. |
| `WEBHOOK_TETO_GLOBAL_MIN` | `240` | — |
| `WEBHOOK_TETO_ERROS_MIN` | `60` | — |
| `RSS_SERVIDORES` | — | Quais servidores podem ter RSS (vazio = todos) e quantos feeds cada um. |
| `RSS_MAX_FEEDS` | `25` | — |
| `RSS_AGORA_MIN_MS` | `300000` | Intervalo mínimo do `&rss agora` por servidor (ms). |
| `TICKET_MAX_ABERTOS` | `20` | Tickets abertos ao mesmo tempo por servidor. |
| `MUSICA_YTDLP_TIMEOUT_MS` | `60000` | Tetos do yt-dlp (ms): a consulta do vídeo, e a música tocando sem chegar dado. |
| `MUSICA_YTDLP_PARADO_MS` | `120000` | — |
| `MUSICA_HOSTS` | — | Links de música só destes sites (os padrões: YouTube, SoundCloud, Spotify); acrescente outros hosts aqui, separados por vírgula. |
| `MUSICA_COOKIES` | `/data/yt-cookies.txt` | Vídeo do YouTube com restrição de idade só toca logado. |
| `POLITICA_PRIVACIDADE_URL` | `https://github.com/GhisoOF/stoat_bot/blob/main/PRIVACIDADE.md` | Política de privacidade que o &privacidade e o &sobre mostram. |
| `LOG_ANONIMO` | `1` | O log do container leva os IDs do Stoat como pseudônimo (o segredo fica em /data/log-segredo.key, ou em LOG_SEGREDO). |
| `LOG_SEGREDO` | — | — |
| `LOG_MAX_TAMANHO` | `10m` | Tamanho do log do container: até LOG_MAX_ARQUIVOS arquivos de LOG_MAX_TAMANHO. |
| `LOG_MAX_ARQUIVOS` | `5` | — |
| `MEMORIA_LIMITE` | `24g` | Memória máxima do container do bot (os modelos da moderação incluídos). |
| `DIAS_APOS_SAIDA` | `30` | Dias depois de o bot sair de um servidor até os dados dele serem apagados. |
| `STOAT_API` | `https://api.stoat.chat` | Endereço da API do Stoat (instância própria). |
| `CDN_URL` | `https://cdn.stoatusercontent.com` | CDN dos anexos do Stoat (de onde a visão lê as imagens). |
| `AUTUMN_URL` | — | Para onde o bot sobe anexos (vazio = o que a API anuncia). |
| `STATUS_TEXT` | — | Texto do status do bot (vazio = "prefix: &"). |
| `INATIVIDADE_MS` | `600000` | Sem evento nenhum do Stoat por este tempo (ms), o bot reinicia. |
| `HEARTBEAT_MS` | `300000` | Intervalo (ms) da linha "[VIVO]" no log. |
| `LOGIN_MAX_TENTATIVAS` | `10` | Tentativas de login antes de encerrar para o container ser recriado. |
| `MSG_LOG` | `1` | Com a depuração do dono ligada, 0 tira do log o trecho de cada mensagem. |
| `REDE_MAX_BYTES` | `5242880` | Teto (bytes) de qualquer resposta que o bot lê de fora (feeds, listas). |
| `LOG_MIDIA_MAX_BYTES` | `10485760` | Teto (bytes) da mídia apagada que é copiada para o canal de log. |
| `MEMBROS_CACHE_MS` | `600000` | Validade (ms) da lista de membros em memória. |
| `STATS_JANELA_MIN` | `15` | Janela (min) da conta de mensagens por minuto do &servidores. |
| `DNS_FALLBACK` | `1.1.1.1,8.8.8.8` | DNS públicos usados quando o DNS da máquina falha (serviço de IA). |
| `IA_PORTA` | `8090` | Porta do serviço de IA embutido; o bot chama nesta mesma porta. |
| `VOZ_PORTA` | `8091` | Porta do serviço de voz embutido; o bot chama nesta mesma porta. |
| `LLAMA_PORTA` | `8082` | Porta do llama-server/llama-swap embutido (o LLM_URL do modo local). |
| `VOZ_SERVICO_URL` | — | Endereço do serviço de voz, se rodar fora do container. |
| `IA_CHAVE` | — | Chave do serviço de IA (sinônimo de IA_SERVICO_CHAVE). |
| `LLM_MODEL` | — | Nome do modelo quando não há LLM_MODEL_JUIZ (servidor de modelos de fora). |
| `LLAMA_BIN` | `/usr/local/bin/llama-server` | Caminho do llama-server na imagem. |
| `SWAP_BIN` | `/usr/local/bin/llama-swap` | Caminho do llama-swap na imagem. |
| `LLAMA_CACHE` | `/data/modelos` | Onde os modelos baixados ficam. |
| `LLAMA_NGL` | `999` | Camadas do modelo na GPU (999 = todas; 0 = só CPU). |
| `LLAMA_FLAGS` | — | Flags extras do llama-server (ex.: --temp 1.0 --top-p 0.95). |
| `PIPER_BIN` | — | Binário do Piper (voz) fora do container. |
| `PIPER_VOZES` | `/data/vozes` | Pasta das vozes do Piper. |
| `PIPER_VOZ` | — | Voz padrão do Piper (vazio = a primeira de VOZES). |
| `YTDLP_BIN` | `yt-dlp` | Binário do yt-dlp. |
| `IMAGEM_HOSTS_PERMITIDOS` | — | Hosts extras de onde a visão aceita imagem (além do CDN do Stoat). |
| `IMAGEM_LADO_VISAO` | `1280` | Lado máximo (px) da imagem entregue ao modelo. |
| `IMAGEM_MAX_BYTES` | `8388608` | Teto (bytes) da imagem baixada para análise. |
| `IMAGEM_MAX_PIXELS` | `32000000` | Teto de pixels decodificados. |
| `IMAGEM_TIMEOUT_MS` | `120000` | Teto (ms) da análise de uma imagem. |
| `IMAGEM_FILA_MAX` | `20` | Imagens esperando análise ao mesmo tempo (o excedente não é analisado). |
| `IMAGEM_VISAO` | `auto` | Qual visão olha as imagens em mensagem e as fotos de perfil: auto (padrão: a visão leve; o modelo de visão só entra se houver um configurado, com a leve fora ou |
| `VISAO_LEVE` | `1` | Dois classificadores pequenos em ONNX: nudez (nsfw-vit) e a torre CLIP ViT-B/32 com as "cabeças" que VOCÊ treina nas suas imagens (bateria: ./iniciar.sh visao-l |
| `VISAO_LEVE_DIR` | `/data/visao-leve` | Pasta dos modelos e do runtime (padrão: visao-leve/ ao lado do banco, no volume). |
| `VISAO_LEVE_CABECAS` | `/data/cabecas-imagem.json` | O arquivo das cabeças exportado pela bateria (padrão: cabecas-imagem.json ao lado do banco). |
| `VISAO_LEVE_THREADS` | `2` | Threads de CPU por imagem. |
| `VISAO_LEVE_TTL_S` | `600` | Segundos parado até descarregar os modelos da memória. |
| `VISAO_LEVE_BAIXAR` | `1` | 0 = não baixa nada sozinho (você põe os arquivos na pasta). |
| `AUTOMOD_DEBUG` | `0` | 1 liga o passo a passo do automod no log (sem o conteúdo das mensagens). |
| `BLOCKLIST_MAX_MB` | `200` | Tamanho máximo (MB) de uma lista de bloqueio de links. |
| `LIMPAR_TUDO_MAX` | `5000` | Teto de mensagens do `&limpar tudo`. |
| `LIMPAR_BUSCA_MAX` | `500` | Quantas mensagens do canal o `&limpar @pessoa` olha para achar as dela. |
| `RAID_JANELA_MS` | `900000` | Anti-raid: janela (ms) em que as contas novas são contadas. |
| `RAID_MIN_CONTAS` | `3` | Anti-raid: quantas contas novas na janela ligam a proteção. |
| `RAID_DURACAO_MS` | `1800000` | Anti-raid: quanto tempo (ms) a proteção fica ligada. |
| `QUARENTENA_MS` | `1800000` | Quarentena (ms) de quem a punição não conseguiu silenciar. |
| `SENTINELA_JANELA_MS` | `600000` | Sentinela: janela (ms) dos sinais somados por pessoa. |
| `SENTINELA_MIN_SINAIS` | `3` | Sentinela: sinais na janela para alertar a staff. |
| `SENTINELA_RECARGA_MS` | `1800000` | Sentinela: intervalo mínimo (ms) entre alertas da mesma pessoa. |
| `SENTINELA_DANO_JANELA_MS` | `43200000` | Padrão de dano: janela (ms) das mensagens somadas por pessoa. |
| `SENTINELA_DANO_LIMIAR` | `4` | Padrão de dano: soma que gera o alerta. |
| `SENTINELA_DANO_RECARGA_MS` | `21600000` | Padrão de dano: intervalo mínimo (ms) entre alertas da mesma pessoa. |
| `BANGLOBAL_IMPORT_MS` | `21600000` | Intervalo (ms) da sincronização dos bans de cada servidor. |
| `BANGLOBAL_IMPORT_BOOT_MS` | `60000` | Espera (ms) depois do boot até a primeira sincronização. |
| `BANGLOBAL_ESPACO_MS` | `3000` | Respiro (ms) entre um servidor e outro na sincronização. |
| `BANGLOBAL_PROPAGAR_ESPERA_MS` | `1500` | Espera (ms) depois de uma saída para conferir se foi ban. |
| `BANGLOBAL_BOT_CACHE_MS` | `1800000` | Por quanto tempo (ms) vale o "não é bot" de uma conta. |
| `BANGLOBAL_DISCOVER_URL` | `https://stt.gg/discover/bots` | Página pública de bots usada para não listar bots. |
| `BANGLOBAL_DISCOVER_MS` | `21600000` | Validade (ms) da leitura dessa página. |
| `TTS_SERVIDORES` | — | Quais servidores podem usar a voz/TTS (ids separados por vírgula; * = todos; vazio = nenhum). |
| `TTS_COOLDOWN_MS` | `0` | Intervalo mínimo (ms) entre leituras do TTS por pessoa. |
| `TTS_MAX_CHARS` | `400` | Tamanho máximo do texto lido pelo TTS. |
| `TTS_TIMEOUT_MS` | `40000` | Teto (ms) de um pedido ao serviço de voz. |
| `RSS_INTERVALO_MS` | `3600000` | Intervalo (ms) entre as buscas dos feeds RSS. |
| `RSS_MAX_ITENS` | `50` | Itens lidos por feed a cada busca. |
| `RSS_MAX_BYTES` | `3145728` | Teto (bytes) de um feed. |
| `RR_PAUSA_MS` | `750` | Pausa (ms) entre reações do painel de cargos por reação. |
| `TICKET_MAX_MSGS` | `1000` | Mensagens na transcrição de um ticket. |
| `TICKET_VIGIA_MS` | `15000` | Intervalo (ms) da vigia das reações dos tickets. |
| `XP_RECONFERIR_MS` | `21600000` | Intervalo (ms) para reconferir os cargos de nível. |
| `XP_DEBUG` | `0` | 1 liga o detalhe do XP no log. |
| `WEBHOOK_PORTA` | `8095` | Porta do receptor de webhooks. |
| `WEBHOOK_ESCUTA` | `127.0.0.1` | Endereço em que o receptor escuta dentro do container. |
| `WEBHOOK_URL_BASE` | — | Endereço público dos ganchos (o do funnel), mostrado ao criar um. |
| `WEBHOOK_TETO_MIN` | `30` | Publicações por minuto de cada gancho. |
| `WEBHOOK_MAX_CONEXOES` | `64` | Conexões simultâneas do receptor. |
| `MUSICA_DUCK` | `0.2` | Volume da música enquanto o TTS fala (0.05 a 1). |
| `MUSICA_ESPERA_INICIO_MS` | `20000` | Espera (ms) até o áudio de uma música começar. |
| `MUSICA_MAX_FILA` | `200` | Músicas na fila por servidor. |
| `MUSICA_YT_CLIENTES` | `android,tv` | Clientes do YouTube que o yt-dlp usa. |
| `SPOTIFY_ID` | — | Credenciais do Spotify (para ler playlists). |
| `SPOTIFY_SECRET` | — | — |
| `VOZ_DEBUG` | `0` | 1 liga o detalhe da voz no log. |
| `VOZ_ENTRAR_TIMEOUT_MS` | `20000` | Teto (ms) para entrar numa call. |
| `VOZ_JOIN_TIMEOUT_MS` | `25000` | Teto (ms) da conexão com a call. |
| `VOZ_FALA_MAX_MS` | `45000` | Teto (ms) de uma fala do TTS. |
| `VOZ_MAX_FILA` | `5` | Falas esperando na fila do TTS. |
| `VOZ_LIVEKIT_URL` | — | Endereço do LiveKit (vazio = o que o Stoat anuncia). |
| `VOZ_NODE_LIVEKIT` | — | Nome do nó do LiveKit a usar (vazio = o primeiro). |
| `LIVEKIT_LOG_LEVEL` | `warn` | Nível do log do LiveKit. |
<!-- /gerado:variaveis -->

## Desenvolvimento

```bash
npm install
node scripts/verificar-build.js   # integridade: imports, registro, citações, READMEs, NOVIDADES
node scripts/gerar-readme.js      # regera as tabelas acima
node testes.mjs --lista           # as suítes de teste
```

## Licença

WTFPL (veja `LICENSE`).
