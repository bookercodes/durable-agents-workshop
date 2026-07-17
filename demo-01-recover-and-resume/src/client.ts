import { randomUUID } from "node:crypto";
import { MastraClient, RequestContext } from "@mastra/client-js";
import type { AgentStreamEvent } from "@mastra/core/agent/durable";
import type { ChunkType } from "@mastra/core/stream";

const client = new MastraClient({
  baseUrl: process.env.MASTRA_URL ?? "http://localhost:4111",
  retries: 0,
});

const agent = client.getAgent("durable-inventory-agent");
const runId = randomUUID();
const requestContext = new RequestContext();
requestContext.set("runId", runId);

async function printStream(response: Awaited<ReturnType<typeof agent.observe>>) {
  let finished = false;

  await response.processDataStream({
    onChunk: (event) => {
      const durableEvent = event as unknown as AgentStreamEvent<ChunkType>;

      if (durableEvent.type === "chunk" && durableEvent.data.type === "text-delta") {
        process.stdout.write(durableEvent.data.payload.text);
      }

      if (durableEvent.type === "chunk" && durableEvent.data.type === "tool-call") {
        console.log(`Tool called for run ${runId}: ${durableEvent.data.payload.toolName}`);
      }

      if (durableEvent.type === "finish") {
        finished = true;
        process.stdout.write("\n");
      }
    },
  });

  return finished;
}

console.log(`Run ID: ${runId}`);
console.log("Kill the Mastra server after the inventory tool starts.");

try {
  const generation = agent.generate("Run the inventory audit.", {
    runId,
    requestContext,
    memory: {
      thread: runId,
      resource: "durable-agent-demo",
    },
  });
  const observation = (async () => {
    const response = await agent.observe({ runId });
    await printStream(response);
  })();

  await Promise.all([generation, observation]);
} catch {
  console.log("\nConnection lost. Waiting for the server to recover the run...");

  let finished = false;
  while (!finished) {
    try {
      const response = await agent.observe({ runId });
      finished = await printStream(response);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }
}
