// &frase — as frases de exemplo do dono para o treino do classificador de texto (P7, 14 nov 2026).
// Só o dono do bot, só na DM com o bot. O motor (e o contrato do arquivo que a bateria lê):
// modulos/moderacao/frases.js; o handler: frases-comando.js. R13: só grava o exemplo.

export default {
  id: "frase",
  modulo: "../moderacao/frases-comando.js",
  funcao: "cmdFrase",
  nomes: { en: "phrase" },
  apelidos: ["phrase", "frases", "phrases"],
  es: { nome: "frase", subcomandos: { golpe: "estafa", ameaca: "amenaza", odio: "odio", chocante: "impactante", remover: "quitar", ultima: "ultima", lista: "lista" } },
  subcomandos: { golpe: ["scam", "fraud"], ameaca: "threat", odio: "hate", chocante: ["shocking", "gore"], remover: ["remove", "delete"], ultima: ["last", "latest"], lista: "list" },
  aninhados: ["remover"],
  ajuda: {
    grupo: "dono",
    resumo: { pt: "frases de exemplo para treinar o classificador de texto (por DM)", en: "example phrases to train the text classifier (by DM)", es: "frases de ejemplo para entrenar el clasificador de texto (por DM)" },
    perm: { pt: "dono do bot", en: "bot owner", es: "dueño del bot" },
    uso: {
      pt: "{&frase} [golpe|ameaca|odio|chocante|ok ‹texto› | lista | remover ‹código›|ultima]",
      en: "{&frase} [scam|threat|hate|shocking|ok ‹text› | list | remove ‹code›|last]",
      es: "{&frase} [estafa|amenaza|odio|impactante|ok ‹texto› | lista | quitar ‹código›|ultima]",
    },
    desc: {
      pt: "**Só o dono do bot, só na DM com o bot.** Guarda frases de exemplo, com o rótulo, para a bateria treinar e medir o classificador de texto.\n\n`{&frase} ‹rótulo› ‹texto›` — guarda a frase. Rótulos: `golpe`, `ameaca`, `odio`, `chocante` (as classes do classificador) e `ok` (frase normal que foi punida por engano). A resposta mostra o que o bot faz **hoje** com ela: a nota do sentinela, os sinais, e se puniria uma conta nova e na sensibilidade média.\n`{&frase}` — quantas há por rótulo (teto: 5000)\n`{&frase.lista}` — as 10 últimas\n`{&frase.remover} ‹código›|ultima` — tira uma\n\n**Não age sobre ninguém:** só grava o exemplo. Fica o texto que você mandou (até 2000 caracteres), o rótulo e a data — sem autor, sem servidor — até você remover. **Antes de gravar, menções, IDs e @nomes viram um marcador** (a resposta diz quantos): a frase guardada não leva identificador de ninguém. Frase repetida não entra de novo. A frase só muda o comportamento do bot depois do próximo treino da bateria (e de o modelo novo ser instalado).",
      en: "**Bot owner only, only in your DM with the bot.** Stores labelled example phrases for the test set to train and measure the text classifier.\n\n`{&frase} ‹label› ‹text›` — stores the phrase. Labels: `scam`, `threat`, `hate`, `shocking` (the classifier's classes) and `ok` (a normal phrase that was punished by mistake). The reply shows what the bot does with it **today**: the sentinel's score, the signals, and whether it would punish a new account and at medium sensitivity.\n`{&frase}` — how many there are per label (cap: 5000)\n`{&frase.lista}` — the latest 10\n`{&frase.remover} ‹code›|last` — removes one\n\n**It acts on no one:** it only stores the example. What stays is the text you sent (up to 2000 characters), the label and the date — no author, no server — until you remove it. **Before saving, mentions, IDs and @names become a marker** (the reply says how many): the stored phrase carries nobody's identifier. A repeated phrase isn't stored twice. A phrase only changes the bot's behaviour after the test set's next training run (and once the new model is installed).",
      es: "**Solo el dueño del bot, solo por DM con el bot.** Guarda frases de ejemplo, con su etiqueta, para que la batería entrene y mida el clasificador de texto.\n\n`{&frase} ‹etiqueta› ‹texto›` — guarda la frase. Etiquetas: `estafa`, `amenaza`, `odio`, `impactante` (las clases del clasificador) y `ok` (frase normal que fue castigada por error). La respuesta muestra lo que el bot hace **hoy** con ella: la nota del centinela, las señales, y si castigaría a una cuenta nueva y en la sensibilidad media.\n`{&frase}` — cuántas hay por etiqueta (tope: 5000)\n`{&frase.lista}` — las 10 últimas\n`{&frase.remover} ‹código›|ultima` — quita una\n\n**No actúa sobre nadie:** solo guarda el ejemplo. Queda el texto que enviaste (hasta 2000 caracteres), la etiqueta y la fecha — sin autor, sin servidor — hasta que la quites. **Antes de guardar, las menciones, los IDs y los @nombres se cambian por un marcador** (la respuesta dice cuántos): la frase guardada no lleva el identificador de nadie. Una frase repetida no entra otra vez. La frase solo cambia el comportamiento del bot después del próximo entrenamiento de la batería (y de instalar el modelo nuevo).",
    },
    ex: { pt: "{&frase} golpe Bored? Let's have fun a little on txlx_grxm", en: "{&frase} scam Bored? Let's have fun a little on txlx_grxm", es: "{&frase} estafa Bored? Let's have fun a little on txlx_grxm" },
  },
};
