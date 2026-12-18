import fs from 'node:fs';
import path from 'node:path';
import { extractGifsFromMessage } from './gifExtractor.js';
import {
  extractEmojisFromContent,
  tokenizeWords,
  extractBigrams,
  isShoutyMessage,
  countLinks,
} from './textAnalysis.js';
import {
  computeChronotype,
  computeMemberArchetype,
  computeSuperlatives,
} from './archetypes.js';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function avatarUrl(userId, avatarHash, guildId = null, guildAvatarHash = null) {
  if (guildId && guildAvatarHash) {
    return `https://cdn.discordapp.com/guilds/${guildId}/users/${userId}/avatars/${guildAvatarHash}.png?size=128`;
  }
  if (avatarHash) {
    return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.png?size=128`;
  }
  // Default Discord avatar index
  let idx = 0;
  try {
    idx = Number((BigInt(userId) >> 22n) % 6n);
  } catch {
    idx = 0;
  }
  return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
}

function getLocalParts(isoTimestamp, tzOffsetHours) {
  const ms = Date.parse(isoTimestamp) + tzOffsetHours * 3600 * 1000;
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const monthIdx = d.getUTCMonth();
  const day = d.getUTCDate();
  const weekday = d.getUTCDay();
  const hour = d.getUTCHours();
  const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const dateKey = `${monthKey}-${String(day).padStart(2, '0')}`;
  return { year, monthIdx, day, weekday, hour, monthKey, dateKey, ms };
}

function buildMonthKeys(startDate, endDate, tzOffsetHours) {
  const start = getLocalParts(startDate.toISOString(), tzOffsetHours);
  const end = getLocalParts(endDate.toISOString(), tzOffsetHours);
  const keys = [];
  let y = start.year;
  let m = start.monthIdx;
  while (y < end.year || (y === end.year && m <= end.monthIdx)) {
    const key = `${y}-${String(m + 1).padStart(2, '0')}`;
    keys.push({
      key,
      shortLabel: MONTH_NAMES[m],
      label: `${MONTH_NAMES[m]} ${y}`,
    });
    m++;
    if (m > 11) {
      m = 0;
      y++;
    }
  }
  return keys;
}

function computeLongestStreak(dateKeySet) {
  if (dateKeySet.size === 0) return 0;
  const sorted = Array.from(dateKeySet).sort();
  let best = 1;
  let cur = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prevMs = Date.parse(sorted[i - 1] + 'T00:00:00Z');
    const currMs = Date.parse(sorted[i] + 'T00:00:00Z');
    const diffDays = Math.round((currMs - prevMs) / 86400000);
    if (diffDays === 1) {
      cur++;
      if (cur > best) best = cur;
    } else if (diffDays > 1) {
      cur = 1;
    }
  }
  return best;
}

function createGifStore() {
  return new Map(); // gifKey -> { ...gif, count, senders: Map<userId, count> }
}

function recordGif(store, gif, authorId) {
  let entry = store.get(gif.key);
  if (!entry) {
    entry = {
      key: gif.key,
      title: gif.title,
      provider: gif.provider,
      pageUrl: gif.pageUrl,
      videoUrl: gif.videoUrl,
      mediaUrl: gif.mediaUrl,
      previewUrl: gif.previewUrl,
      isAttachment: gif.isAttachment,
      count: 0,
      senders: new Map(),
    };
    store.set(gif.key, entry);
  } else {
    // Prefer richer media URLs if a later occurrence had embed video/preview
    if (!entry.videoUrl && gif.videoUrl) entry.videoUrl = gif.videoUrl;
    if (!entry.mediaUrl && gif.mediaUrl) entry.mediaUrl = gif.mediaUrl;
    if (!entry.previewUrl && gif.previewUrl) entry.previewUrl = gif.previewUrl;
    if (entry.title === 'GIF' && gif.title !== 'GIF') entry.title = gif.title;
  }
  entry.count++;
  entry.senders.set(authorId, (entry.senders.get(authorId) || 0) + 1);
}

function serializeGifEntry(entry, memberLookup) {
  let topSenderId = null;
  let topSenderCount = 0;
  for (const [uid, c] of entry.senders.entries()) {
    if (c > topSenderCount) {
      topSenderCount = c;
      topSenderId = uid;
    }
  }
  const topMember = topSenderId ? memberLookup(topSenderId) : null;
  return {
    key: entry.key,
    title: entry.title,
    provider: entry.provider,
    pageUrl: entry.pageUrl,
    videoUrl: entry.videoUrl,
    mediaUrl: entry.mediaUrl,
    previewUrl: entry.previewUrl,
    isAttachment: entry.isAttachment,
    count: entry.count,
    uniqueSenders: entry.senders.size,
    topSender: topMember
      ? { id: topMember.id, name: topMember.displayName, avatar: topMember.avatar, count: topSenderCount }
      : null,
  };
}

function topNFromMap(map, limit = 10) {
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

function createStatsBucket(monthKeys) {
  return {
    messageCount: 0,
    wordCount: 0,
    charCount: 0,
    gifCount: 0,
    imageCount: 0,
    videoCount: 0,
    linkCount: 0,
    stickerCount: 0,
    reactionsReceived: 0,
    repliesSent: 0,
    shoutCount: 0,
    questionCount: 0,
    conversationStarts: 0,
    activeDays: new Set(),
    monthly: Object.fromEntries(monthKeys.map((m) => [m.key, 0])),
    hourly: Array(24).fill(0),
    weekdays: Array(7).fill(0),
    heatmap: Array.from({ length: 7 }, () => Array(24).fill(0)),
    dailyCounts: new Map(),
    channelCounts: new Map(),
    emojis: new Map(), // key -> { key, name, isCustom, url, count }
    words: new Map(),
    bigrams: new Map(),
    gifsOverall: createGifStore(),
    gifsByMonth: new Map(monthKeys.map((m) => [m.key, createGifStore()])),
    topMessages: [], // kept trimmed to top 20 by reactions
  };
}

function pushTopMessage(arr, candidate, maxLen = 15) {
  if (candidate.reactionCount <= 0) return;
  if (arr.length < maxLen || candidate.reactionCount > arr[arr.length - 1].reactionCount) {
    arr.push(candidate);
    arr.sort((a, b) => b.reactionCount - a.reactionCount);
    if (arr.length > maxLen) arr.length = maxLen;
  }
}

function addEmoji(map, emojiObj, amount = 1) {
  const existing = map.get(emojiObj.key);
  if (existing) {
    existing.count += amount;
  } else {
    map.set(emojiObj.key, { ...emojiObj, count: amount });
  }
}

export function analyzeGuildData(meta, channelDatasets, config) {
  const tzOffsetHours = config.tzOffsetHours ?? 0;
  const includeBots = Boolean(config.includeBots);
  const startDate = new Date(meta.startDate);
  const endDate = new Date(meta.endDate);
  const monthKeys = buildMonthKeys(startDate, endDate, tzOffsetHours);
  const validMonthSet = new Set(monthKeys.map((m) => m.key));

  // Build member profile directory from meta.members
  const memberDirectory = new Map();
  for (const m of meta.members || []) {
    memberDirectory.set(m.id, {
      id: m.id,
      username: m.username,
      displayName: m.nick || m.global_name || m.username,
      avatar: avatarUrl(m.id, m.userAvatar || m.avatar, meta.guild.id, m.guildAvatar),
      bot: Boolean(m.bot),
    });
  }

  function ensureMemberProfile(author) {
    let profile = memberDirectory.get(author.id);
    if (!profile) {
      profile = {
        id: author.id,
        username: author.username,
        displayName: author.global_name || author.username,
        avatar: avatarUrl(author.id, author.avatar),
        bot: Boolean(author.bot),
      };
      memberDirectory.set(author.id, profile);
    }
    return profile;
  }

  const server = createStatsBucket(monthKeys);
  const memberStats = new Map(); // userId -> bucket + social maps
  const channelStats = new Map(); // channelId -> { id, name, parentName, isThread, count, gifCount, authors: Map }
  const pairInteractions = new Map(); // "idA|idB" -> { a, b, replies, mentions, total }

  let skippedBotMessages = 0;

  function getMemberBucket(userId) {
    let bucket = memberStats.get(userId);
    if (!bucket) {
      bucket = createStatsBucket(monthKeys);
      bucket.interactions = new Map(); // otherUserId -> { replies, mentions, total }
      bucket.receivedReactionEmojis = new Map();
      memberStats.set(userId, bucket);
    }
    return bucket;
  }

  function recordInteraction(fromId, toId, type) {
    if (!fromId || !toId || fromId === toId) return;
    const fromProfile = memberDirectory.get(fromId);
    const toProfile = memberDirectory.get(toId);
    if (!includeBots && (fromProfile?.bot || toProfile?.bot)) return;

    const [a, b] = fromId < toId ? [fromId, toId] : [toId, fromId];
    const pairKey = `${a}|${b}`;
    let pair = pairInteractions.get(pairKey);
    if (!pair) {
      pair = { a, b, replies: 0, mentions: 0, total: 0 };
      pairInteractions.set(pairKey, pair);
    }
    pair[type]++;
    pair.total++;

    // Directed/mutual tally for each member's "Besties"
    for (const [selfId, otherId] of [
      [fromId, toId],
      [toId, fromId],
    ]) {
      const mb = getMemberBucket(selfId);
      let rel = mb.interactions.get(otherId);
      if (!rel) {
        rel = { replies: 0, mentions: 0, total: 0 };
        mb.interactions.set(otherId, rel);
      }
      rel[type]++;
      rel.total++;
    }
  }

  for (const ds of channelDatasets) {
    const ch = ds.channel;
    const chDisplayName = ch.isThread && ch.parentName ? `${ch.parentName} › ${ch.name}` : ch.name;
    const chBucket = {
      id: ch.id,
      name: ch.name,
      displayName: chDisplayName,
      parentName: ch.parentName || null,
      isThread: Boolean(ch.isThread),
      messageCount: 0,
      gifCount: 0,
      authors: new Map(),
    };
    channelStats.set(ch.id, chBucket);

    // Sort chronologically so conversation-revival detection works accurately
    const msgs = [...(ds.messages || [])].sort(
      (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp)
    );

    let prevMsgMs = null;

    for (const msg of msgs) {
      if (!msg.author) continue;
      if (msg.author.bot && !includeBots) {
        skippedBotMessages++;
        continue;
      }

      const profile = ensureMemberProfile(msg.author);
      const mb = getMemberBucket(profile.id);
      const local = getLocalParts(msg.timestamp, tzOffsetHours);
      const monthKey = validMonthSet.has(local.monthKey) ? local.monthKey : null;

      // Conversation starter: message after > 2 hours of silence in this channel
      const isStarter = prevMsgMs !== null && local.ms - prevMsgMs >= 2 * 60 * 60 * 1000;
      prevMsgMs = local.ms;

      const content = msg.content || '';
      const { allWords, meaningfulWords } = tokenizeWords(content);
      const bigrams = extractBigrams(meaningfulWords);
      const emojisInText = extractEmojisFromContent(content);
      const gifs = extractGifsFromMessage(msg);
      const links = countLinks(content);
      const isShout = isShoutyMessage(content);
      const isQuestion = content.includes('?');
      const isReply = Boolean(msg.referenced_message?.id);

      let reactionTotal = 0;
      const reactionEmojis = [];
      for (const r of msg.reactions || []) {
        reactionTotal += r.count || 0;
        const isCustom = Boolean(r.emoji?.id);
        reactionEmojis.push({
          key: isCustom ? `custom:${r.emoji.id}` : `unicode:${r.emoji.name}`,
          name: isCustom ? `:${r.emoji.name}:` : r.emoji.name,
          isCustom,
          url: isCustom
            ? `https://cdn.discordapp.com/emojis/${r.emoji.id}.${r.emoji.animated ? 'gif' : 'png'}?size=64`
            : null,
          count: r.count || 0,
        });
      }

      let imgCount = 0;
      let vidCount = 0;
      for (const att of msg.attachments || []) {
        const ct = (att.content_type || '').toLowerCase();
        if (ct.startsWith('image/') && !ct.includes('gif')) imgCount++;
        else if (ct.startsWith('video/')) vidCount++;
      }

      const stickerCount = (msg.sticker_items || []).length;

      // Update channel stats
      chBucket.messageCount++;
      chBucket.gifCount += gifs.length;
      chBucket.authors.set(profile.id, (chBucket.authors.get(profile.id) || 0) + 1);

      // Update both server bucket and member bucket
      for (const bucket of [server, mb]) {
        bucket.messageCount++;
        bucket.wordCount += allWords.length;
        bucket.charCount += content.length;
        bucket.gifCount += gifs.length;
        bucket.imageCount += imgCount;
        bucket.videoCount += vidCount;
        bucket.linkCount += links;
        bucket.stickerCount += stickerCount;
        bucket.reactionsReceived += reactionTotal;
        if (isReply) bucket.repliesSent++;
        if (isShout) bucket.shoutCount++;
        if (isQuestion) bucket.questionCount++;
        if (isStarter) bucket.conversationStarts++;

        bucket.activeDays.add(local.dateKey);
        bucket.dailyCounts.set(local.dateKey, (bucket.dailyCounts.get(local.dateKey) || 0) + 1);
        bucket.hourly[local.hour]++;
        bucket.weekdays[local.weekday]++;
        bucket.heatmap[local.weekday][local.hour]++;
        if (monthKey) bucket.monthly[monthKey] = (bucket.monthly[monthKey] || 0) + 1;
        bucket.channelCounts.set(ch.id, (bucket.channelCounts.get(ch.id) || 0) + 1);

        for (const em of emojisInText) addEmoji(bucket.emojis, em, 1);
        for (const re of reactionEmojis) addEmoji(bucket.emojis, re, re.count);
        if (bucket === mb) {
          for (const re of reactionEmojis) addEmoji(mb.receivedReactionEmojis, re, re.count);
        }

        for (const w of meaningfulWords) {
          bucket.words.set(w, (bucket.words.get(w) || 0) + 1);
        }
        for (const bg of bigrams) {
          bucket.bigrams.set(bg, (bucket.bigrams.get(bg) || 0) + 1);
        }

        for (const gif of gifs) {
          recordGif(bucket.gifsOverall, gif, profile.id);
          if (monthKey) {
            const mStore = bucket.gifsByMonth.get(monthKey);
            if (mStore) recordGif(mStore, gif, profile.id);
          }
        }
      }

      // Track Hall of Fame messages
      if (reactionTotal > 0) {
        const previewText =
          content.trim() ||
          (gifs.length > 0 ? `[GIF: ${gifs[0].title}]` : imgCount > 0 ? '[Image Attachment]' : '[Media]');
        const msgCard = {
          id: msg.id,
          channelId: ch.id,
          channelName: chDisplayName,
          authorId: profile.id,
          authorName: profile.displayName,
          authorAvatar: profile.avatar,
          timestamp: msg.timestamp,
          dateLabel: local.dateKey,
          content: previewText.slice(0, 280),
          reactionCount: reactionTotal,
          reactions: reactionEmojis.sort((a, b) => b.count - a.count).slice(0, 5),
          jumpUrl: `https://discord.com/channels/${meta.guild.id}/${ch.id}/${msg.id}`,
          gifPreview: gifs[0]?.previewUrl || gifs[0]?.mediaUrl || null,
          imagePreview:
            msg.attachments?.find((a) => (a.content_type || '').startsWith('image/'))?.proxy_url || null,
        };
        pushTopMessage(server.topMessages, msgCard, 12);
        pushTopMessage(mb.topMessages, msgCard, 6);
      }

      // Social interactions (replies + mentions)
      if (msg.referenced_message?.author_id) {
        recordInteraction(profile.id, msg.referenced_message.author_id, 'replies');
      }
      for (const mentioned of msg.mentions || []) {
        if (mentioned.bot && !includeBots) continue;
        ensureMemberProfile(mentioned);
        recordInteraction(profile.id, mentioned.id, 'mentions');
      }
    }
  }

  const memberLookup = (uid) => memberDirectory.get(uid) || { id: uid, displayName: 'Unknown', avatar: avatarUrl(uid, null) };

  // Build sorted member summaries for ranking & archetypes
  const activeMemberIds = Array.from(memberStats.keys()).sort(
    (a, b) => memberStats.get(b).messageCount - memberStats.get(a).messageCount
  );

  const serverAvg = {
    messagesPerMember: server.messageCount / Math.max(1, activeMemberIds.length),
    reactionsPerMsg: server.reactionsReceived / Math.max(1, server.messageCount),
  };

  function finalizeBucket(bucket, isServer = false) {
    const monthlySeries = monthKeys.map((m) => ({
      key: m.key,
      label: m.label,
      shortLabel: m.shortLabel,
      count: bucket.monthly[m.key] || 0,
    }));

    const peakMonth = [...monthlySeries].sort((a, b) => b.count - a.count)[0] || null;
    const peakHourIdx = bucket.hourly.indexOf(Math.max(...bucket.hourly));
    const peakDayIdx = bucket.weekdays.indexOf(Math.max(...bucket.weekdays));

    let busiestDay = null;
    for (const [dk, cnt] of bucket.dailyCounts.entries()) {
      if (!busiestDay || cnt > busiestDay.count) {
        busiestDay = { date: dk, count: cnt };
      }
    }

    // Most Used GIF by Month (signature feature!)
    const gifsByMonth = monthKeys.map((m) => {
      const store = bucket.gifsByMonth.get(m.key);
      const entries = store
        ? Array.from(store.values())
            .sort((a, b) => b.count - a.count)
            .map((e) => serializeGifEntry(e, memberLookup))
        : [];
      const totalGifs = entries.reduce((acc, e) => acc + e.count, 0);
      return {
        monthKey: m.key,
        label: m.label,
        shortLabel: m.shortLabel,
        totalGifs,
        uniqueGifs: entries.length,
        topGif: entries[0] || null,
        runnerUps: entries.slice(1, 4),
      };
    });

    const topGifsOverall = Array.from(bucket.gifsOverall.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, isServer ? 12 : 6)
      .map((e) => serializeGifEntry(e, memberLookup));

    const topChannels = Array.from(bucket.channelCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, isServer ? 10 : 6)
      .map(([cid, count]) => {
        const ch = channelStats.get(cid);
        let champion = null;
        if (isServer && ch) {
          let bestUid = null;
          let bestCnt = 0;
          for (const [uid, c] of ch.authors.entries()) {
            if (c > bestCnt) {
              bestCnt = c;
              bestUid = uid;
            }
          }
          if (bestUid) {
            const p = memberLookup(bestUid);
            champion = { id: p.id, name: p.displayName, avatar: p.avatar, count: bestCnt };
          }
        }
        return {
          id: cid,
          name: ch?.displayName || cid,
          isThread: Boolean(ch?.isThread),
          count,
          share: Number(((count / Math.max(1, bucket.messageCount)) * 100).toFixed(1)),
          champion,
        };
      });

    const topEmojis = Array.from(bucket.emojis.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, isServer ? 16 : 10);

    const topWords = topNFromMap(bucket.words, isServer ? 24 : 14).map(([word, count]) => ({
      word,
      count,
    }));

    const topPhrases = topNFromMap(bucket.bigrams, isServer ? 10 : 6)
      .filter(([, count]) => count >= 2)
      .map(([phrase, count]) => ({ phrase, count }));

    return {
      overview: {
        messageCount: bucket.messageCount,
        wordCount: bucket.wordCount,
        avgWordsPerMessage: Number((bucket.wordCount / Math.max(1, bucket.messageCount)).toFixed(1)),
        gifCount: bucket.gifCount,
        imageCount: bucket.imageCount,
        videoCount: bucket.videoCount,
        linkCount: bucket.linkCount,
        stickerCount: bucket.stickerCount,
        reactionsReceived: bucket.reactionsReceived,
        repliesSent: bucket.repliesSent,
        shoutCount: bucket.shoutCount,
        questionCount: bucket.questionCount,
        conversationStarts: bucket.conversationStarts,
        activeDays: bucket.activeDays.size,
        longestStreak: computeLongestStreak(bucket.activeDays),
        avgMessagesPerActiveDay: Number(
          (bucket.messageCount / Math.max(1, bucket.activeDays.size)).toFixed(1)
        ),
      },
      activity: {
        monthly: monthlySeries,
        peakMonth,
        hourly: bucket.hourly,
        peakHour: peakHourIdx,
        weekdays: DAY_NAMES.map((name, i) => ({ name, count: bucket.weekdays[i] })),
        peakDay: DAY_NAMES[peakDayIdx],
        heatmap: bucket.heatmap,
        busiestDay,
        chronotype: computeChronotype(bucket.hourly),
      },
      topChannels,
      gifs: {
        totalGifs: bucket.gifCount,
        uniqueGifs: bucket.gifsOverall.size,
        gifOfTheYear: topGifsOverall[0] || null,
        topOverall: topGifsOverall,
        byMonth: gifsByMonth,
      },
      culture: {
        topEmojis,
        topWords,
        topPhrases,
      },
      hallOfFame: bucket.topMessages,
    };
  }

  // Finalize server stats
  const serverFinal = finalizeBucket(server, true);

  // Build superlatives input list
  const memberMetricsForAwards = activeMemberIds.map((uid) => {
    const p = memberLookup(uid);
    const b = memberStats.get(uid);
    return {
      id: p.id,
      displayName: p.displayName,
      username: p.username,
      avatar: p.avatar,
      messageCount: b.messageCount,
      wordCount: b.wordCount,
      gifCount: b.gifCount,
      imageCount: b.imageCount,
      videoCount: b.videoCount,
      reactionsReceived: b.reactionsReceived,
      repliesSent: b.repliesSent,
      shoutCount: b.shoutCount,
      questionCount: b.questionCount,
      conversationStarts: b.conversationStarts,
      hourly: b.hourly,
    };
  });

  serverFinal.superlatives = computeSuperlatives(memberMetricsForAwards);

  serverFinal.leaderboard = memberMetricsForAwards.slice(0, 20).map((m, idx) => ({
    rank: idx + 1,
    id: m.id,
    displayName: m.displayName,
    username: m.username,
    avatar: m.avatar,
    messageCount: m.messageCount,
    share: Number(((m.messageCount / Math.max(1, server.messageCount)) * 100).toFixed(1)),
    gifCount: m.gifCount,
    reactionsReceived: m.reactionsReceived,
    archetype: computeMemberArchetype(m, serverAvg),
  }));

  serverFinal.reactionLeaderboard = [...memberMetricsForAwards]
    .filter((m) => m.reactionsReceived > 0)
    .sort((a, b) => b.reactionsReceived - a.reactionsReceived)
    .slice(0, 25)
    .map((m, idx) => {
      const b = memberStats.get(m.id);
      const topReaction = b?.receivedReactionEmojis
        ? Array.from(b.receivedReactionEmojis.values()).sort((a, b) => b.count - a.count)[0] || null
        : null;
      return {
        rank: idx + 1,
        id: m.id,
        displayName: m.displayName,
        username: m.username,
        avatar: m.avatar,
        reactionsReceived: m.reactionsReceived,
        share: Number(((m.reactionsReceived / Math.max(1, server.reactionsReceived)) * 100).toFixed(1)),
        messageCount: m.messageCount,
        reactionsPerMsg: Number((m.reactionsReceived / Math.max(1, m.messageCount)).toFixed(2)),
        topEmoji: topReaction,
      };
    });

  serverFinal.dynamicDuos = Array.from(pairInteractions.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, 8)
    .map((p) => {
      const ma = memberLookup(p.a);
      const mb = memberLookup(p.b);
      return {
        a: { id: ma.id, name: ma.displayName, avatar: ma.avatar },
        b: { id: mb.id, name: mb.displayName, avatar: mb.avatar },
        replies: p.replies,
        mentions: p.mentions,
        total: p.total,
      };
    });

  // Finalize individual member Wrapped views (include all active members, capped at top 150 to keep HTML snappy)
  const membersMap = {};
  const memberListIndex = [];

  for (let i = 0; i < Math.min(activeMemberIds.length, 150); i++) {
    const uid = activeMemberIds[i];
    const profile = memberLookup(uid);
    const bucket = memberStats.get(uid);
    const finalized = finalizeBucket(bucket, false);

    const besties = Array.from(bucket.interactions.entries())
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 5)
      .map(([otherId, rel]) => {
        const other = memberLookup(otherId);
        return {
          id: other.id,
          name: other.displayName,
          avatar: other.avatar,
          replies: rel.replies,
          mentions: rel.mentions,
          total: rel.total,
        };
      });

    const archetype = computeMemberArchetype(
      {
        messageCount: bucket.messageCount,
        wordCount: bucket.wordCount,
        gifCount: bucket.gifCount,
        imageCount: bucket.imageCount,
        videoCount: bucket.videoCount,
        reactionsReceived: bucket.reactionsReceived,
        repliesSent: bucket.repliesSent,
        shoutCount: bucket.shoutCount,
        questionCount: bucket.questionCount,
        hourly: bucket.hourly,
      },
      serverAvg
    );

    const rank = i + 1;
    const topPercent = Math.max(1, Math.round((rank / Math.max(1, activeMemberIds.length)) * 100));

    membersMap[uid] = {
      profile: {
        id: profile.id,
        displayName: profile.displayName,
        username: profile.username,
        avatar: profile.avatar,
        rank,
        totalMembers: activeMemberIds.length,
        topPercent,
        serverShare: Number(((bucket.messageCount / Math.max(1, server.messageCount)) * 100).toFixed(1)),
      },
      archetype,
      besties,
      ...finalized,
    };

    memberListIndex.push({
      id: profile.id,
      displayName: profile.displayName,
      username: profile.username,
      avatar: profile.avatar,
      messageCount: bucket.messageCount,
      rank,
      archetypeTitle: archetype.title,
      archetypeBadge: archetype.badge,
    });
  }

  return {
    meta: {
      generatedAt: new Date().toISOString(),
      guild: meta.guild,
      startDate: meta.startDate,
      endDate: meta.endDate,
      rangeLabel: meta.rangeLabel,
      tzOffsetHours,
      totalChannelsScanned: channelDatasets.length,
      activeChannels: Array.from(channelStats.values()).filter((c) => c.messageCount > 0).length,
      activeMembers: activeMemberIds.length,
      skippedBotMessages,
      isDemo: Boolean(meta.isDemo),
    },
    server: serverFinal,
    memberIndex: memberListIndex,
    members: membersMap,
  };
}

export function loadGuildDataFromDisk(dataDir) {
  const metaPath = path.join(dataDir, 'meta.json');
  if (!fs.existsSync(metaPath)) {
    throw new Error(`No fetched data found at ${metaPath}. Run "npm run fetch" first.`);
  }
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const channelsDir = path.join(dataDir, 'channels');
  const files = fs.existsSync(channelsDir)
    ? fs.readdirSync(channelsDir).filter((f) => f.endsWith('.json'))
    : [];

  const channelDatasets = [];
  for (const file of files) {
    try {
      const ds = JSON.parse(fs.readFileSync(path.join(channelsDir, file), 'utf8'));
      if (ds && ds.channel && Array.isArray(ds.messages)) {
        channelDatasets.push(ds);
      }
    } catch {
      // skip unreadable file
    }
  }
  return { meta, channelDatasets };
}
