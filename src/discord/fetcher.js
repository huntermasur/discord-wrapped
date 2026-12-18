import fs from 'node:fs';
import path from 'node:path';
import { DiscordClient, timestampToSnowflake } from './client.js';

// Channel types that can hold messages directly
const MESSAGE_CHANNEL_TYPES = new Set([
  0,  // GUILD_TEXT
  5,  // GUILD_ANNOUNCEMENT
  2,  // GUILD_VOICE (text-in-voice)
  13, // GUILD_STAGE_VOICE
]);

// Channel types that can contain threads
const THREAD_PARENT_TYPES = new Set([
  0,  // GUILD_TEXT
  5,  // GUILD_ANNOUNCEMENT
  15, // GUILD_FORUM
  16, // GUILD_MEDIA
]);

function compactMessage(msg) {
  return {
    id: msg.id,
    channel_id: msg.channel_id,
    timestamp: msg.timestamp,
    type: msg.type,
    content: msg.content || '',
    author: msg.author
      ? {
          id: msg.author.id,
          username: msg.author.username,
          global_name: msg.author.global_name || null,
          avatar: msg.author.avatar || null,
          bot: Boolean(msg.author.bot),
        }
      : null,
    mentions: (msg.mentions || []).map((u) => ({
      id: u.id,
      username: u.username,
      global_name: u.global_name || null,
      bot: Boolean(u.bot),
    })),
    referenced_message: msg.referenced_message
      ? {
          id: msg.referenced_message.id,
          author_id: msg.referenced_message.author?.id || null,
        }
      : null,
    reactions: (msg.reactions || []).map((r) => ({
      count: r.count,
      emoji: {
        id: r.emoji?.id || null,
        name: r.emoji?.name || '',
        animated: Boolean(r.emoji?.animated),
      },
    })),
    attachments: (msg.attachments || []).map((a) => ({
      id: a.id,
      filename: a.filename || '',
      content_type: a.content_type || '',
      size: a.size || 0,
      url: a.url || '',
      proxy_url: a.proxy_url || '',
      width: a.width || null,
      height: a.height || null,
    })),
    embeds: (msg.embeds || []).map((e) => ({
      type: e.type || '',
      title: e.title || '',
      url: e.url || '',
      provider: e.provider?.name || '',
      thumbnail: e.thumbnail
        ? { url: e.thumbnail.url || '', proxy_url: e.thumbnail.proxy_url || '' }
        : null,
      video: e.video
        ? { url: e.video.url || '', proxy_url: e.video.proxy_url || '' }
        : null,
      image: e.image
        ? { url: e.image.url || '', proxy_url: e.image.proxy_url || '' }
        : null,
    })),
    sticker_items: (msg.sticker_items || []).map((s) => ({
      id: s.id,
      name: s.name,
    })),
  };
}

export function getGuildDataDir(guildId, baseDir = process.cwd()) {
  return path.join(baseDir, 'data', String(guildId));
}

export async function fetchGuildHistory(config) {
  const { token, guildId, startDate, endDate, excludeChannelIds, fresh } = config;
  if (!guildId) {
    throw new Error('Missing DISCORD_GUILD_ID. Set it in .env or pass --guild.');
  }

  const client = new DiscordClient(token);
  const dataDir = getGuildDataDir(guildId);
  const channelsDir = path.join(dataDir, 'channels');
  fs.mkdirSync(channelsDir, { recursive: true });

  console.log(`\n🔌 Connecting to Discord API for server ${guildId}...`);
  const guild = await client.getGuild(guildId);
  console.log(`✅ Connected to server: "${guild.name}"`);

  // Fetch custom emojis
  let emojis = [];
  try {
    emojis = await client.getGuildEmojis(guildId);
    console.log(`😀 Loaded ${emojis.length} custom server emojis`);
  } catch (err) {
    console.warn(`⚠️  Could not fetch custom emojis: ${err.message}`);
  }

  // Fetch members (requires Server Members Intent; gracefully optional)
  let members = [];
  try {
    members = await client.getGuildMembers(guildId);
    console.log(`👥 Loaded ${members.length} server members`);
  } catch (err) {
    console.warn(
      `⚠️  Could not list all members (${err.status || err.message}). Falling back to message authors (enable "Server Members Intent" in Developer Portal to include nicknames).`
    );
  }

  // Fetch all channels + active threads + archived threads
  const rawChannels = await client.getGuildChannels(guildId);
  const channelMap = new Map();
  for (const ch of rawChannels) {
    channelMap.set(ch.id, ch);
  }

  const targets = new Map(); // channelId -> { id, name, type, parentName, isThread }

  for (const ch of rawChannels) {
    if (excludeChannelIds.has(ch.id)) continue;
    if (MESSAGE_CHANNEL_TYPES.has(ch.type)) {
      const parent = ch.parent_id ? channelMap.get(ch.parent_id) : null;
      targets.set(ch.id, {
        id: ch.id,
        name: ch.name,
        type: ch.type,
        parentName: parent?.name || null,
        isThread: false,
      });
    }
  }

  // Active threads across the guild
  try {
    const activeData = await client.getActiveThreads(guildId);
    for (const th of activeData.threads || []) {
      if (excludeChannelIds.has(th.id) || excludeChannelIds.has(th.parent_id)) continue;
      const parent = channelMap.get(th.parent_id);
      targets.set(th.id, {
        id: th.id,
        name: th.name,
        type: th.type,
        parentName: parent?.name || null,
        isThread: true,
      });
    }
  } catch (err) {
    console.warn(`⚠️  Could not fetch active threads: ${err.message}`);
  }

  // Archived public & private threads for thread-parent channels
  const threadParents = rawChannels.filter(
    (ch) => THREAD_PARENT_TYPES.has(ch.type) && !excludeChannelIds.has(ch.id)
  );
  let archivedFound = 0;
  for (const parent of threadParents) {
    for (const archiveType of ['public', 'private']) {
      try {
        const archived = await client.getArchivedThreads(parent.id, archiveType);
        for (const th of archived) {
          if (excludeChannelIds.has(th.id)) continue;
          // Skip threads archived well before startDate
          const archiveTs = th.thread_metadata?.archive_timestamp
            ? Date.parse(th.thread_metadata.archive_timestamp)
            : null;
          if (archiveTs && archiveTs < startDate.getTime() - 24 * 60 * 60 * 1000) {
            continue;
          }
          if (!targets.has(th.id)) {
            targets.set(th.id, {
              id: th.id,
              name: th.name,
              type: th.type,
              parentName: parent.name,
              isThread: true,
            });
            archivedFound++;
          }
        }
      } catch (err) {
        // 403 on private archived threads is normal if bot lacks MANAGE_THREADS
        if (err.status !== 403 && err.status !== 404) {
          console.warn(`⚠️  Archived ${archiveType} threads in #${parent.name}: ${err.message}`);
        }
      }
    }
  }

  const targetList = Array.from(targets.values());
  console.log(
    `📂 Found ${targetList.length} channels & threads to scan (${archivedFound} archived threads included).`
  );
  console.log(
    `📅 Date range: ${startDate.toISOString().slice(0, 10)} → ${endDate.toISOString().slice(0, 10)}\n`
  );

  // Save guild metadata
  const meta = {
    fetchedAt: new Date().toISOString(),
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    rangeLabel: config.rangeLabel,
    guild: {
      id: guild.id,
      name: guild.name,
      icon: guild.icon
        ? `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=256`
        : null,
      memberCount: guild.approximate_member_count || members.length || 0,
    },
    emojis: emojis.map((e) => ({
      id: e.id,
      name: e.name,
      animated: Boolean(e.animated),
      url: `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? 'gif' : 'png'}?size=96`,
    })),
    members: members.map((m) => ({
      id: m.user.id,
      username: m.user.username,
      global_name: m.user.global_name || null,
      nick: m.nick || null,
      avatar: m.avatar || m.user.avatar || null,
      guildAvatar: m.avatar || null,
      userAvatar: m.user.avatar || null,
      bot: Boolean(m.user.bot),
    })),
    channels: targetList,
  };

  fs.writeFileSync(path.join(dataDir, 'meta.json'), JSON.stringify(meta, null, 2));

  const startMs = startDate.getTime();
  const endMs = endDate.getTime();
  const endSnowflake = timestampToSnowflake(endMs + 1000);

  let totalMessages = 0;
  let nonEmptyContentCount = 0;
  let skippedChannels = [];

  for (let idx = 0; idx < targetList.length; idx++) {
    const ch = targetList[idx];
    const cachePath = path.join(channelsDir, `${ch.id}.json`);
    const displayName = ch.isThread && ch.parentName ? `#${ch.parentName} › ${ch.name}` : `#${ch.name}`;
    const prefix = `[${idx + 1}/${targetList.length}]`;

    if (!fresh && fs.existsSync(cachePath)) {
      try {
        const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
        if (
          cached.startDate === meta.startDate &&
          cached.endDate === meta.endDate &&
          Array.isArray(cached.messages)
        ) {
          totalMessages += cached.messages.length;
          for (const m of cached.messages) {
            if (m.content) nonEmptyContentCount++;
          }
          console.log(`${prefix} ♻️  ${displayName} — ${cached.messages.length.toLocaleString()} msgs (cached)`);
          continue;
        }
      } catch {
        // re-fetch if cache corrupted
      }
    }

    const messages = [];
    let before = endSnowflake;
    let done = false;
    let pages = 0;

    try {
      while (!done) {
        const batch = await client.getChannelMessages(ch.id, before, 100);
        if (!Array.isArray(batch) || batch.length === 0) break;
        pages++;

        for (const msg of batch) {
          const ts = Date.parse(msg.timestamp);
          if (ts > endMs) continue;
          if (ts < startMs) {
            done = true;
            break;
          }
          const compact = compactMessage(msg);
          messages.push(compact);
          if (compact.content) nonEmptyContentCount++;
        }

        if (batch.length < 100) break;
        before = batch[batch.length - 1].id;

        if (pages % 10 === 0) {
          process.stdout.write(
            `\r${prefix} ⏳ ${displayName} — ${messages.length.toLocaleString()} msgs fetched...`
          );
        }
      }

      if (pages >= 10) process.stdout.write('\r');
      fs.writeFileSync(
        cachePath,
        JSON.stringify({
          channel: ch,
          startDate: meta.startDate,
          endDate: meta.endDate,
          messages,
        })
      );
      totalMessages += messages.length;
      console.log(`${prefix} ✅ ${displayName} — ${messages.length.toLocaleString()} msgs`);
    } catch (err) {
      if (pages >= 10) process.stdout.write('\r');
      if (err.status === 403) {
        skippedChannels.push(displayName);
        console.log(`${prefix} 🔒 ${displayName} — skipped (no read permission)`);
      } else {
        console.warn(`${prefix} ⚠️  ${displayName} — error: ${err.message}`);
      }
    }
  }

  console.log(`\n🎉 Fetch complete! Total messages collected: ${totalMessages.toLocaleString()}`);
  if (skippedChannels.length > 0) {
    console.log(`🔒 Skipped ${skippedChannels.length} private/inaccessible channel(s).`);
  }
  if (totalMessages > 25 && nonEmptyContentCount === 0) {
    console.warn(
      `\n⚠️  WARNING: All ${totalMessages} fetched messages had empty text content!\n` +
        `   This almost always means "MESSAGE CONTENT INTENT" is disabled for your bot.\n` +
        `   Go to https://discord.com/developers/applications → Your App → Bot →\n` +
        `   enable "MESSAGE CONTENT INTENT", save, and re-run with --fresh.\n`
    );
  }

  return { dataDir, totalMessages };
}
