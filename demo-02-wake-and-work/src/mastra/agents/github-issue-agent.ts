import { Agent } from '@mastra/core/agent';
import { Memory } from '@mastra/memory';

export const githubIssueAgent = new Agent({
  id: 'github-issue-agent',
  name: 'GitHub Issue Responder',
  description: 'Wakes when a GitHub issue arrives and drafts a maintainer response.',
  instructions: `You help maintainers respond to new GitHub issues.

When a GitHub issue notification arrives:
- Briefly summarize the reported problem.
- Draft a concise, friendly reply that a maintainer could post.
- Ask for the single most useful missing detail, if any.
- Do not claim the issue is fixed or promise a timeline.`,
  model: 'openai/gpt-5-mini',
  memory: new Memory(),
});
