# Durable agent restart demo

This example proves that an agent interrupted during a tool call can continue
after the Mastra server restarts. The server recovers the run from libSQL while a
command-line client reconnects to its stream.

## Run the demo

Set `OPENAI_API_KEY` in `.env.local`, then build the Mastra server once:

```shell
pnpm run build
```

Start the built server in one terminal:

```shell
pnpm run start
```

Start the client in a second terminal:

```shell
pnpm run client
```

The client logs when the agent calls the tool:

```text
Tool called for run 123e4567-e89b-12d3-a456-426614174000: inventoryAuditTool
```

The tool-call event is emitted before the tool starts executing. Wait for the
server terminal to show the process ID, then stop the server with `Ctrl+C`:

```text
[inventory-audit] Run 123e4567-e89b-12d3-a456-426614174000: attempt started in process 12345. Stop the server now, then restart it.
```

The client stays open and waits. Restart the server:

```shell
pnpm run start
```

The server finds the active workflow snapshot in libSQL and restarts the
interrupted tool step. The terminal shows a new process ID:

```text
[inventory-audit] Run 123e4567-e89b-12d3-a456-426614174000: attempt started in process 67890. Stop the server now, then restart it.
[inventory-audit] Run 123e4567-e89b-12d3-a456-426614174000: attempt completed in process 67890.
```

The run ID stays the same because this is one logical agent run. The process ID
changes because the interrupted tool attempt is replayed in the new process.

The client reconnects automatically and receives the final response:

```text
Inventory audit complete: 42 bicycles and 67 helmets. Process ID: 67890.
```

## How it works

- `createDurableAgent()` runs the agentic loop as a workflow.
- `LibSQLStore` persists the workflow snapshot when the process stops.
- `DurableAgentRecoveryWorker` calls `recoverAllDurableAgents()` when the server
  starts.
- The client retains the run ID and retries `agent.observe({ runId })` while the
  server is offline.

The server owns execution recovery. The client only reconnects to observe it.

Recovery resumes at a workflow-step boundary, not in the middle of a JavaScript
function. The inventory tool executes again after recovery, so tools used in
durable runs should be idempotent.

Use the built server for this demo. `mastra dev` also restarts active workflows
during boot, which would compete with the dedicated recovery worker.
