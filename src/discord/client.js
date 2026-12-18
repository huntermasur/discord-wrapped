const DISCORD_API_BASE = 'https://discord.com/api/v10';
export const DISCORD_EPOCH = 1420070400000n;

export function timestampToSnowflake(ms) {
  const diff = BigInt(Math.max(0, Math.floor(ms))) - DISCORD_EPOCH;
  return (diff > 0n ? diff << 22n : 0n).toString();
}

export function snowflakeToTimestamp(snowflake) {
  return Number((BigInt(snowflake) >> 22n) + DISCORD_EPOCH);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class DiscordClient {
  constructor(token) {
    if (!token) {
      throw new Error('Missing DISCORD_BOT_TOKEN. Set it in .env or pass --token.');
    }
    this.token = token;
    this.buckets = new Map(); // routeKey -> { remaining, resetAt }
    this.globalResetAt = 0;
  }

  async request(endpoint, routeKey = endpoint, retries = 5) {
    const url = endpoint.startsWith('http') ? endpoint : `${DISCORD_API_BASE}${endpoint}`;

    for (let attempt = 0; attempt <= retries; attempt++) {
      const now = Date.now();
      if (this.globalResetAt > now) {
        await sleep(this.globalResetAt - now + 100);
      }

      const bucket = this.buckets.get(routeKey);
      if (bucket && bucket.remaining === 0 && bucket.resetAt > Date.now()) {
        await sleep(bucket.resetAt - Date.now() + 75);
      }

      let res;
      try {
        res = await fetch(url, {
          headers: {
            Authorization: `Bot ${this.token}`,
            'User-Agent': 'DiscordWrapped (https://github.com/local/discord-wrapped, 1.0.0)',
          },
        });
      } catch (err) {
        if (attempt === retries) throw err;
        await sleep(1000 * (attempt + 1));
        continue;
      }

      // Update rate-limit bucket state
      const remainingHeader = res.headers.get('x-ratelimit-remaining');
      const resetAfterHeader = res.headers.get('x-ratelimit-reset-after');
      if (remainingHeader !== null && resetAfterHeader !== null) {
        this.buckets.set(routeKey, {
          remaining: Number(remainingHeader),
          resetAt: Date.now() + Math.ceil(Number(resetAfterHeader) * 1000),
        });
      }

      if (res.status === 429) {
        let retryAfterSec = Number(res.headers.get('retry-after') || 1);
        let isGlobal = res.headers.get('x-ratelimit-global') === 'true';
        try {
          const body = await res.json();
          if (body.retry_after) retryAfterSec = Number(body.retry_after);
          if (body.global) isGlobal = true;
        } catch {
          // ignore JSON parse error
        }
        const waitMs = Math.ceil(retryAfterSec * 1000) + 150;
        if (isGlobal) {
          this.globalResetAt = Date.now() + waitMs;
        }
        await sleep(waitMs);
        continue;
      }

      if (res.status >= 500 && attempt < retries) {
        await sleep(1000 * (attempt + 1));
        continue;
      }

      if (!res.ok) {
        let detail = '';
        try {
          const errBody = await res.json();
          detail = errBody.message ? `${errBody.message} (code ${errBody.code})` : JSON.stringify(errBody);
        } catch {
          detail = res.statusText;
        }
        const err = new Error(`Discord API ${res.status} on ${endpoint}: ${detail}`);
        err.status = res.status;
        throw err;
      }

      return res.json();
    }

    throw new Error(`Failed Discord API request after ${retries} retries: ${endpoint}`);
  }

  getGuild(guildId) {
    return this.request(`/guilds/${guildId}?with_counts=true`, `guild:${guildId}`);
  }

  getGuildChannels(guildId) {
    return this.request(`/guilds/${guildId}/channels`, `guild-channels:${guildId}`);
  }

  getActiveThreads(guildId) {
    return this.request(`/guilds/${guildId}/threads/active`, `guild-threads:${guildId}`);
  }

  async getArchivedThreads(channelId, type = 'public') {
    const threads = [];
    let before = null;
    while (true) {
      const qs = new URLSearchParams({ limit: '100' });
      if (before) qs.set('before', before);
      const data = await this.request(
        `/channels/${channelId}/threads/archived/${type}?${qs.toString()}`,
        `archived-threads:${channelId}:${type}`
      );
      if (Array.isArray(data.threads)) {
        threads.push(...data.threads);
      }
      if (!data.has_more || !data.threads?.length) break;
      const last = data.threads[data.threads.length - 1];
      before = last.thread_metadata?.archive_timestamp;
      if (!before) break;
    }
    return threads;
  }

  getGuildEmojis(guildId) {
    return this.request(`/guilds/${guildId}/emojis`, `guild-emojis:${guildId}`);
  }

  async getGuildMembers(guildId) {
    const members = [];
    let after = '0';
    while (true) {
      const batch = await this.request(
        `/guilds/${guildId}/members?limit=1000&after=${after}`,
        `guild-members:${guildId}`
      );
      if (!Array.isArray(batch) || batch.length === 0) break;
      members.push(...batch);
      if (batch.length < 1000) break;
      after = batch[batch.length - 1].user.id;
    }
    return members;
  }

  getChannelMessages(channelId, before = null, limit = 100) {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (before) qs.set('before', before);
    return this.request(
      `/channels/${channelId}/messages?${qs.toString()}`,
      `messages:${channelId}`
    );
  }
}
