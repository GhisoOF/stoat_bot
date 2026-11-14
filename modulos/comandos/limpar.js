// &purge (id `limpar`) — apaga mensagens em lote

export default {
  id: "limpar",
  modulo: "../moderacao/limpar.js",
  funcao: "cmdLimpar",
  nomes: { en: "purge" },
  apelidos: ["clear", "purge", "limpiar"],
  es: { nome: "limpiar", subcomandos: { tudo: "todo", confirmar: "confirmar" } },
  subcomandos: { tudo: ["all", "everything"], confirmar: "confirm" },
  gerenciavel: true,
  ajuda: {
    grupo: "proteger",
    perm: "ManageMessages",
    uso: { pt: "{&limpar} <1–100> | @pessoa [1–100] | tudo", en: "{&limpar} <1–100> | @user [1–100] | all", es: "{&limpar} <1–100> | @usuario [1–100] | todo" },
    desc: {
      pt: "Apaga as últimas mensagens do canal (1–100). Com uma pessoa (menção, ID ou nome — vale para quem já saiu ou foi banido), só as dela: sem número, todas as que achar (até 100); com número, as mais recentes dela. A busca olha as últimas 500 mensagens do canal, e só a última semana.\n\n`{&limpar.tudo}` — esvazia o canal inteiro. Só o **dono do servidor**, com um código de confirmação que vale 60 s. Não há volta.",
      en: "Deletes the channel's latest messages (1–100). With a person (mention, ID or name — it works for someone who already left or was banned), only theirs: without a number, every one it finds (up to 100); with a number, their most recent ones. The search looks at the channel's latest 500 messages, and only the past week.\n\n`{&limpar.tudo}` — empties the whole channel. **Server owner only**, with a confirmation code valid for 60 s. There's no undo.",
      es: "Borra los últimos mensajes del canal (1–100). Con una persona (mención, ID o nombre — vale para quien ya salió o fue baneado), solo los suyos: sin número, todos los que encuentre (hasta 100); con número, los más recientes suyos. La búsqueda mira los últimos 500 mensajes del canal, y solo la última semana.\n\n`{&limpar.tudo}` — vacía el canal entero. Solo el **dueño del servidor**, con un código de confirmación que vale 60 s. No se puede deshacer.",
    },
    ex: { pt: "{&limpar} @fulano 20", en: "{&limpar} @someone 20", es: "{&limpar} @alguien 20" },
    parametros: [
      { nome: "<1–100>", desc: { pt: "quantas mensagens apagar (as últimas)", en: "how many messages to delete (the latest)", es: "cuántos mensajes borrar (los últimos)" } },
      { nome: { pt: "[@pessoa]", en: "[@user]", es: "[@usuario]" },
        desc: { pt: "só as mensagens dessa pessoa", en: "only that person's messages", es: "solo los mensajes de esa persona" } },
    ],
  },
};
