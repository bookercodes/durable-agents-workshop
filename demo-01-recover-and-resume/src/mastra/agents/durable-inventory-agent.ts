import { Agent } from '@mastra/core/agent';
import { createDurableAgent } from '@mastra/core/agent/durable';
import { createTool } from '@mastra/core/tools';
import { Memory } from '@mastra/memory';
import { z } from 'zod';

const inventoryAuditTool = createTool({
  id: 'inventory-audit',
  description: 'Run the warehouse inventory audit. The audit takes 30 seconds.',
  inputSchema: z.object({}),
  outputSchema: z.object({
    bicycles: z.number(),
    helmets: z.number(),
    completedByProcess: z.number(),
  }),
  execute: async (_inputData, { requestContext }) => {
    const runId = requestContext?.get('runId');

    console.log(
      `[inventory-audit] Run ${runId}: attempt started in process ${process.pid}. Stop the server now, then restart it.`,
    );

    await new Promise(resolve => setTimeout(resolve, 30_000));

    console.log(`[inventory-audit] Run ${runId}: attempt completed in process ${process.pid}.`);

    return {
      bicycles: 42,
      helmets: 67,
      completedByProcess: process.pid,
    };
  },
});

const inventoryAgent = new Agent({
  id: 'durable-inventory-agent',
  name: 'Durable Inventory Agent',
  description: 'Runs an inventory audit that continues after the server restarts.',
  instructions: `You audit warehouse inventory.

When the user asks for an inventory audit:
- Call the inventoryAuditTool exactly once.
- After the tool finishes, report the bicycle count, helmet count, and process ID.
- Keep the response concise.`,
  model: 'openai/gpt-5-mini',
  tools: { inventoryAuditTool },
  memory: new Memory(),
});

export const durableInventoryAgent = createDurableAgent({ agent: inventoryAgent });
