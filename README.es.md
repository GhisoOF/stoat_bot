# Stoat bot — moderación y utilidades para Stoat

![Licencia](https://img.shields.io/badge/licencia-WTFPL-green) ![Node](https://img.shields.io/badge/node-%E2%89%A522-brightgreen) ![Docker](https://img.shields.io/badge/docker-multi--arch-blue) ![Idiomas](https://img.shields.io/badge/bot-es%20%C2%B7%20en%20%C2%B7%20pt--BR-orange)

🇬🇧 [English](README.md) · 🇧🇷 [Português](README.pt-BR.md) · 🔒 [Política de privacidad](PRIVACIDADE.md) (en portugués)

Bot para la plataforma **Stoat** (el fork de Revolt), en Node.js con [`stoat.js`](https://github.com/stoatchat/javascript-client-sdk). Prefijo predeterminado: **`&`**. Funciona en varios servidores a la vez, cada uno con su configuración, en inglés, portugués o español (`&config idioma`). Todo vive en una base **SQLite** integrada y en **un solo contenedor** — la IA también, si quieres.

## Monta el tuyo

```bash
git clone https://github.com/GhisoOF/stoat_bot && cd stoat_bot
cp .env.example .env    # BOT_TOKEN y DONO — lo demás es opcional
docker compose up -d --build
```

Sin Docker: `npm install && node iniciar.js` (o `node main.js` solo para el bot). En un servidor nuevo, empieza por `&asistente` (configuración guiada) y `&ayuda`.

## La IA por dentro

- **Sin modelo de lenguaje:** la moderación no usa LLM. Los temas prohibidos (`&automod centinela temas`) se deciden por la nota — reglas y listas de términos —, y las imágenes y fotos de perfil pasan por clasificadores pequeños de imagen, en la CPU. En la duda, solo se avisa al staff, con ✅/❌. El bot no conversa, no busca en la web y no genera imágenes.
- **LLM opcional, desactivado por defecto:** quien quiera un juez o una visión por modelo define `MODELO`, `MODELO_MODERACAO` o `MODELO_VISAO` (llama.cpp, descargado en el primer arranque). Sin ellos nada arranca ni se descarga, y el log del arranque dice qué variable activó el LLM.
- **Solo local:** los clasificadores y los modelos corren en tu máquina; nada va a un servicio de IA externo.
- **En un solo lugar:** todo lo que habla con el modelo y con el servicio de imágenes vive en `modulos/moderacao/modelo.js`.

## Lo que expone la máquina

- Imágenes solo del CDN de Stoat, con tope de tamaño; páginas, RSS y listas solo de internet pública (IP comprobada al conectar, cada redirección comprobada).
- Música solo de YouTube, SoundCloud y Spotify. Webhooks: token de 128 bits por gancho, URL por DM, el puerto solo abre si hay un gancho.
- Un servidor no toca a otro: nada se publica en un canal de otro servidor.
- Los servicios internos escuchan en `127.0.0.1` con clave; el contenedor corre sin privilegios.
- Toda búsqueda hacia fuera sale por la conexión de la máquina — usa una VPN para ocultar su IP.

## Comandos

Generado del registro de comandos (`modulos/comandos/`); `&ayuda <comando>` explica cada uno.

<!-- gerado:comandos -->
**🚀 Empezar**

| Comando | Qué hace |
|---|---|
| `&ping` | Muestra la latencia entre el envío del mensaje y el procesamiento del bot |
| `&userinfo` | Muestra el ID, la creación de la cuenta, la entrada al servidor, los roles y la foto de perfil |
| `&tutorial` | por dónde empezar y los conceptos |
| `&asistente` | configuración guiada: el bot pregunta, tú respondes |
| `&staff` | quién es el staff; marcar los roles que moderan |
| `&servidor` | El servidor en el que estás: dueño, creación, miembros y descripción |
| `&ayuda` | esta ayuda: el índice, un grupo o un comando |
| `&info` | el bot en este servidor, los créditos y el soporte |
| `&config` | todo lo que configura este servidor, en un solo lugar |
| `&reset` | Devuelve o bot a la configuración de fábrica en este servidor: automod (todo apagado), sanciones, canal de log |
| `&privacidad` | lo que el bot guarda sobre ti, y borrarlo |

**🛡️ Proteger**

| Comando | Qué hace |
|---|---|
| `&expulsar` | Expulsa a alguien |
| `&ban` | Banea a alguien (vale el ID de quien ya salió) |
| `&desbanear` | Sin nada, lista a los baneados con un número; `&desbanear 3` desbanea al 3.º |
| `&untimeout` | Sin nada, lista a quien está silenciado con un número; `&untimeout 2` le devuelve la voz al 2.º |
| `&silenciar` | Silencia a alguien por un tiempo: la persona solo ve el servidor hasta que se acabe |
| `&limpiar` | Borra los últimos mensajes del canal (1–100) |
| `&advertir` | Da una advertencia |
| `&automod` | La moderación automática en cuatro grupos, cada uno con partes |
| `&banglobal` | Lista de bans compartida entre los servidores del bot |

**🎨 Personalizar**

| Comando | Qué hace |
|---|---|
| `&color` | Pinta un rol |
| `&embed` | Publica un mensaje embed |
| `&reactionrole` | Quien reacciona con el emoji recibe el rol; quien quita la reacción lo pierde |
| `&rss` | El telediario del servidor: las noticias de los feeds salen en un resumen al día, a la hora del servidor |
| `&autorol` | Todo miembro nuevo recibe este rol al entrar |
| `&bienvenida` | Embed que se publica cuando alguien entra al servidor |
| `&despedida` | Embed que se publica cuando alguien sale del servidor (salida, expulsión o ban) |
| `&huso` | Convierte una hora en timestamp: cada persona la ve en su propio huso horario |
| `&webhook` | Servicios externos publican en un canal tuyo: GitHub (push, issues, PR, releases, Actions…), Crafty/Minecraft  |
| `&ticket` | Soporte con un canal privado, por reacción |

**🎮 Diversión**

| Comando | Qué hace |
|---|---|
| `&xp` | Niveles por mensaje, de cada servidor |
| `&tts` | El bot habla en las llamadas |
| `&entrar` | Trae al bot a la llamada y empieza a leer todo lo que se escriba ahí |
| `&salir` | Saca al bot de la llamada: deja de leer el chat y detiene la música |
| `&musica` | Música en la llamada — YouTube, SoundCloud y Spotify, con cola |
| `&dados` | Dados de rol de mesa, con todo |
| `&economia` | La moneda de este servidor — cada servidor tiene la suya |
| `&entretenimiento` | La familia de los juegos y bromas |

**🩺 Diagnóstico**

| Comando | Qué hace |
|---|---|
| `&debug` | El diagnóstico del bot en este servidor |

**👑 Dueño del bot**

| Comando | Qué hace |
|---|---|
| `&servidores` | dónde está el bot, el informe por hora, avisos a todos los servidores |
| `&bateria` | imágenes etiquetadas para la batería de prueba de la visión (por DM) |
| `&frase` | frases de ejemplo para entrenar el clasificador de texto (por DM) |
<!-- /gerado:comandos -->

## Variables de entorno

Generadas del `.env.example` (donde cada una se explica por completo).

<!-- gerado:variaveis -->
| Variable | Ejemplo | Descripción (del `.env.example`, en portugués) |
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

## Desarrollo

```bash
npm install
node scripts/verificar-build.js   # integridad: imports, registro, citas, READMEs, NOVIDADES
node scripts/gerar-readme.js      # regenera las tablas de arriba
node testes.mjs --lista           # las suites de pruebas
```

## Licencia

WTFPL (ver `LICENSE`).
