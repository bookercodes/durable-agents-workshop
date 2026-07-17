# Wake an agent with a GitHub signal

This example wakes an idle agent when a new GitHub issue arrives. The agent reads the notification and drafts a response for a maintainer.

## Try it

Add your `OPENAI_API_KEY` to `.env`, then start Mastra Studio:

```shell
pnpm run dev
```

Open [Mastra Studio](http://localhost:4113) and choose **GitHub Issue Responder**. Its description and instructions show what will happen when it receives an issue.

In a second terminal, send the fake GitHub event:

```shell
pnpm run github:issue
```

The script prints the response created by the newly awakened agent. Back in Studio, refresh the page and open the new chat to see the notification and response together.

## How it works

1. `scripts/send-github-issue.mjs` acts like GitHub and posts an `issues.opened` webhook payload.
2. `src/mastra/routes/github-webhook.ts` turns that payload into a high-priority notification with `sendNotificationSignal()`.
3. Mastra stores the notification, wakes the idle thread, and gives it to `GitHub Issue Responder` as context.

The example always targets the `github-issue-inbox` thread. Its resource ID matches the agent ID so Studio includes it in the agent's chat list. In a real integration, the route would verify GitHub's webhook signature and choose a thread based on the repository or issue.
