import fs from 'node:fs';
import path from 'node:path';

export function loadDotEnv(cwd = process.cwd()) {
  const envPath = path.join(cwd, '.env');
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;

    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

export function parseCliArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const eq = token.indexOf('=');
      if (eq !== -1) {
        args[token.slice(2, eq)] = token.slice(eq + 1);
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith('--')) {
          args[key] = next;
          i++;
        } else {
          args[key] = true;
        }
      }
    } else {
      args._.push(token);
    }
  }
  return args;
}

export function getConfig(cliArgs = {}) {
  loadDotEnv();

  const token = cliArgs.token || process.env.DISCORD_BOT_TOKEN || '';
  const guildId = cliArgs.guild || process.env.DISCORD_GUILD_ID || '';

  const yearRaw = cliArgs.year ?? process.env.WRAPPED_YEAR ?? '';
  const year = yearRaw ? Number(yearRaw) : null;
  const days = cliArgs.days ? Number(cliArgs.days) : 365;

  const tzRaw = cliArgs.tz ?? process.env.TIMEZONE_OFFSET ?? '';
  const tzOffsetHours =
    tzRaw !== '' && !Number.isNaN(Number(tzRaw))
      ? Number(tzRaw)
      : -new Date().getTimezoneOffset() / 60;

  const now = new Date();
  let startDate;
  let endDate;
  let rangeLabel;

  if (year && Number.isInteger(year)) {
    const offsetMs = tzOffsetHours * 3600 * 1000;
    startDate = new Date(Date.UTC(year, 0, 1, 0, 0, 0) - offsetMs);
    const endOfYear = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999) - offsetMs);
    endDate = endOfYear > now ? now : endOfYear;
    rangeLabel = String(year);
  } else {
    endDate = now;
    startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    // Align to start of that day in UTC for cleaner month boundaries
    startDate.setUTCHours(0, 0, 0, 0);
    rangeLabel = `Past ${days} Days`;
  }

  const excludeRaw = cliArgs.exclude ?? process.env.EXCLUDE_CHANNEL_IDS ?? '';
  const excludeChannelIds = new Set(
    String(excludeRaw)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const includeBots =
    cliArgs['include-bots'] === true ||
    String(cliArgs['include-bots'] ?? process.env.INCLUDE_BOTS ?? 'false').toLowerCase() === 'true';

  return {
    token,
    guildId,
    year,
    days,
    startDate,
    endDate,
    rangeLabel,
    excludeChannelIds,
    includeBots,
    tzOffsetHours,
    fresh: Boolean(cliArgs.fresh),
    port: cliArgs.port ? Number(cliArgs.port) : 3456,
  };
}
