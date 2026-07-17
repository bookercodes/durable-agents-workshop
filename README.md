# Build Durable Agents That Run for Days with Mastra

Code examples from the Mastra durable agents workshop.

- [Watch the recording](https://www.youtube.com/watch?v=GnRshJRM6X8)
- [Workshop event page](https://luma.com/event/evt-okgiFjXlTvsQdJk)

## Requirements

- Node.js 22.13 or newer
- [pnpm](https://pnpm.io/)
- [`OPENAI_API_KEY`](https://platform.openai.com/api-keys) for all demos
- [`EXA_API_KEY`](https://dashboard.exa.ai/api-keys) for `demo-00-durable-stream`

Install dependencies inside the demo you want to run, copy its `.env.example` file as described in its README, and add the required API keys.

## Demos

- [`demo-00-durable-stream`](./demo-00-durable-stream): disconnect and reconnect to a running agent stream.
- [`demo-01-recover-and-resume`](./demo-01-recover-and-resume): recover an interrupted agent after a server restart.
- [`demo-02-wake-and-work`](./demo-02-wake-and-work): wake an idle agent with a GitHub event.

Each demo has its own setup and run instructions.
