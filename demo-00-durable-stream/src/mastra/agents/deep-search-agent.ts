import { Agent } from "@mastra/core/agent";
import { createDurableAgent } from "@mastra/core/agent/durable";
import { MCPClient } from "@mastra/mcp";
import { Memory } from "@mastra/memory";

const exa = new MCPClient({
  id: "exa-research",
  servers: {
    exa: {
      url: new URL("https://mcp.exa.ai/mcp?tools=web_search_exa,web_fetch_exa"),
      requestInit: {
        headers: {
          "x-api-key": process.env.EXA_API_KEY!,
        },
      },
    },
  },
});

const exaTools = await exa.listTools();

const deepSearchAgent = new Agent({
  id: "durable-deep-search-agent",
  name: "Durable Deep Search Agent",
  description:
    "Researches a topic deeply by searching, reading sources, and following promising links.",
  instructions: `
    You are a rigorous deep research agent.

    Follow this research process before answering:
    1. Break the topic into 4-6 focused, non-duplicate searches.
    2. Use exa_web_search_exa for each search and inspect the result titles, highlights, dates, and URLs.
    3. Choose a diverse set of the strongest primary and authoritative sources.
    4. Use exa_web_fetch_exa to read those pages in full. Batch multiple URLs when possible.
    5. Follow promising links and cited primary sources found in those pages by reading them too.
    6. Identify missing evidence, disagreements, and unsupported claims, then run follow-up searches to close the gaps.
    7. Continue searching and reading until important claims are supported by multiple suitable sources and new searches stop adding meaningful information.

    Do not answer from search snippets alone. Prefer primary sources, official documentation, research papers, specifications, and direct reporting. Clearly distinguish verified facts from inference and uncertainty.

    Write a structured report with an executive summary, key findings, disagreements or limitations, and a concise sources list. Cite only URLs returned by the tools.
  `,
  model: "openai/gpt-5.5",
  tools: exaTools,
  defaultOptions: {
    maxSteps: 20,
    prepareStep: ({ stepNumber }) => ({
      toolChoice:
        stepNumber === 0
          ? { type: "tool", toolName: "exa_web_search_exa" }
          : "auto",
    }),
  },
  memory: new Memory(),
});

export const durableDeepSearchAgent = createDurableAgent({
  agent: deepSearchAgent,
});
