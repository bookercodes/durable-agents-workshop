import { MastraClient } from "@mastra/client-js";
import type {
  AgentChunkEventData,
  AgentStreamEvent,
} from "@mastra/core/agent/durable";
import type { Event } from "@mastra/core/events";
import type { MastraDBMessage } from "@mastra/core/memory";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const baseUrl = import.meta.env.VITE_MASTRA_URL ?? "http://localhost:4114";
const agentId = "durable-deep-search-agent";
const storageKey = "mastra-durable-deep-search-exa";
const resourceId = "durable-stream-demo";
const client = new MastraClient({ baseUrl });
const agent = client.getAgent(agentId);
const defaultPrompt =
  "Research how AI coding agents are changing software development in 2026. Compare the leading products and technical approaches, evaluate the evidence for productivity and quality gains, identify limitations and risks, and explain what is likely to change over the next two years. Prioritize recent primary sources, reconcile conflicting claims, and cite every major conclusion.";

type Run = {
  runId: string;
  nextOffset: number;
  output: string;
  complete: boolean;
  prompt?: string;
  activity?: string[];
  threadId?: string;
  stopped?: boolean;
};

type StreamEvent = Event & AgentStreamEvent<AgentChunkEventData>;

type ExaToolArgs = {
  query?: unknown;
  urls?: unknown;
};

type Connection =
  | "Idle"
  | "Connecting"
  | "Connected"
  | "Stopping"
  | "Disconnected"
  | "Complete"
  | "Stopped"
  | "Connection error";

function loadRun() {
  return JSON.parse(localStorage.getItem(storageKey) ?? "null") as Run | null;
}

function saveRun(run: Run) {
  localStorage.setItem(
    storageKey,
    JSON.stringify(
      run.complete
        ? { ...run, prompt: undefined, output: "", activity: [] }
        : run,
    ),
  );
}

function getMessageText(message: MastraDBMessage) {
  return message.content.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");
}

function getMessageRole(message: MastraDBMessage) {
  if (message.role === "signal" && message.type === "user") return "user";
  if (message.role === "user" || message.role === "assistant") {
    return message.role;
  }
  return null;
}

function updateResearchActivity(activity: string[], chunk: AgentChunkEventData) {
  if (chunk.type !== "tool-call") return activity;

  const args = chunk.payload.args as ExaToolArgs | undefined;
  if (
    chunk.payload.toolName === "exa_web_search_exa" &&
    typeof args?.query === "string"
  ) {
    return [...activity, `Searching ${args.query}`];
  }

  if (
    chunk.payload.toolName === "exa_web_fetch_exa" &&
    Array.isArray(args?.urls)
  ) {
    const urls = args.urls.filter((url): url is string => typeof url === "string");
    return [...activity, ...urls.map((url) => `Reading ${url}`)];
  }

  return activity;
}

function App() {
  const [prompt, setPrompt] = useState("");
  const [run, setRun] = useState<Run | null>(loadRun);
  const [status, setStatus] = useState<Connection>(
    run?.stopped
      ? "Stopped"
      : run?.complete
        ? "Complete"
        : run
          ? "Connecting"
          : "Idle",
  );
  const [isObserving, setIsObserving] = useState(false);
  const [history, setHistory] = useState<MastraDBMessage[]>([]);
  const connection = useRef<AbortController>(null);
  const messages = useRef<HTMLDivElement>(null);

  async function loadHistory(threadId: string) {
    const result = await client
      .getMemoryThread({ threadId, agentId })
      .listMessages({
        resourceId,
        page: 0,
        perPage: 200,
        orderBy: { field: "createdAt", direction: "ASC" },
      });

    setHistory(
      result.messages
        .filter(
          (message) =>
            getMessageRole(message) !== null &&
            getMessageText(message).trim().length > 0,
        )
        .sort(
          (first, second) =>
            new Date(first.createdAt).getTime() -
            new Date(second.createdAt).getTime(),
        ),
    );
  }

  async function observeRun(runToObserve: Run) {
    const controller = new AbortController();
    connection.current = controller;
    setIsObserving(true);
    setStatus("Connecting");

    try {
      const observingAgent = new MastraClient({
        baseUrl,
        abortSignal: controller.signal,
      }).getAgent(agentId);
      const response = await observingAgent.observe({
        runId: runToObserve.runId,
        offset: runToObserve.nextOffset,
      });
      let currentRun = runToObserve;

      setStatus("Connected");
      await response.processDataStream({
        onChunk: (chunk) => {
          const event = chunk as unknown as StreamEvent;
          const text =
            event.data.type === "text-delta" ? event.data.payload.text : "";

          currentRun = {
            ...currentRun,
            output: currentRun.output + text,
            activity: updateResearchActivity(
              currentRun.activity ?? [],
              event.data,
            ),
            // The offset points to the next event the page has not processed.
            nextOffset:
              event.index === undefined
                ? currentRun.nextOffset
                : event.index + 1,
            complete:
              event.type === "finish" ||
              event.type === "error" ||
              event.type === "abort",
            stopped: currentRun.stopped || event.type === "abort",
          };
          setRun(currentRun);
          saveRun(currentRun);

          if (currentRun.complete && currentRun.threadId) {
            return loadHistory(currentRun.threadId);
          }
        },
      });

      if (currentRun.complete) {
        setStatus(currentRun.stopped ? "Stopped" : "Complete");
      }
    } catch (error) {
      if (controller.signal.aborted) {
        setStatus("Disconnected");
      } else {
        setStatus("Connection error");
        console.error(error);
      }
    } finally {
      if (connection.current === controller) connection.current = null;
      setIsObserving(false);
    }
  }

  async function startRun() {
    const threadId = run?.threadId ?? crypto.randomUUID();
    const started = await agent.sendMessage({
      message: prompt,
      resourceId,
      threadId,
    });
    const newRun: Run = {
      runId: started.runId,
      nextOffset: 0,
      output: "",
      complete: false,
      prompt,
      activity: [],
      threadId,
      stopped: false,
    };

    setRun(newRun);
    setPrompt("");
    saveRun(newRun);
    await observeRun(newRun);
  }

  async function stopRun() {
    if (!run) return;

    setStatus("Stopping");
    await fetch(`${baseUrl}/durable-runs/${run.runId}/stop`, {
      method: "POST",
    });
  }

  useEffect(() => {
    if (run?.threadId) void loadHistory(run.threadId);
    if (run && !run.complete) void observeRun(run);
    if (run?.complete) saveRun(run);
    return () => connection.current?.abort();
  }, []);

  useEffect(() => {
    if (messages.current) {
      messages.current.scrollTop = messages.current.scrollHeight;
    }
  }, [history, run?.output]);

  const currentPromptIsSaved =
    run?.prompt &&
    history.some(
      (message) =>
        getMessageRole(message) === "user" &&
        getMessageText(message) === run.prompt,
    );
  const currentOutputIsSaved =
    run?.output &&
    history.some(
      (message) =>
        getMessageRole(message) === "assistant" &&
        getMessageText(message) === run.output,
    );

  return (
    <div className="app-shell">
      <header className="status-bar">
        <dl className="status-details">
          <div>
            <dt>Connection</dt>
            <dd data-state={status.toLowerCase().replace(" ", "-")}>
              <span className="status-dot" />
              {status}
            </dd>
          </div>
          <div>
            <dt>Run ID</dt>
            <dd title={run?.runId}>{run?.runId ?? "Not started"}</dd>
          </div>
          <div>
            <dt>Next offset</dt>
            <dd>{run?.nextOffset ?? 0}</dd>
          </div>
        </dl>

        <div className="connection-actions">
          <button
            disabled={!run || run.complete || status === "Stopping"}
            onClick={() => void stopRun()}
          >
            Stop
          </button>
          <button
            disabled={!run || isObserving || run.complete}
            onClick={() => run && void observeRun(run)}
          >
            Reconnect
          </button>
        </div>
      </header>

      <main className="chat">
        <div ref={messages} className="messages" aria-live="polite">
          {history.length > 0 || run ? (
            <div className="conversation">
              {history.map((message) => (
                <div
                  className={`message ${getMessageRole(message)}-message`}
                  key={message.id}
                >
                  <span>
                    {getMessageRole(message) === "user" ? "You" : "Assistant"}
                  </span>
                  <p>{getMessageText(message)}</p>
                </div>
              ))}

              {run && (!run.complete || run.stopped) && (
                <>
                  {!currentPromptIsSaved && (
                    <div className="message user-message">
                      <span>You</span>
                      <p>{run.prompt ?? defaultPrompt}</p>
                    </div>
                  )}
                  {(!run.stopped || (run.output && !currentOutputIsSaved)) && (
                    <div className="message assistant-message">
                      <span>Assistant</span>
                      {run.activity?.map((activity, index) => (
                        <div
                          className="search-activity"
                          key={`${index}-${activity}`}
                        >
                          <span />
                          {activity}
                        </div>
                      ))}
                      <p>{run.output || "Researching the web..."}</p>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <p className="empty-state">
              Enter a topic to start a deep research run.
            </p>
          )}
        </div>

        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault();
            if (prompt.trim()) void startRun();
          }}
        >
          <textarea
            aria-label="Message"
            rows={2}
            value={prompt}
            placeholder="Enter a topic to research"
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button type="submit" disabled={isObserving || !prompt.trim()}>
            Send
          </button>
        </form>
      </main>
    </div>
  );
}

createRoot(document.querySelector("#root")!).render(<App />);
