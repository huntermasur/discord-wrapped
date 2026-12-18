function makeAnimatedDemoGifDataUri(label, emoji, bg1, bg2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220" viewBox="0 0 320 220">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="320" height="220" rx="16" fill="url(#g)"/>
    <circle cx="265" cy="48" r="42" fill="rgba(255,255,255,0.12)">
      <animate attributeName="r" values="38;48;38" dur="2.6s" repeatCount="indefinite"/>
    </circle>
    <circle cx="52" cy="175" r="30" fill="rgba(255,255,255,0.1)">
      <animate attributeName="r" values="26;36;26" dur="2.2s" repeatCount="indefinite"/>
    </circle>
    <text x="160" y="112" text-anchor="middle" font-size="68">
      <animateTransform attributeName="transform" type="scale" values="1;1.14;1" dur="1.4s" repeatCount="indefinite" additive="sum"/>
      ${emoji}
    </text>
    <rect x="24" y="160" width="272" height="36" rx="18" fill="rgba(0,0,0,0.38)"/>
    <text x="160" y="183" text-anchor="middle" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-weight="700" font-size="14">${label}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const DEMO_GIFS = [
  { id: '1001', slug: 'cat-vibing-head-bob', title: 'Cat Vibing Head Bob', emoji: '🐱', c1: '#ff4ecd', c2: '#7c5cff' },
  { id: '1002', slug: 'elmo-fire-chaos', title: 'Elmo Fire Chaos', emoji: '🔥', c1: '#ff5757', c2: '#ff9900' },
  { id: '1003', slug: 'pedro-pascal-laugh-cry', title: 'Pedro Pascal Laugh Cry', emoji: '😂', c1: '#00c6ff', c2: '#0072ff' },
  { id: '1004', slug: 'shrek-smirk-nod', title: 'Shrek Smirk Nod', emoji: '😏', c1: '#1ed760', c2: '#0f766e' },
  { id: '1005', slug: 'let-him-cook-chef', title: 'Let Him Cook Chef', emoji: '👨‍🍳', c1: '#f59e0b', c2: '#dc2626' },
  { id: '1006', slug: 'skeleton-typing-fast', title: 'Skeleton Typing Fast', emoji: '💀', c1: '#6366f1', c2: '#a855f7' },
  { id: '1007', slug: 'doge-side-eye-sus', title: 'Doge Side Eye Sus', emoji: '👀', c1: '#ec4899', c2: '#f43f5e' },
  { id: '1008', slug: 'galaxy-brain-explode', title: 'Galaxy Brain Explode', emoji: '🧠', c1: '#3b82f6', c2: '#9333ea' },
  { id: '1009', slug: 'raccoon-spinning-pedro', title: 'Raccoon Spinning Pedro', emoji: '🦝', c1: '#14b8a6', c2: '#2563eb' },
  { id: '1010', slug: 'michael-jackson-popcorn', title: 'Michael Jackson Popcorn', emoji: '🍿', c1: '#f97316', c2: '#db2777' },
  { id: '1011', slug: 'absolute-cinema-hands', title: 'Absolute Cinema Hands', emoji: '🎬', c1: '#eab308', c2: '#7c3aed' },
  { id: '1012', slug: 'penguin-confetti-party', title: 'Penguin Confetti Party', emoji: '🎉', c1: '#22c55e', c2: '#0ea5e9' },
  { id: '1013', slug: 'kermit-sipping-tea', title: 'Kermit Sipping Tea', emoji: '🍵', c1: '#10b981', c2: '#065f46' },
  { id: '1014', slug: 'homer-bush-disappear', title: 'Homer Bush Disappear', emoji: '🌿', c1: '#84cc16', c2: '#15803d' },
  { id: '1015', slug: 'spiderman-pointing-meme', title: 'Spiderman Pointing Meme', emoji: '🕷️', c1: '#ef4444', c2: '#1d4ed8' },
];

const DEMO_MEMBERS = [
  { id: '100000000000000001', username: 'hunter', global_name: 'Hunter', nick: 'Hunter', bias: { msgs: 1.5, gif: 0.14, night: 0.28, words: 11 } },
  { id: '100000000000000002', username: 'maya_gg', global_name: 'Maya', nick: 'Maya ⚡', bias: { msgs: 1.35, gif: 0.22, night: 0.12, words: 8 } },
  { id: '100000000000000003', username: 'kai_dev', global_name: 'Kai', nick: 'Kai', bias: { msgs: 1.15, gif: 0.06, night: 0.35, words: 19 } },
  { id: '100000000000000004', username: 'zoe_art', global_name: 'Zoe', nick: 'Zoe 🎨', bias: { msgs: 1.05, gif: 0.11, night: 0.15, words: 10 } },
  { id: '100000000000000005', username: 'marcus99', global_name: 'Marcus', nick: 'Marcus', bias: { msgs: 0.95, gif: 0.16, night: 0.18, words: 7 } },
  { id: '100000000000000006', username: 'elena_v', global_name: 'Elena', nick: 'Elena', bias: { msgs: 0.8, gif: 0.09, night: 0.1, words: 14 } },
  { id: '100000000000000007', username: 'devon_fps', global_name: 'Devon', nick: 'Devon', bias: { msgs: 0.72, gif: 0.12, night: 0.26, words: 6 } },
  { id: '100000000000000008', username: 'sam_lurks', global_name: 'Sam', nick: 'Sam', bias: { msgs: 0.22, gif: 0.08, night: 0.2, words: 12 } },
];

const DEMO_CHANNELS = [
  { id: '200000000000000001', name: 'general', type: 0, parentName: 'Community', isThread: false, weight: 0.36 },
  { id: '200000000000000002', name: 'memes-and-gifs', type: 0, parentName: 'Community', isThread: false, weight: 0.22 },
  { id: '200000000000000003', name: 'gaming-squad', type: 0, parentName: 'Voice & Games', isThread: false, weight: 0.18 },
  { id: '200000000000000004', name: 'late-night-thoughts', type: 0, parentName: 'Community', isThread: false, weight: 0.11 },
  { id: '200000000000000005', name: 'clips-and-highlights', type: 0, parentName: 'Voice & Games', isThread: false, weight: 0.07 },
  { id: '200000000000000006', name: 'weekend-watch-party', type: 11, parentName: 'general', isThread: true, weight: 0.06 },
];

const SAMPLE_LINES = [
  'no way that actually just happened lmao 😭',
  'hopping in voice in 5 mins, who is down for ranked?',
  'wait hold on let him cook 🔥',
  'bro this match is absolute cinema',
  'did anyone clip that clutch?? that was insane',
  'good morning squad, coffee acquired ☕',
  'WAIT A SECOND ARE WE ACTUALLY DOING THIS RIGHT NOW',
  'genuinely one of the funniest nights in this server 😂',
  'anyone watching the game tonight?',
  'lowkey peak fiction right here ngl',
  'sending this straight to the hall of fame 💀',
  'just finished the project, time to celebrate 🎉',
  'why is everyone still awake at 3am lmao 🦉',
  'honestly I respect the dedication, massive W',
  'can someone explain what just happened in general??',
  'that boss fight took us three hours and it was worth every second',
  'dropping a quick screenshot of the scoreboard 📸',
  'bro really said trust the process and then immediately threw 💀',
  'new patch notes look wild, we gotta test this tonight',
  '10/10 movie night, same time next Friday?',
];

const REACTION_POOL = ['😂', '🔥', '💀', '😭', '❤️', '👀', '🎉', '👑', '⚡', '💯'];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDemoDataset(year = new Date().getFullYear(), tzOffsetHours = -new Date().getTimezoneOffset() / 60) {
  const rand = mulberry32(20261218);
  const offsetMs = tzOffsetHours * 3600 * 1000;
  const startDate = new Date(Date.UTC(year, 0, 1, 0, 0, 0) - offsetMs);
  const now = new Date();
  const endOfYear = new Date(Date.UTC(year, 11, 31, 23, 59, 59) - offsetMs);
  const endDate = endOfYear > now ? now : endOfYear;

  const gifAssets = DEMO_GIFS.map((g) => ({
    ...g,
    dataUri: makeAnimatedDemoGifDataUri(g.title, g.emoji, g.c1, g.c2),
  }));

  const meta = {
    isDemo: true,
    fetchedAt: new Date().toISOString(),
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    rangeLabel: `${year} (Demo)`,
    guild: {
      id: '999999999999999999',
      name: 'The Midnight Squad',
      icon: null,
      memberCount: DEMO_MEMBERS.length,
    },
    emojis: [],
    members: DEMO_MEMBERS.map((m) => ({
      id: m.id,
      username: m.username,
      global_name: m.global_name,
      nick: m.nick,
      avatar: null,
      guildAvatar: null,
      userAvatar: null,
      bot: false,
    })),
    channels: DEMO_CHANNELS.map(({ weight, ...rest }) => rest),
  };

  const channelMessages = new Map(DEMO_CHANNELS.map((c) => [c.id, []]));
  const totalSpanMs = endDate.getTime() - startDate.getTime();
  const totalMsgs = 4200;

  // Weighted member picker
  const totalMemberWeight = DEMO_MEMBERS.reduce((a, m) => a + m.bias.msgs, 0);
  const pickMember = () => {
    let r = rand() * totalMemberWeight;
    for (const m of DEMO_MEMBERS) {
      r -= m.bias.msgs;
      if (r <= 0) return m;
    }
    return DEMO_MEMBERS[0];
  };

  const pickChannel = () => {
    let r = rand();
    for (const ch of DEMO_CHANNELS) {
      r -= ch.weight;
      if (r <= 0) return ch;
    }
    return DEMO_CHANNELS[0];
  };

  let msgIdCounter = 800000000000000000n;

  for (let i = 0; i < totalMsgs; i++) {
    const member = pickMember();
    const channel = pickChannel();
    const offsetMs = Math.floor(rand() * totalSpanMs);
    const d = new Date(startDate.getTime() + offsetMs);

    // Bias hours realistically (evening/night peak)
    const isNightRoll = rand() < member.bias.night;
    const hour = isNightRoll
      ? Math.floor(rand() * 5) // 0..4
      : Math.min(23, Math.max(8, Math.floor(14 + (rand() + rand() - 1) * 9)));
    d.setUTCHours(hour, Math.floor(rand() * 60), Math.floor(rand() * 60), 0);

    const monthIdx = d.getUTCMonth();
    const isGif = rand() < (channel.name === 'memes-and-gifs' ? member.bias.gif * 2.2 : member.bias.gif);
    const embeds = [];
    let content = SAMPLE_LINES[Math.floor(rand() * SAMPLE_LINES.length)];

    // Add longer text for novelist-biased members
    if (member.bias.words > 15 && rand() < 0.55) {
      content += ' Honestly thinking about how crazy this year has been for the whole server and all the games we played together.';
    }

    if (isGif) {
      // Each month has a clear signature favorite GIF + runner-ups
      const roll = rand();
      let chosenGif;
      if (roll < 0.42) {
        chosenGif = gifAssets[monthIdx % gifAssets.length];
      } else if (roll < 0.68) {
        chosenGif = gifAssets[(monthIdx + 3) % gifAssets.length];
      } else {
        chosenGif = gifAssets[Math.floor(rand() * gifAssets.length)];
      }
      const pageUrl = `https://tenor.com/view/${chosenGif.slug}-${chosenGif.id}`;
      content = pageUrl;
      embeds.push({
        type: 'gifv',
        title: chosenGif.title,
        url: pageUrl,
        provider: 'Tenor',
        thumbnail: { url: chosenGif.dataUri, proxy_url: chosenGif.dataUri },
        video: null,
        image: { url: chosenGif.dataUri, proxy_url: chosenGif.dataUri },
      });
    }

    // Reactions
    const reactions = [];
    const rxRoll = rand();
    if (rxRoll < 0.16) {
      const rxCount = rxRoll < 0.012 ? Math.floor(6 + rand() * 14) : Math.floor(1 + rand() * 4);
      const em = REACTION_POOL[Math.floor(rand() * REACTION_POOL.length)];
      reactions.push({
        count: rxCount,
        emoji: { id: null, name: em, animated: false },
      });
      if (rxCount > 5) {
        reactions.push({
          count: Math.floor(2 + rand() * 5),
          emoji: { id: null, name: REACTION_POOL[Math.floor(rand() * REACTION_POOL.length)], animated: false },
        });
      }
    }

    // Reply / mention interactions
    let referenced_message = null;
    const mentions = [];
    if (rand() < 0.24) {
      const other = DEMO_MEMBERS[Math.floor(rand() * DEMO_MEMBERS.length)];
      if (other.id !== member.id) {
        referenced_message = { id: String(msgIdCounter - 1n), author_id: other.id };
      }
    }
    if (rand() < 0.14) {
      const other = DEMO_MEMBERS[Math.floor(rand() * DEMO_MEMBERS.length)];
      if (other.id !== member.id) {
        mentions.push({ id: other.id, username: other.username, global_name: other.global_name, bot: false });
      }
    }

    const attachments = [];
    if (!isGif && rand() < 0.08) {
      attachments.push({
        id: String(msgIdCounter + 10n),
        filename: 'clip_screenshot.png',
        content_type: 'image/png',
        size: 245000,
        url: '',
        proxy_url: '',
      });
    }

    msgIdCounter += 100n;
    channelMessages.get(channel.id).push({
      id: String(msgIdCounter),
      channel_id: channel.id,
      timestamp: d.toISOString(),
      type: 0,
      content,
      author: {
        id: member.id,
        username: member.username,
        global_name: member.global_name,
        avatar: null,
        bot: false,
      },
      mentions,
      referenced_message,
      reactions,
      attachments,
      embeds,
      sticker_items: [],
    });
  }

  const channelDatasets = DEMO_CHANNELS.map(({ weight, ...ch }) => ({
    channel: ch,
    startDate: meta.startDate,
    endDate: meta.endDate,
    messages: channelMessages.get(ch.id),
  }));

  return { meta, channelDatasets };
}
