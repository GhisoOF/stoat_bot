// boot-env.js — a conferência do .env ANTES de qualquer outro módulo do bot (12 nov 2026, P7).
//
// Importado pelo main.js logo depois do dotenv e do env.js: os imports rodam em ordem, então isto
// acontece antes de o resto ser carregado (timers, banco, handlers de erro). Antes, a conferência
// ficava no FIM do main.js: um número inválido lido no topo (INATIVIDADE_MS=10min) caía no handler de
// exceção, que o engolia — o processo saía com código 0 ou ficava de pé sem conectar.
// Regra do Reparo: config inválida PARA o boot, com a lista do que corrigir e código 1.
import { problemasDoBot, avisosDoEnv } from "./env.js";

const problemas = problemasDoBot();
if (problemas.length) {
  console.error(`[ENV] O .env tem ${problemas.length} problema(s) — nada foi iniciado:\n  - ${problemas.join("\n  - ")}`);
  process.exit(1);
}
for (const a of avisosDoEnv()) console.warn(`[ENV] ${a}`);
