const issues = [
  {
    number: 482,
    title: 'Studio crashes when I open a workflow',
    body: 'After upgrading, opening any workflow shows a blank page. Agent chats still work. I am running Node.js 22 on macOS.',
    user: {
      login: 'alexdev',
    },
  },
  {
    number: 517,
    title: 'Workflow resume starts from the first step',
    body: 'I suspend a workflow while waiting for approval, but calling resume runs the first step again instead of continuing. The workflow uses LibSQL storage and works until I restart the dev server.',
    user: {
      login: 'nora-builds',
    },
  },
  {
    number: 603,
    title: 'Agent tool arguments are missing in Studio traces',
    body: 'My agent calls a custom weather tool successfully, but the trace in Studio shows an empty input object. The arguments appear correctly inside the tool execute function.',
    user: {
      login: 'typescript-tom',
    },
  },
  {
    number: 641,
    title: 'Memory duplicates the last user message after restart',
    body: 'When I restart mastra dev and continue an existing thread, the most recent user message appears twice in the agent context. I am using Memory with a local LibSQL database.',
    user: {
      login: 'sana-codes',
    },
  },
];

const event = {
  action: 'opened',
  repository: {
    full_name: 'mastra-ai/mastra',
  },
  issue: issues[Math.floor(Math.random() * issues.length)],
};

const mastraUrl = process.env.MASTRA_URL ?? 'http://localhost:4113';

const response = await fetch(`${mastraUrl}/github-webhook`, {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
  },
  body: JSON.stringify(event),
});

if (!response.ok) {
  throw new Error(`GitHub webhook returned ${response.status}: ${await response.text()}`);
}

const result = await response.json();

console.log(`GitHub issue #${event.issue.number} sent.\n`);
console.log(result.response);
