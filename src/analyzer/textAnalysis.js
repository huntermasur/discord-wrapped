const STOPWORDS = new Set([
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for', 'not',
  'on', 'with', 'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his', 'by', 'from',
  'they', 'we', 'say', 'her', 'she', 'or', 'an', 'will', 'my', 'one', 'all', 'would',
  'there', 'their', 'what', 'so', 'up', 'out', 'if', 'about', 'who', 'get', 'which',
  'go', 'me', 'when', 'make', 'can', 'like', 'time', 'no', 'just', 'him', 'know',
  'take', 'into', 'year', 'your', 'good', 'some', 'could', 'them', 'see', 'other',
  'than', 'then', 'now', 'look', 'only', 'come', 'its', 'over', 'think', 'also',
  'back', 'after', 'use', 'two', 'how', 'our', 'work', 'first', 'well', 'way', 'even',
  'new', 'want', 'because', 'any', 'these', 'give', 'day', 'most', 'us', 'is', 'are',
  'was', 'were', 'been', 'has', 'had', 'did', 'does', 'am', 'im', "i'm", 'dont',
  "don't", 'cant', "can't", 'wont', "won't", 'didnt', "didn't", 'doesnt', "doesn't",
  'thats', "that's", 'its', "it's", 'youre', "you're", 'ive', "i've", 'ill', "i'll",
  'id', "i'd", 'hes', 'shes', 'theyre', 'weve', 'theres', 'heres', 'whats', 'whos',
  'really', 'very', 'much', 'more', 'too', 'still', 'got', 'going', 'gonna', 'wanna',
  'yeah', 'yea', 'yes', 'nah', 'nope', 'okay', 'ok', 'oh', 'uh', 'um', 'ah', 'hey',
  'hi', 'hello', 'here', 'where', 'why', 'should', 'would', 'could', 'being', 'had',
  'having', 'doing', 'made', 'said', 'been', 'will', 'just', 'pretty', 'actually',
  'thing', 'things', 'stuff', 'something', 'anything', 'nothing', 'someone', 'everyone',
  'though', 'tho', 'maybe', 'probably', 'actually', 'literally', 'basically', 'always',
  'never', 'ever', 'right', 'left', 'down', 'off', 'again', 'still', 'already', 'yet',
  'before', 'since', 'while', 'until', 'during', 'through', 'between', 'around', 'every',
  'each', 'both', 'few', 'many', 'same', 'own', 'such', 'let', 'lets', 'put', 'got',
  'getting', 'need', 'needs', 'feel', 'feels', 'trying', 'try', 'sure', 'mean', 'means',
  'http', 'https', 'www', 'com', 'org', 'net', 'tenor', 'giphy', 'discord', 'cdn',
]);

const CUSTOM_EMOJI_REGEX = /<(a?):([a-zA-Z0-9_]+):(\d+)>/g;
const UNICODE_EMOJI_REGEX = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu;
const URL_REGEX = /https?:\/\/[^\s<>()]+/gi;

export function extractEmojisFromContent(content) {
  if (!content) return [];
  const results = [];

  // Custom Discord emojis
  let m;
  CUSTOM_EMOJI_REGEX.lastIndex = 0;
  while ((m = CUSTOM_EMOJI_REGEX.exec(content)) !== null) {
    const animated = m[1] === 'a';
    const name = m[2];
    const id = m[3];
    results.push({
      key: `custom:${id}`,
      name: `:${name}:`,
      isCustom: true,
      url: `https://cdn.discordapp.com/emojis/${id}.${animated ? 'gif' : 'png'}?size=64`,
    });
  }

  // Strip custom emojis before matching unicode emojis
  const withoutCustom = content.replace(CUSTOM_EMOJI_REGEX, ' ');
  const unicodeMatches = withoutCustom.match(UNICODE_EMOJI_REGEX) || [];
  for (const emoji of unicodeMatches) {
    // Filter out bare digits/symbols that occasionally match pictographic ranges
    if (/^[0-9#*]$/.test(emoji)) continue;
    results.push({
      key: `unicode:${emoji}`,
      name: emoji,
      isCustom: false,
      url: null,
    });
  }

  return results;
}

export function cleanTextForWords(content) {
  if (!content) return '';
  return content
    .replace(URL_REGEX, ' ')
    .replace(CUSTOM_EMOJI_REGEX, ' ')
    .replace(/<[@#][!&]?\d+>/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]+`/g, ' ');
}

export function tokenizeWords(content) {
  const cleaned = cleanTextForWords(content).toLowerCase();
  const rawTokens = cleaned.match(/[a-z][a-z']{1,24}/g) || [];
  const allWords = [];
  const meaningfulWords = [];

  for (let w of rawTokens) {
    w = w.replace(/^'+|'+$/g, '');
    if (w.length < 2) continue;
    allWords.push(w);
    if (w.length >= 3 && !STOPWORDS.has(w)) {
      meaningfulWords.push(w);
    }
  }

  return { allWords, meaningfulWords };
}

export function extractBigrams(meaningfulWords) {
  const bigrams = [];
  for (let i = 0; i < meaningfulWords.length - 1; i++) {
    const a = meaningfulWords[i];
    const b = meaningfulWords[i + 1];
    if (a === b) continue;
    bigrams.push(`${a} ${b}`);
  }
  return bigrams;
}

export function isShoutyMessage(content) {
  if (!content) return false;
  const cleaned = cleanTextForWords(content).replace(/[^a-zA-Z]/g, '');
  if (cleaned.length < 6) return false;
  let upper = 0;
  for (let i = 0; i < cleaned.length; i++) {
    const code = cleaned.charCodeAt(i);
    if (code >= 65 && code <= 90) upper++;
  }
  return upper / cleaned.length >= 0.85;
}

export function countLinks(content) {
  if (!content) return 0;
  return (content.match(URL_REGEX) || []).length;
}
