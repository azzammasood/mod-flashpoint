import { Devvit, type Context, type Form, type SettingsFormField, type TriggerContext } from '@devvit/public-api';

Devvit.configure({
  redditAPI: true,
  redis: true,
});

type WatchConfig = {
  postId: string;
  subredditId: string;
  startedAt: number;
  startedBy: string;
  commentsThreshold: number;
  reportsThreshold: number;
  keywordThreshold: number;
  automodThreshold: number;
  windowMinutes: number;
  autoLock: boolean;
  lockThreshold: number;
  note: string;
  lastAlertAt?: number;
  lockedAt?: number;
};

type IncidentStats = {
  comments: number;
  reports: number;
  keywordHits: number;
  automodFilters: number;
  repeatedAuthors: ParticipantStat[];
  topAuthors: ParticipantStat[];
  score: number;
  reasons: string[];
};

type ParticipantStat = {
  username: string;
  count: number;
};

const WATCH_PREFIX = 'watch:';
const EVENT_PREFIX = 'events:';
const AUTHOR_PREFIX = 'authors:';

const settings: SettingsFormField[] = [
  {
    type: 'number',
    name: 'default-comments-threshold',
    label: 'Default comment burst threshold',
    defaultValue: 35,
  },
  {
    type: 'number',
    name: 'default-reports-threshold',
    label: 'Default report threshold',
    defaultValue: 3,
  },
  {
    type: 'number',
    name: 'default-window-minutes',
    label: 'Default monitoring window in minutes',
    defaultValue: 10,
  },
  {
    type: 'number',
    name: 'default-keyword-threshold',
    label: 'Default keyword hit threshold',
    defaultValue: 2,
  },
  {
    type: 'number',
    name: 'alert-cooldown-minutes',
    label: 'Minutes to wait before sending another automatic brief for the same post',
    defaultValue: 10,
  },
  {
    type: 'paragraph',
    name: 'sensitive-keywords',
    label: 'Sensitive keywords to count, one per line',
    defaultValue: 'brigade\nraid\ndoxx\nthreat\nslur',
  },
  {
    type: 'boolean',
    name: 'allow-auto-lock',
    label: 'Allow watched posts to auto-lock when severe',
    defaultValue: false,
  },
];

Devvit.addSettings(settings);

const watchForm = Devvit.createForm(
  {
      title: 'Watch post with Flashpoint Handoff',
    acceptLabel: 'Start watching',
    cancelLabel: 'Cancel',
    fields: [
      {
        name: 'commentsThreshold',
        label: 'Alert after this many comments in the window',
        type: 'number',
        defaultValue: 35,
      },
      {
        name: 'reportsThreshold',
        label: 'Alert after this many reports in the window',
        type: 'number',
        defaultValue: 3,
      },
      {
        name: 'keywordThreshold',
        label: 'Alert after this many sensitive keyword hits',
        type: 'number',
        defaultValue: 2,
      },
      {
        name: 'automodThreshold',
        label: 'Alert after this many Automoderator filters',
        type: 'number',
        defaultValue: 1,
      },
      {
        name: 'windowMinutes',
        label: 'Monitoring window in minutes',
        type: 'number',
        defaultValue: 10,
      },
      {
        name: 'autoLock',
        label: 'Auto-lock the post when the incident score is severe',
        type: 'boolean',
        defaultValue: false,
      },
      {
        name: 'lockThreshold',
        label: 'Auto-lock incident score threshold',
        type: 'number',
        defaultValue: 12,
      },
      {
        name: 'note',
        label: 'Moderator handoff note',
        type: 'paragraph',
        defaultValue: '',
      },
    ],
  } satisfies Form,
  async ({ values }, context) => {
    const defaults = await loadDefaults(context);
    const postId = context.postId;
    if (!postId || !context.subredditId) {
      context.ui.showToast('Open this from a post moderation menu.');
      return;
    }

    const currentUser = await context.reddit.getCurrentUser();
    const autoLockAllowed = Boolean(await context.settings.get('allow-auto-lock'));
    const config: WatchConfig = {
      postId,
      subredditId: context.subredditId,
      startedAt: Date.now(),
      startedBy: currentUser?.username ?? 'unknown-mod',
      commentsThreshold: sanitizeNumber(values.commentsThreshold, 1, 10000, defaults.commentsThreshold),
      reportsThreshold: sanitizeNumber(values.reportsThreshold, 1, 10000, defaults.reportsThreshold),
      keywordThreshold: sanitizeNumber(values.keywordThreshold, 1, 10000, defaults.keywordThreshold),
      automodThreshold: sanitizeNumber(values.automodThreshold, 1, 10000, 1),
      windowMinutes: sanitizeNumber(values.windowMinutes, 1, 1440, defaults.windowMinutes),
      autoLock: autoLockAllowed && Boolean(values.autoLock),
      lockThreshold: sanitizeNumber(values.lockThreshold, 1, 10000, 12),
      note: String(values.note ?? '').slice(0, 600),
    };

    await saveWatch(context, config);
    await recordEvent(context, postId, 'watch', currentUser?.username ?? 'unknown-mod');
      context.ui.showToast('Flashpoint Handoff is watching this post.');
  }
);

const watchByUrlForm = Devvit.createForm(
  {
    title: 'Watch flashpoint post by URL',
    acceptLabel: 'Start watching',
    cancelLabel: 'Cancel',
    fields: [
      {
        name: 'postRef',
        label: 'Post URL or post ID',
        type: 'string',
        defaultValue: '',
      },
      {
        name: 'commentsThreshold',
        label: 'Alert after this many comments in the window',
        type: 'number',
        defaultValue: 35,
      },
      {
        name: 'reportsThreshold',
        label: 'Alert after this many reports in the window',
        type: 'number',
        defaultValue: 3,
      },
      {
        name: 'keywordThreshold',
        label: 'Alert after this many sensitive keyword hits',
        type: 'number',
        defaultValue: 2,
      },
      {
        name: 'automodThreshold',
        label: 'Alert after this many Automoderator filters',
        type: 'number',
        defaultValue: 1,
      },
      {
        name: 'windowMinutes',
        label: 'Monitoring window in minutes',
        type: 'number',
        defaultValue: 10,
      },
      {
        name: 'autoLock',
        label: 'Auto-lock the post when the incident score is severe',
        type: 'boolean',
        defaultValue: false,
      },
      {
        name: 'lockThreshold',
        label: 'Auto-lock incident score threshold',
        type: 'number',
        defaultValue: 12,
      },
      {
        name: 'note',
        label: 'Moderator handoff note',
        type: 'paragraph',
        defaultValue: '',
      },
    ],
  } satisfies Form,
  async ({ values }, context) => {
    const postId = parsePostId(values.postRef);
    if (!postId || !context.subredditId) {
      context.ui.showToast('Paste a valid Reddit post URL or post ID.');
      return;
    }

    const defaults = await loadDefaults(context);
    const currentUser = await context.reddit.getCurrentUser();
    const autoLockAllowed = Boolean(await context.settings.get('allow-auto-lock'));
    const config: WatchConfig = {
      postId,
      subredditId: context.subredditId,
      startedAt: Date.now(),
      startedBy: currentUser?.username ?? 'unknown-mod',
      commentsThreshold: sanitizeNumber(values.commentsThreshold, 1, 10000, defaults.commentsThreshold),
      reportsThreshold: sanitizeNumber(values.reportsThreshold, 1, 10000, defaults.reportsThreshold),
      keywordThreshold: sanitizeNumber(values.keywordThreshold, 1, 10000, defaults.keywordThreshold),
      automodThreshold: sanitizeNumber(values.automodThreshold, 1, 10000, 1),
      windowMinutes: sanitizeNumber(values.windowMinutes, 1, 1440, defaults.windowMinutes),
      autoLock: autoLockAllowed && Boolean(values.autoLock),
      lockThreshold: sanitizeNumber(values.lockThreshold, 1, 10000, 12),
      note: String(values.note ?? '').slice(0, 600),
    };

    await context.reddit.getPostById(postId);
    await saveWatch(context, config);
    await recordEvent(context, postId, 'watch', currentUser?.username ?? 'unknown-mod');
    context.ui.showToast('Flashpoint Handoff is watching that post.');
  }
);

const postRefForm = Devvit.createForm(
  {
    title: 'Send handoff brief',
    acceptLabel: 'Send brief',
    cancelLabel: 'Cancel',
    fields: [
      {
        name: 'postRef',
        label: 'Post URL or post ID',
        type: 'string',
        defaultValue: '',
      },
    ],
  } satisfies Form,
  async ({ values }, context) => {
    const postId = parsePostId(values.postRef);
    if (!postId) {
      context.ui.showToast('Paste a valid Reddit post URL or post ID.');
      return;
    }

    const config = await getWatch(context, postId);
    const stats = await buildStats(context, postId, config?.windowMinutes ?? 60, config);
    await sendBrief(context, postId, config, stats, 'Manual moderator handoff');
    context.ui.showToast('Flashpoint handoff brief sent to Modmail.');
  }
);

const statusByUrlForm = Devvit.createForm(
  {
    title: 'Send flashpoint status',
    acceptLabel: 'Send status',
    cancelLabel: 'Cancel',
    fields: [
      {
        name: 'postRef',
        label: 'Post URL or post ID',
        type: 'string',
        defaultValue: '',
      },
    ],
  } satisfies Form,
  async ({ values }, context) => {
    const postId = parsePostId(values.postRef);
    if (!postId) {
      context.ui.showToast('Paste a valid Reddit post URL or post ID.');
      return;
    }

    const config = await getWatch(context, postId);
    const stats = await buildStats(context, postId, config?.windowMinutes ?? 60, config);
    await sendBrief(context, postId, config, stats, 'Moderator status check');
    context.ui.showToast('Flashpoint status snapshot sent to Modmail.');
  }
);

const stopByUrlForm = Devvit.createForm(
  {
    title: 'Stop watching flashpoint post',
    acceptLabel: 'Stop watching',
    cancelLabel: 'Cancel',
    fields: [
      {
        name: 'postRef',
        label: 'Post URL or post ID',
        type: 'string',
        defaultValue: '',
      },
    ],
  } satisfies Form,
  async ({ values }, context) => {
    const postId = parsePostId(values.postRef);
    if (!postId) {
      context.ui.showToast('Paste a valid Reddit post URL or post ID.');
      return;
    }

    await context.redis.del(watchKey(postId));
    context.ui.showToast('Flashpoint Handoff stopped watching that post.');
  }
);

Devvit.addMenuItem({
  label: 'Flashpoint: Watch post',
  description: 'Track comment velocity, reports, Automoderator filters, and keyword spikes for this thread.',
  location: ['post'],
  onPress: async (_event, context) => {
    if (!(await ensureModerator(context))) {
      context.ui.showToast('Flashpoint actions are only available to moderators.');
      return;
    }

    context.ui.showForm(watchForm);
  },
});

Devvit.addMenuItem({
  label: 'Flashpoint: Stop watching',
  description: 'Stop monitoring this thread.',
  location: ['post'],
  onPress: async (event, context) => {
    if (!(await ensureModerator(context))) {
      context.ui.showToast('Flashpoint actions are only available to moderators.');
      return;
    }

    const postId = event.targetId ?? context.postId;
    if (!postId) {
      context.ui.showToast('No post found.');
      return;
    }

    await context.redis.del(watchKey(postId));
    context.ui.showToast('Flashpoint Handoff stopped watching this post.');
  },
});

Devvit.addMenuItem({
  label: 'Flashpoint: Send handoff brief',
  description: 'Send the current thread status to Modmail for handoff.',
  location: ['post'],
  onPress: async (event, context) => {
    if (!(await ensureModerator(context))) {
      context.ui.showToast('Flashpoint actions are only available to moderators.');
      return;
    }

    const postId = event.targetId ?? context.postId;
    if (!postId) {
      context.ui.showToast('No post found.');
      return;
    }

    const config = await getWatch(context, postId);
    const stats = await buildStats(context, postId, config?.windowMinutes ?? 60, config);
    await sendBrief(context, postId, config, stats, 'Manual moderator handoff');
    context.ui.showToast('Incident brief sent to Modmail.');
  },
});

Devvit.addMenuItem({
  label: 'Flashpoint: Status check',
  description: 'Send a current flashpoint status snapshot to Modmail.',
  location: ['post'],
  onPress: async (event, context) => {
    if (!(await ensureModerator(context))) {
      context.ui.showToast('Flashpoint actions are only available to moderators.');
      return;
    }

    const postId = event.targetId ?? context.postId;
    if (!postId) {
      context.ui.showToast('No post found.');
      return;
    }

    const config = await getWatch(context, postId);
    const stats = await buildStats(context, postId, config?.windowMinutes ?? 60, config);
    await sendBrief(context, postId, config, stats, 'Moderator status check');
    context.ui.showToast('Flashpoint status snapshot sent to Modmail.');
  },
});

Devvit.addMenuItem({
  label: 'Flashpoint: Start watch',
  description: 'Paste a post URL or ID to start monitoring a flashpoint thread.',
  location: ['subreddit'],
  forUserType: ['moderator'],
  onPress: (_event, context) => {
    context.ui.showForm(watchByUrlForm);
  },
});

Devvit.addMenuItem({
  label: 'Flashpoint: Send brief',
  description: 'Paste a post URL or ID to send a current Modmail handoff brief.',
  location: ['subreddit'],
  forUserType: ['moderator'],
  onPress: (_event, context) => {
    context.ui.showForm(postRefForm);
  },
});

Devvit.addMenuItem({
  label: 'Flashpoint: Status by URL',
  description: 'Paste a post URL or ID to send a current status snapshot.',
  location: ['subreddit'],
  forUserType: ['moderator'],
  onPress: (_event, context) => {
    context.ui.showForm(statusByUrlForm);
  },
});

Devvit.addMenuItem({
  label: 'Flashpoint: Stop watch',
  description: 'Paste a post URL or ID to stop monitoring a flashpoint thread.',
  location: ['subreddit'],
  forUserType: ['moderator'],
  onPress: (_event, context) => {
    context.ui.showForm(stopByUrlForm);
  },
});

Devvit.addMenuItem({
  label: 'Flashpoint: Test app',
  description: 'Confirm Flashpoint Handoff is installed and menu actions are rendering.',
  location: ['subreddit'],
  forUserType: ['moderator'],
  onPress: (_event, context) => {
    context.ui.showToast('Flashpoint Handoff is installed and responding.');
  },
});

Devvit.addTrigger({
  events: ['CommentCreate', 'CommentReport', 'PostReport', 'AutomoderatorFilterComment', 'AutomoderatorFilterPost'],
  async onEvent(event, context) {
    const postId = getPostId(event, context);
    if (!postId) {
      return;
    }

    const author = getAuthorName(event);
    if (event.type === 'CommentCreate') {
      await recordEvent(context, postId, 'comment', author);
      if (await containsSensitiveKeyword(context, getBody(event))) {
        await recordEvent(context, postId, 'keyword', author);
      }
    } else if (event.type === 'CommentReport' || event.type === 'PostReport') {
      await recordEvent(context, postId, 'report', author);
    } else {
      await recordEvent(context, postId, 'automod', author);
    }

    const config = await getWatch(context, postId);
    if (!config) {
      return;
    }

    const stats = await buildStats(context, postId, config.windowMinutes, config);
    await maybeAlert(context, postId, config, stats);
  },
});

async function maybeAlert(context: TriggerContext, postId: string, config: WatchConfig, stats: IncidentStats): Promise<void> {
  if (stats.reasons.length === 0) {
    return;
  }

  const now = Date.now();
  const alertCooldownMinutes = sanitizeNumber(await context.settings.get('alert-cooldown-minutes'), 1, 1440, 10);
  if (config.lastAlertAt && now - config.lastAlertAt < alertCooldownMinutes * 60 * 1000) {
    return;
  }

  if (config.autoLock && stats.score >= config.lockThreshold && !config.lockedAt) {
    try {
      const post = await context.reddit.getPostById(postId);
      await post.lock();
      config.lockedAt = now;
      stats.reasons.push(`auto-locked at score ${stats.score}`);
    } catch (error) {
      console.error('Failed to auto-lock watched post', error);
    }
  }

  await sendBrief(context, postId, config, stats, `Threshold crossed: ${stats.reasons.join(', ')}`);
  config.lastAlertAt = now;
  await saveWatch(context, config);
}

async function sendBrief(
  context: Context | TriggerContext,
  postId: string,
  config: WatchConfig | null,
  stats: IncidentStats,
  trigger: string
): Promise<void> {
  const post = await context.reddit.getPostById(postId);
  const postJson = post.toJSON();
  const subredditId = config?.subredditId ?? context.subredditId;
  if (!subredditId) {
    throw new Error('subredditId is required to send a Modmail brief.');
  }

  const watchedSince = config?.startedAt ? new Date(config.startedAt).toISOString() : 'Not currently watched';
  const status = stats.reasons.length > 0 ? `Attention needed: ${stats.reasons.join(', ')}` : 'No thresholds crossed yet';
  const riskLevel = stats.score >= 12 ? 'High' : stats.score >= 6 ? 'Medium' : 'Low';
  const topAuthors = stats.topAuthors.length > 0 ? formatParticipants(stats.topAuthors) : 'None yet';
  const repeatedAuthors = stats.repeatedAuthors.length > 0 ? formatParticipants(stats.repeatedAuthors) : 'None yet';
  const note = config?.note?.trim() ? config.note.trim() : 'No handoff note provided.';

  const bodyMarkdown = [
    `## Flashpoint Handoff Brief`,
    '',
    `**Thread:** [${postJson.title}](${postJson.permalink})`,
    `**Status:** ${status}`,
    `**Trigger:** ${trigger}`,
    `**Risk level:** ${riskLevel} (${stats.score} point incident score)`,
    '',
    `### Monitoring Window`,
    '',
    `- Window: ${config?.windowMinutes ?? 60} minutes`,
    `- Watched since: ${watchedSince}`,
    `- Started by: ${config?.startedBy ?? 'Manual brief only'}`,
    '',
    `### Signals`,
    '',
    `- Comments: ${stats.comments}`,
    `- Reports: ${stats.reports}`,
    `- Sensitive keyword hits: ${stats.keywordHits}`,
    `- Automoderator filters: ${stats.automodFilters}`,
    '',
    `### Participants`,
    '',
    `- Most active authors: ${topAuthors}`,
    `- Repeated participants: ${repeatedAuthors}`,
    '',
    `### Moderator Note`,
    '',
    note,
    '',
    '### Suggested Actions',
    '',
    ...suggestActions(stats, riskLevel),
  ].join('\n');

  await context.reddit.modMail.createModNotification({
    subredditId,
    subject: `[Flashpoint] ${truncate(postJson.title ?? postId, 78)}`,
    bodyMarkdown,
  });
}

async function buildStats(
  context: Context | TriggerContext,
  postId: string,
  windowMinutes: number,
  config?: WatchConfig | null
): Promise<IncidentStats> {
  const now = Date.now();
  const since = now - windowMinutes * 60 * 1000;
  const [comments, reports, keywordHits, automodFilters] = await Promise.all([
    countEvents(context, postId, 'comment', since, now),
    countEvents(context, postId, 'report', since, now),
    countEvents(context, postId, 'keyword', since, now),
    countEvents(context, postId, 'automod', since, now),
  ]);

  const authorScores = await context.redis.zRange(authorKey(postId), 0, 9, { reverse: true, by: 'rank' });
  const topAuthors = authorScores
    .map(({ member, score }) => ({ username: member, count: Math.round(score) }))
    .filter((author) => author.count > 0)
    .slice(0, 5);
  const repeatedAuthors = topAuthors.filter((author) => author.count >= 3);
  const score = comments + reports * 3 + keywordHits * 2 + automodFilters * 4;
  const reasons: string[] = [];

  if (config) {
    if (comments >= config.commentsThreshold) reasons.push(`${comments} comments`);
    if (reports >= config.reportsThreshold) reasons.push(`${reports} reports`);
    if (keywordHits >= config.keywordThreshold) reasons.push(`${keywordHits} keyword hits`);
    if (automodFilters >= config.automodThreshold) reasons.push(`${automodFilters} Automoderator filters`);
  }

  return { comments, reports, keywordHits, automodFilters, repeatedAuthors, topAuthors, score, reasons };
}

async function recordEvent(
  context: Context | TriggerContext,
  postId: string,
  kind: 'comment' | 'report' | 'keyword' | 'automod' | 'watch',
  author?: string
): Promise<void> {
  const now = Date.now();
  await context.redis.zAdd(eventKey(postId, kind), { member: `${now}:${Math.random().toString(36).slice(2)}`, score: now });
  await context.redis.zRemRangeByScore(eventKey(postId, kind), 0, now - 48 * 60 * 60 * 1000);
  if (author && author !== '[deleted]' && author !== 'AutoModerator') {
    await context.redis.zIncrBy(authorKey(postId), author, 1);
  }
}

async function countEvents(
  context: Context | TriggerContext,
  postId: string,
  kind: 'comment' | 'report' | 'keyword' | 'automod' | 'watch',
  since: number,
  now: number
): Promise<number> {
  const events = await context.redis.zRange(eventKey(postId, kind), since, now, { by: 'score' });
  return events.length;
}

async function loadDefaults(context: Context): Promise<Pick<WatchConfig, 'commentsThreshold' | 'reportsThreshold' | 'keywordThreshold' | 'windowMinutes'>> {
  const [comments, reports, keywords, windowMinutes] = await Promise.all([
    context.settings.get('default-comments-threshold'),
    context.settings.get('default-reports-threshold'),
    context.settings.get('default-keyword-threshold'),
    context.settings.get('default-window-minutes'),
  ]);

  return {
    commentsThreshold: sanitizeNumber(comments, 1, 10000, 35),
    reportsThreshold: sanitizeNumber(reports, 1, 10000, 3),
    keywordThreshold: sanitizeNumber(keywords, 1, 10000, 2),
    windowMinutes: sanitizeNumber(windowMinutes, 1, 1440, 10),
  };
}

async function containsSensitiveKeyword(context: Context | TriggerContext, text: string): Promise<boolean> {
  const raw = String((await context.settings.get('sensitive-keywords')) ?? '');
  const keywords = raw
    .split(/\r?\n|,/)
    .map((word) => word.trim().toLowerCase())
    .filter(Boolean);

  if (keywords.length === 0 || !text) {
    return false;
  }

  const normalized = text.toLowerCase();
  return keywords.some((keyword) => normalized.includes(keyword));
}

async function getWatch(context: Context | TriggerContext, postId: string): Promise<WatchConfig | null> {
  const raw = await context.redis.get(watchKey(postId));
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as WatchConfig;
  } catch {
    await context.redis.del(watchKey(postId));
    return null;
  }
}

async function saveWatch(context: Context | TriggerContext, config: WatchConfig): Promise<void> {
  await context.redis.set(watchKey(config.postId), JSON.stringify(config));
}

async function ensureModerator(context: Context): Promise<boolean> {
  if (!context.subredditName || !context.username) {
    return false;
  }

  try {
    const moderators = await context.reddit.getModerators({
      subredditName: context.subredditName,
      username: context.username,
      limit: 1,
    }).get(1);
    return moderators.some((moderator) => moderator.username.toLowerCase() === context.username?.toLowerCase());
  } catch (error) {
    console.error('Failed to verify moderator status', error);
    return false;
  }
}

function getPostId(event: { [key: string]: any }, context: TriggerContext): string | undefined {
  return event.post?.id
    ?? event.postId
    ?? event.comment?.postId
    ?? event.comment?.linkId
    ?? event.comment?.post?.id
    ?? context.postId;
}

function getAuthorName(event: { [key: string]: any }): string | undefined {
  return event.author?.username
    ?? event.author?.name
    ?? event.comment?.authorName
    ?? event.post?.authorName;
}

function getBody(event: { [key: string]: any }): string {
  return String(event.comment?.body ?? event.post?.body ?? event.post?.title ?? '');
}

function sanitizeNumber(value: unknown, min: number, max: number, fallback: number): number {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) {
    return fallback;
  }

  return Math.max(min, Math.min(max, Math.round(numberValue)));
}

function truncate(value: string, maxLength: number): string {
  return value.length <= maxLength ? value : `${value.slice(0, maxLength - 1)}...`;
}

function formatParticipants(participants: ParticipantStat[]): string {
  return participants.map((participant) => `u/${participant.username} (${participant.count})`).join(', ');
}

function suggestActions(stats: IncidentStats, riskLevel: string): string[] {
  const actions = ['- Review the newest reported and filtered items first.'];

  if (stats.repeatedAuthors.length > 0) {
    actions.push('- Check the repeated participants before locking the whole discussion.');
  }

  if (stats.keywordHits > 0) {
    actions.push('- Search the thread for sensitive keyword hits and remove rule-breaking comments before replying publicly.');
  }

  if (stats.automodFilters > 0) {
    actions.push('- Review Automoderator filtered items; they are weighted heavily in the incident score.');
  }

  if (riskLevel === 'High') {
    actions.push('- Consider a temporary lock with a short moderator explanation if the thread is moving faster than the team can review.');
  }

  return actions;
}

function parsePostId(value: unknown): string | undefined {
  const text = String(value ?? '').trim();
  if (!text) {
    return undefined;
  }

  const commentsMatch = text.match(/\/comments\/([a-z0-9]+)/i);
  const rawId = commentsMatch?.[1] ?? text.replace(/^https?:\/\/\S+\/comments\//i, '').split(/[/?#\s]/)[0];
  const cleaned = rawId.replace(/^t3_/i, '').trim();
  return /^[a-z0-9]+$/i.test(cleaned) ? `t3_${cleaned}` : undefined;
}

function watchKey(postId: string): string {
  return `${WATCH_PREFIX}${postId}`;
}

function eventKey(postId: string, kind: string): string {
  return `${EVENT_PREFIX}${postId}:${kind}`;
}

function authorKey(postId: string): string {
  return `${AUTHOR_PREFIX}${postId}`;
}

export default Devvit;
