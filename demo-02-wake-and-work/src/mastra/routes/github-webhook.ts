import { registerApiRoute } from '@mastra/core/server';

type GitHubIssueEvent = {
  action: 'opened';
  repository: {
    full_name: string;
  };
  issue: {
    number: number;
    title: string;
    body: string;
    user: {
      login: string;
    };
  };
};

export const githubWebhookRoute = registerApiRoute('/github-webhook', {
  method: 'POST',
  handler: async c => {
    const event = await c.req.json<GitHubIssueEvent>();
    const agent = c.get('mastra').getAgent('githubIssueAgent');

    const notification = await agent.sendNotificationSignal(
      {
        source: 'github',
        kind: 'issue-opened',
        priority: 'high',
        summary: `New issue #${event.issue.number} in ${event.repository.full_name} from @${event.issue.user.login}\n\n${event.issue.title}\n\n${event.issue.body}`,
        payload: event,
        attributes: {
          repository: event.repository.full_name,
          issue: event.issue.number,
        },
      },
      {
        resourceId: 'github-issue-agent',
        threadId: 'github-issue-inbox',
      },
    );

    const accepted = await notification.accepted;

    if (accepted?.action === 'wake') {
      return c.json({
        delivery: notification.decision.action,
        response: await accepted.output.text,
      });
    }

    return c.json({ delivery: notification.decision.action });
  },
});
