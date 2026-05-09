# Flashpoint Handoff

Shift-ready incident briefs for volatile Reddit threads.

Flashpoint Handoff helps mod teams watch a risky live thread, understand why it is escalating, and hand off the situation with enough context for the next moderator to act quickly. It is built for the moments when a post starts moving faster than the team can comfortably review: sudden comment spikes, repeated reports, Automoderator filters, sensitive keyword hits, or a few users repeatedly driving the discussion off course.

## What It Does

Moderators can mark any post as a flashpoint directly from the post menu. Flashpoint then tracks live thread signals inside a configurable monitoring window and sends structured Modmail briefs when thresholds are crossed or when a mod requests a status snapshot.

Core actions:

- **Flashpoint: Watch post** starts monitoring a thread.
- **Flashpoint: Status check** sends a current status snapshot to Modmail.
- **Flashpoint: Send handoff brief** sends a shift-ready moderator brief.
- **Flashpoint: Stop watching** stops monitoring the thread.

Subreddit-level actions are also available for URL-based workflows, so moderators can manage a thread by pasting a post URL when they are working from Modmail, chat, or another moderation surface.

## Why Mods Need It

Many moderation incidents begin inside one fast-moving thread before they become obvious in the modqueue. By the time reports pile up, the team may already be missing context:

- What changed in the last few minutes?
- Is this a comment-volume spike, a report spike, or both?
- Are the same users repeatedly escalating the thread?
- Did Automoderator start filtering related comments?
- What should the next moderator check first?

Flashpoint Handoff turns those signals into a concise operational brief.

## Modmail Briefs

Each brief is organized for quick scanning:

- Thread link
- Current status
- Trigger reason
- Risk level and incident score
- Monitoring window
- Comment, report, keyword, and Automoderator signal counts
- Most active authors
- Repeated participants
- Moderator handoff note
- Suggested next actions

Example:

```text
Flashpoint Handoff Brief

Thread: Test flashpoint thread
Status: Attention needed: 3 comments, 3 keyword hits
Trigger: Manual moderator handoff
Risk level: Medium (9 point incident score)

Signals
- Comments: 3
- Reports: 0
- Sensitive keyword hits: 3
- Automoderator filters: 0

Participants
- Most active authors: u/example (3)
- Repeated participants: u/example (3)
```

## Configuration

Communities can adjust Flashpoint Handoff for their own moderation style:

- Default comment burst threshold
- Default report threshold
- Default monitoring window
- Default sensitive keyword threshold
- Sensitive keyword list
- Automatic alert cooldown
- Optional auto-lock behavior for severe incidents

Auto-lock is disabled by default and must be explicitly enabled by the community.

## Privacy And Reliability

Flashpoint Handoff is intentionally lightweight:

- No external services
- No external API keys
- No hosted backend
- No AI dependency
- Community-scoped Redis state
- Native Devvit triggers, settings, menu actions, Reddit API, and Modmail

The app only tracks the operational signals needed to brief moderators on watched threads.

## Good Fits

Flashpoint Handoff is useful for communities that regularly handle high-velocity or high-stakes discussions, including:

- News communities
- Local subreddits
- Political discussions
- Sports game threads
- Creator communities
- Gaming communities
- Support communities
- Event or AMA threads

## Demo Flow

1. Open a test post.
2. Select **Flashpoint: Watch post** from the post menu.
3. Set low demo thresholds.
4. Add comments or trigger keywords inside the monitoring window.
5. Use **Flashpoint: Status check** to generate a status snapshot.
6. Use **Flashpoint: Send handoff brief** to generate the shift handoff.
7. Open Modmail and review the structured brief.

## Technical Overview

Flashpoint Handoff is built with:

- Reddit Developer Platform
- Devvit
- TypeScript
- Devvit menu actions
- Devvit triggers
- Devvit Redis
- Reddit API
- Modmail notifications
- Subreddit app settings

## Source

GitHub: https://github.com/azzammasood/mod-flashpoint

