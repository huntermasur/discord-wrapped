export function computeChronotype(hourlyCounts) {
  const total = hourlyCounts.reduce((a, b) => a + b, 0) || 1;
  const sumRange = (hours) => hours.reduce((acc, h) => acc + (hourlyCounts[h] || 0), 0);

  const lateNight = sumRange([0, 1, 2, 3, 4, 5]);      // 12am - 5:59am
  const morning = sumRange([6, 7, 8, 9, 10, 11]);     // 6am - 11:59am
  const afternoon = sumRange([12, 13, 14, 15, 16, 17]); // 12pm - 5:59pm
  const evening = sumRange([18, 19, 20, 21, 22, 23]); // 6pm - 11:59pm

  const buckets = [
    { id: 'night-owl', label: 'Midnight Creature', emoji: '🦉', desc: 'Thrives while the rest of the world is asleep.', count: lateNight },
    { id: 'early-bird', label: 'Early Bird', emoji: '🌅', desc: 'First in chat with fresh morning energy.', count: morning },
    { id: 'day-walker', label: 'Afternoon Regular', emoji: '☀️', desc: 'Keeps the server buzzing all afternoon.', count: afternoon },
    { id: 'prime-timer', label: 'Prime-Time Legend', emoji: '🌆', desc: 'Shows up right when the squad hops on.', count: evening },
  ];

  // Give late-night a slight weight boost since >22% between midnight-6am is genuinely nocturnal
  if (lateNight / total >= 0.22) return buckets[0];
  buckets.sort((a, b) => b.count - a.count);
  return buckets[0];
}

export function computeMemberArchetype(member, serverAvg) {
  const msgs = Math.max(1, member.messageCount);
  const gifRate = member.gifCount / msgs;
  const avgWords = member.wordCount / msgs;
  const reactionRate = member.reactionsReceived / msgs;
  const replyRate = member.repliesSent / msgs;
  const shoutRate = member.shoutCount / msgs;
  const questionRate = member.questionCount / msgs;
  const lateNightRate =
    [0, 1, 2, 3, 4, 5].reduce((a, h) => a + (member.hourly[h] || 0), 0) / msgs;
  const mediaRate = (member.imageCount + member.videoCount) / msgs;

  if (gifRate >= 0.14 || (member.gifCount >= 40 && gifRate >= 0.08)) {
    return {
      title: 'The GIF Sommelier',
      badge: '🎬',
      color: '#ff4ecd',
      tagline: 'Why use words when the exact right reaction GIF already exists?',
    };
  }
  if (lateNightRate >= 0.25 && msgs >= 30) {
    return {
      title: 'The 3AM Philosopher',
      badge: '🌙',
      color: '#7c5cff',
      tagline: 'Your best takes happen when everyone else is asleep.',
    };
  }
  if (avgWords >= 16 && msgs >= 25) {
    return {
      title: 'The Server Novelist',
      badge: '📜',
      color: '#00d2ff',
      tagline: 'Never sends a one-word reply when a full paragraph will do.',
    };
  }
  if (reactionRate >= Math.max(0.6, serverAvg.reactionsPerMsg * 1.8) && member.reactionsReceived >= 25) {
    return {
      title: 'The Main Character',
      badge: '⭐',
      color: '#ffb800',
      tagline: 'Every time you post, the whole server reacts.',
    };
  }
  if (shoutRate >= 0.08 && member.shoutCount >= 12) {
    return {
      title: 'The Chaos Amplifier',
      badge: '📢',
      color: '#ff5757',
      tagline: 'YOUR CAPS LOCK KEY PUT IN OVERTIME THIS YEAR.',
    };
  }
  if (replyRate >= 0.32 && msgs >= 30) {
    return {
      title: 'The Thread Weaver',
      badge: '🧵',
      color: '#2de2a6',
      tagline: 'Always locked into the conversation, never leaving anyone hanging.',
    };
  }
  if (mediaRate >= 0.18 && member.imageCount + member.videoCount >= 15) {
    return {
      title: 'The Media Archivist',
      badge: '📸',
      color: '#ff7a45',
      tagline: 'Screenshots, clips, memes — you brought the receipts all year.',
    };
  }
  if (questionRate >= 0.24 && msgs >= 25) {
    return {
      title: 'The Curious Mind',
      badge: '🔍',
      color: '#38bdf8',
      tagline: 'Always asking the questions everyone else was thinking.',
    };
  }
  if (msgs >= serverAvg.messagesPerMember * 2.2) {
    return {
      title: 'The Heartbeat',
      badge: '⚡',
      color: '#1ed760',
      tagline: 'If this server had a pulse, it would be your typing indicator.',
    };
  }
  if (msgs < Math.max(25, serverAvg.messagesPerMember * 0.25)) {
    return {
      title: 'The Lurking Sniper',
      badge: '🥷',
      color: '#a855f7',
      tagline: 'Rarely speaks, always watching — drops one banger and vanishes.',
    };
  }
  return {
    title: 'The Vibe Curator',
    badge: '✨',
    color: '#5865f2',
    tagline: 'Balanced, reliable, and always bringing good energy to the chat.',
  };
}

export function computeSuperlatives(memberList) {
  const active = memberList.filter((m) => m.messageCount >= 10);
  if (active.length === 0) return [];

  const awards = [];
  const pickTop = (list, scoreFn, minVal = 1) => {
    let best = null;
    let bestScore = -Infinity;
    for (const m of list) {
      const s = scoreFn(m);
      if (s >= minVal && s > bestScore) {
        best = m;
        bestScore = s;
      }
    }
    return best ? { member: best, score: bestScore } : null;
  };

  const chatter = pickTop(active, (m) => m.messageCount, 1);
  if (chatter) {
    awards.push({
      id: 'chatterbox',
      title: 'The Chatterbox',
      emoji: '👑',
      accent: '#ffb800',
      description: 'Most messages sent across the server',
      statLabel: `${chatter.member.messageCount.toLocaleString()} messages`,
      memberId: chatter.member.id,
      memberName: chatter.member.displayName,
      avatar: chatter.member.avatar,
    });
  }

  const gifLord = pickTop(active, (m) => m.gifCount, 3);
  if (gifLord) {
    awards.push({
      id: 'gif-lord',
      title: 'GIF Lord',
      emoji: '🎬',
      accent: '#ff4ecd',
      description: 'Most GIFs dropped all year',
      statLabel: `${gifLord.member.gifCount.toLocaleString()} GIFs`,
      memberId: gifLord.member.id,
      memberName: gifLord.member.displayName,
      avatar: gifLord.member.avatar,
    });
  }

  const hypeMagnet = pickTop(active, (m) => m.reactionsReceived, 5);
  if (hypeMagnet) {
    awards.push({
      id: 'hype-magnet',
      title: 'Hype Magnet',
      emoji: '🔥',
      accent: '#ff5757',
      description: 'Most total reactions received',
      statLabel: `${hypeMagnet.member.reactionsReceived.toLocaleString()} reactions`,
      memberId: hypeMagnet.member.id,
      memberName: hypeMagnet.member.displayName,
      avatar: hypeMagnet.member.avatar,
    });
  }

  const nightOwl = pickTop(
    active,
    (m) => [0, 1, 2, 3, 4, 5].reduce((a, h) => a + (m.hourly[h] || 0), 0),
    5
  );
  if (nightOwl) {
    awards.push({
      id: 'night-owl',
      title: 'Certified Night Owl',
      emoji: '🦉',
      accent: '#7c5cff',
      description: 'Most messages between Midnight & 6 AM',
      statLabel: `${nightOwl.score.toLocaleString()} late-night msgs`,
      memberId: nightOwl.member.id,
      memberName: nightOwl.member.displayName,
      avatar: nightOwl.member.avatar,
    });
  }

  const novelist = pickTop(
    active.filter((m) => m.messageCount >= 25),
    (m) => m.wordCount / m.messageCount,
    6
  );
  if (novelist) {
    awards.push({
      id: 'novelist',
      title: 'The Novelist',
      emoji: '📜',
      accent: '#00d2ff',
      description: 'Longest average message length',
      statLabel: `${novelist.score.toFixed(1)} words / msg`,
      memberId: novelist.member.id,
      memberName: novelist.member.displayName,
      avatar: novelist.member.avatar,
    });
  }

  const starter = pickTop(active, (m) => m.conversationStarts, 3);
  if (starter) {
    awards.push({
      id: 'starter',
      title: 'Icebreaker',
      emoji: '🧊',
      accent: '#2de2a6',
      description: 'Revived dead chat after 2+ hours of silence',
      statLabel: `${starter.score.toLocaleString()} revivals`,
      memberId: starter.member.id,
      memberName: starter.member.displayName,
      avatar: starter.member.avatar,
    });
  }

  const replyRoyalty = pickTop(active, (m) => m.repliesSent, 5);
  if (replyRoyalty) {
    awards.push({
      id: 'reply-royalty',
      title: 'Reply Royalty',
      emoji: '↩️',
      accent: '#38bdf8',
      description: 'Most direct replies sent',
      statLabel: `${replyRoyalty.score.toLocaleString()} replies`,
      memberId: replyRoyalty.member.id,
      memberName: replyRoyalty.member.displayName,
      avatar: replyRoyalty.member.avatar,
    });
  }

  const capsChamp = pickTop(
    active.filter((m) => m.shoutCount >= 5),
    (m) => (m.shoutCount / m.messageCount) * 100,
    1
  );
  if (capsChamp) {
    awards.push({
      id: 'caps-champ',
      title: 'CAPS LOCK ENTHUSIAST',
      emoji: '📢',
      accent: '#fb923c',
      description: 'Highest percentage of ALL-CAPS messages',
      statLabel: `${capsChamp.score.toFixed(1)}% shouting`,
      memberId: capsChamp.member.id,
      memberName: capsChamp.member.displayName,
      avatar: capsChamp.member.avatar,
    });
  }

  const mediaMogul = pickTop(active, (m) => m.imageCount + m.videoCount, 5);
  if (mediaMogul) {
    awards.push({
      id: 'media-mogul',
      title: 'Media Mogul',
      emoji: '📸',
      accent: '#a855f7',
      description: 'Most images & videos shared',
      statLabel: `${mediaMogul.score.toLocaleString()} uploads`,
      memberId: mediaMogul.member.id,
      memberName: mediaMogul.member.displayName,
      avatar: mediaMogul.member.avatar,
    });
  }

  const questionMaster = pickTop(active, (m) => m.questionCount, 5);
  if (questionMaster) {
    awards.push({
      id: 'question-master',
      title: 'Question Master',
      emoji: '❓',
      accent: '#1ed760',
      description: 'Most questions asked in chat',
      statLabel: `${questionMaster.score.toLocaleString()} questions`,
      memberId: questionMaster.member.id,
      memberName: questionMaster.member.displayName,
      avatar: questionMaster.member.avatar,
    });
  }

  return awards;
}
