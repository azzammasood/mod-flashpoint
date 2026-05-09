# Flashpoint Handoff

Shift-ready incident briefs for volatile Reddit threads.

Flashpoint Handoff is a Reddit Devvit mod tool that helps moderators watch a risky live thread before it overwhelms the team. A moderator can mark a post as a flashpoint, set local thresholds, and let the app track comment velocity, reports, Automoderator filters, sensitive keyword hits, and repeated participant activity. When the thread crosses a threshold, Flashpoint sends a structured Modmail brief with the signal counts, risk level, repeated participants, moderator notes, and suggested next actions.

![Flashpoint Handoff icon](assets/$devvit_icon.png)

## Hackathon Category

**Best New Mod Tool**

This project is built for the Reddit Mod Tools and Migrated Apps Hackathon. It is not a port of an existing bot. It is a new Devvit-native workflow focused on live thread escalation and moderator shift handoff.

## The Problem

Many moderation incidents do not begin as an obvious queue problem. They begin inside one fast-moving thread:

- A news post starts attracting heated comments.
- A local/community thread gets brigaded.
- Reports arrive faster than mods can review them.
- Automoderator starts filtering repeated risky comments.
- One or two users keep escalating the discussion.
- The next moderator shift has no quick context for what happened.

Flashpoint Handoff gives moderators a practical way to say: **watch this thread, summarize the signals, and hand the situation to the team before it gets messy.**

## What It Does

- Adds post menu actions:
  - **Flashpoint: Watch post**
  - **Flashpoint: Status check**
  - **Flashpoint: Send handoff brief**
  - **Flashpoint: Stop watching**
- Adds subreddit-level fallback actions:
  - **Flashpoint: Start watch**
  - **Flashpoint: Status by URL**
  - **Flashpoint: Send brief**
  - **Flashpoint: Stop watch**
  - **Flashpoint: Test app**
- Tracks live thread signals with Devvit triggers and Redis.
- Sends structured Modmail briefs for automatic alerts or manual handoffs.
- Supports per-watch thresholds for comments, reports, keyword hits, and Automoderator filters.
- Supports subreddit settings for defaults, sensitive keywords, alert cooldown, and optional auto-locking.
- Uses no external services, no API keys, and no hosted backend.

## Why It Stands Out

This is not a general modqueue triage dashboard. Existing tools can help prioritize reported items. Flashpoint Handoff is narrower and more operational: it watches a **specific live discussion** that moderators already suspect may become a flashpoint.

That makes it useful for:

- News communities
- Local subreddits
- Political discussions
- Sports game threads
- Creator communities
- Support communities
- Gaming communities
- Any subreddit with live high-velocity posts

## Modmail Brief Format

Briefs include:

- Thread link
- Current status
- Trigger reason
- Risk level and incident score
- Monitoring window
- Signal counts
- Most active authors
- Repeated participants
- Moderator handoff note
- Suggested actions based on the signals

Example sections:

```text
Flashpoint Handoff Brief

Thread: Test flashpoint thread
Status: Attention needed: 3 comments, 3 keyword hits
Trigger: Manual moderator handoff
Risk level: Medium (9 point incident score)

Monitoring Window
- Window: 10 minutes
- Watched since: 2026-05-09T12:40:00.000Z
- Started by: azzamnow

Signals
- Comments: 3
- Reports: 0
- Sensitive keyword hits: 3
- Automoderator filters: 0

Participants
- Most active authors: u/azzamnow (3)
- Repeated participants: u/azzamnow (3)
```

## Tech Stack

- Reddit Developer Platform
- Devvit
- TypeScript
- Devvit menu actions
- Devvit triggers
- Devvit Redis
- Reddit API
- Modmail notifications
- Subreddit app settings

## Project Structure

```text
.
├── assets/
│   ├── $devvit_icon.png
│   └── flashpoint-icon.svg
├── src/
│   └── main.ts
├── devvit.json
├── package.json
├── package-lock.json
├── tsconfig.json
└── README.md
```

## Local Setup

Install dependencies:

```sh
npm install
```

Log into Devvit:

```sh
npx devvit login
```

Build/typecheck:

```sh
npm run build
```

Start playtest:

```sh
npm run dev
```

The current playtest subreddit is configured as:

```text
r/modflashpointtest
```

## Demo Flow

1. Open a test post in the playtest subreddit.
2. Open the post overflow menu.
3. Choose **Flashpoint: Watch post**.
4. Set low demo thresholds:
   - Comments: `2`
   - Reports: `1`
   - Keyword hits: `1`
   - Automoderator filters: `1`
   - Window: `10`
   - Auto-lock: `false`
5. Add a few comments, including a sensitive keyword such as `raid`.
6. Use **Flashpoint: Status check** to send a status snapshot.
7. Use **Flashpoint: Send handoff brief** to demonstrate the shift handoff.
8. Open Modmail and show the structured Flashpoint brief.

## Notes About Icons

The app has a custom Flashpoint icon configured as a Devvit marketing asset. Reddit’s current standard-post action menu still renders Devvit actions with the generic Devvit action icon in the row. The custom icon is used for app identity/App Directory presentation rather than per-menu-row icons in this SDK version.

## Current Limitations

- The post menu actions must be visible to all users in the Reddit client because moderator-scoped post actions were hidden in testing. The action handlers verify moderator status before doing moderator-only work.
- Modmail briefs summarize tracked signals after the app starts watching a post; they do not retroactively analyze all old comments.
- Auto-lock is disabled by default and must be explicitly enabled in subreddit settings.

## Submission Pitch

Flashpoint Handoff helps Reddit moderators mark risky live threads as flashpoints, monitor escalation signals like comment velocity, reports, Automoderator filters, keyword hits, and repeated participants, then send concise Modmail handoff briefs before the thread overwhelms the team.

