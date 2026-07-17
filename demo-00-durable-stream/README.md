# In-process durable agent reconnect

This demo has two separate applications:

- A Mastra server running an in-process durable agent on port `4114`.
- A minimal React and Vite SPA running on port `5173` and using `@mastra/client-js` to call Mastra's built-in `/api` routes.

The page lets you start a run, disconnect its observer, and reconnect at the first unread event.

The agent uses Exa's hosted MCP tools to search broadly, read selected result pages, follow promising links, and run follow-up searches before writing its report.

## Run it

Requires Node.js 22.13 or later, `OPENAI_API_KEY`, and `EXA_API_KEY`.

```bash
pnpm install
cp .env.example .env
pnpm dev
```

In a second terminal:

```bash
pnpm dev:web
```

Open [the SPA](http://localhost:5173). You can also inspect **Durable Deep Search Agent** in [Mastra Studio](http://localhost:4114).

## The API flow

The SPA uses `@mastra/client-js` with only built-in Mastra endpoints.

It starts detached work with:

```http
POST /api/agents/durable-deep-search-agent/send-message

{
  "message": "How are AI coding agents changing software development in 2026?",
  "resourceId": "durable-stream-demo",
  "threadId": "..."
}
```

`send-message` returns a `runId` without tying execution to a streaming HTTP request. The SPA observes that run with:

```http
POST /api/agents/durable-deep-search-agent/observe

{ "runId": "...", "offset": 0 }
```

After processing event `N`, the SPA stores `N + 1` as the next offset. Disconnecting aborts only the `/observe` request. Reconnecting sends the same `runId` and stored offset, so Mastra replays missed cached events before continuing with live events.

The thread ID, active run ID, next offset, and active partial response are kept in `localStorage` for exact reconnection. Completed chat history is loaded from Mastra memory instead of being duplicated in browser storage. Each new message reuses the same thread, so turns append to the conversation and the agent retains context.

The **Stop** button calls a small same-process route that aborts the active durable run by `runId`. Mastra's current thread-abort API uses a different controller and doesn't reliably stop a `DurableAgent` started through `sendMessage()`. Reload the page when demonstrating a temporary client disconnect; the refreshed page reconnects automatically without stopping the run.

## Why not start with `/stream`?

Mastra's built-in `/api/agents/:agentId/stream` route forwards the request's `AbortSignal` to the agent. A genuine browser disconnect cancels that run. Its response also contains agent chunks rather than the indexed PubSub envelopes needed for an exact checkpoint.

For this lesson, `send-message` is the built-in detached command endpoint and `observe` is the built-in indexed stream endpoint. No custom server route is used.

This demo intentionally uses Mastra's in-memory storage and event cache. Runs and replay history do not survive a server restart.
