import { Mastra } from "@mastra/core/mastra";
import { OrchestrationWorker } from "@mastra/core/worker";
import { LibSQLStore } from "@mastra/libsql";
import { PinoLogger } from "@mastra/loggers";
import { durableInventoryAgent } from "./agents/durable-inventory-agent";
import { DurableAgentRecoveryWorker } from "./durable-agent-recovery-worker";

export const mastra = new Mastra({
  agents: { durableInventoryAgent },
  storage: new LibSQLStore({
    id: "mastra-storage",
    url: `file:mastra.db`,
  }),
  // Workers are server-side background components. Mastra starts them after
  // storage is initialized and stops them when the server shuts down.
  //
  // Providing this array replaces Mastra's default workers, so we keep the
  // OrchestrationWorker that executes workflow events and steps. The custom
  // recovery worker then scans libSQL at startup and re-drives any durable-agent
  // runs whose process stopped while their workflow was still running.
  workers: [
    new OrchestrationWorker(),
    new DurableAgentRecoveryWorker(),
  ],
  logger: new PinoLogger({
    name: "Mastra",
    level: "info",
  }),
});
