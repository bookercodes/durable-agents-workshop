import { MastraWorker } from "@mastra/core/worker";

export class DurableAgentRecoveryWorker extends MastraWorker {
  readonly name = "durable-agent-recovery";
  #isRunning = false;

  async start() {
    this.#isRunning = true;
    await this.mastra?.recoverAllDurableAgents();
  }

  async stop() {
    this.#isRunning = false;
  }

  get isRunning() {
    return this.#isRunning;
  }
}
