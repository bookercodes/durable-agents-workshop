import { Mastra } from '@mastra/core/mastra';
import { registerApiRoute } from '@mastra/core/server';
import { durableDeepSearchAgent } from './agents/deep-search-agent';

export const mastra = new Mastra({
  agents: { durableDeepSearchAgent },
  server: {
    port: 4114,
    apiRoutes: [
      registerApiRoute('/durable-runs/:runId/stop', {
        method: 'POST',
        handler: async c => {
          const observation = await durableDeepSearchAgent.observe(c.req.param('runId'), {
            offset: Number.MAX_SAFE_INTEGER,
          });

          observation.abort('Stopped by the user');
          await observation.fullStream.cancel();

          return c.json({ stopped: true });
        },
      }),
    ],
  },
});
