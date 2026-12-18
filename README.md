# Discord Wrapped

A zero-dependency Node.js tool that scans **all accessible channels & threads** in your Discord server over the past year and generates a **Spotify Wrapped / YearInLoL-style interactive web experience** — complete with a **Most Used GIF by Month** showcase, **Server-wide + Individual Member switcher**, Community Superlatives, Activity Heatmaps, Hall of Fame, and Dynamic Duos.

The output is a **single self-contained HTML file** (`output/discord-wrapped-<server>.html`) that you can open directly in any browser or share with your friends!

---

## Quick Preview (Demo Mode)

Try the full interactive Wrapped right now without needing a bot token:

```bash
npm run demo
```

Then open `output/index.html` in your browser, or run:

```bash
npm run serve
```

and visit `http://localhost:3456`.

---

## Setup for Your Real Discord Server

### 1. Create a Discord Bot (2 minutes)
1. Go to the [Discord Developer Portal](https://discord.com/developers/applications) and click **New Application**.
2. Open the **Bot** tab in the left sidebar:
   - Click **Reset Token** and copy your Bot Token.
   - Scroll down to **Privileged Gateway Intents** and enable:
     - **MESSAGE CONTENT INTENT** *(required to read message text & GIFs)*
     - **SERVER MEMBERS INTENT** *(recommended for server nicknames & avatars)*
   - Click **Save Changes**.

### 2. Invite the Bot to Your Server (Read-Only)
1. Go to **OAuth2 → URL Generator**.
2. Under **Scopes**, check `bot`.
3. Under **Bot Permissions**, check:
   - `View Channels`
   - `Read Message History`
4. Open the generated URL in your browser and invite the bot to your server.

### 3. Get Your Server ID
1. In Discord, open **User Settings → Advanced → Enable Developer Mode**.
2. Right-click your server icon on the left sidebar and click **Copy Server ID**.

### 4. Configure `.env`
Copy `.env.example` to `.env` and fill in your values:

```env
DISCORD_BOT_TOKEN=your_bot_token_here
DISCORD_GUILD_ID=your_server_id_here
```

### 5. Run Discord Wrapped!
```bash
npm start
```

This will:
1. Scan all text channels, announcement channels, voice-channel text chats, forum posts, and active + archived threads across the past 365 days (rate-limit safe and cached per channel in `data/`).
2. Analyze messages, GIFs by month, emojis, words, catchphrases, superlatives, archetypes, social duos, and hall-of-fame messages.
3. Build a standalone interactive HTML file in `output/`.

---

## Useful Commands & Flags

| Command | Description |
| --- | --- |
| `npm start` | Fetch history from Discord, analyze, and generate HTML |
| `npm run fetch` | Only fetch & cache messages from Discord |
| `npm run build` | Re-analyze cached messages & rebuild HTML instantly |
| `npm run demo` | Generate a realistic 12-month demo Wrapped |
| `npm run serve` | Preview `output/index.html` on `http://localhost:3456` |

### Optional CLI Flags
- `--year 2026` — Analyze a specific calendar year instead of the rolling past 365 days
- `--days 180` — Custom rolling window in days
- `--fresh` — Ignore cached channel files and re-fetch everything
- `--exclude 123456,789012` — Skip specific channel IDs (e.g. bot-spam or mod logs)
- `--include-bots` — Include bot messages in stats
- `--tz -6` — Override timezone offset in hours for peak hour & heatmaps

---

## Deploy with GitHub Actions & GitHub Pages

This repo includes [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) to automatically build and host your Wrapped on GitHub Pages.

1. **Push this repo to GitHub** (`.env`, `data/`, and `output/` are gitignored so your token and raw message cache are never committed).
2. **Enable GitHub Pages**:
   - In your GitHub repo, go to **Settings → Pages**.
   - Under **Build and deployment → Source**, select **GitHub Actions**.
3. **Add your Bot Secrets** (so GitHub Actions can fetch your server directly):
   - Go to **Settings → Secrets and variables → Actions → New repository secret**.
   - Add `DISCORD_BOT_TOKEN` and `DISCORD_GUILD_ID`.
   - *(Optional)* Under the **Variables** tab, you can also set `WRAPPED_YEAR`, `TIMEZONE_OFFSET`, or `EXCLUDE_CHANNEL_IDS`.
4. **Run the workflow**:
   - Go to the **Actions** tab → **Deploy Discord Wrapped to GitHub Pages** → **Run workflow** (you can customize `year`, `days`, and `tz` on each run).
   - Once complete, your live URL will appear in the workflow summary and under **Settings → Pages**.

> **Alternative (Static Deploy):** If you prefer not to store a bot token in GitHub Secrets, you can copy your locally generated `output/index.html` to `site/index.html`, commit it, and push — the workflow will automatically deploy `site/index.html` instead.
> **Privacy Note:** Public GitHub repositories publish public GitHub Pages sites (anyone with the link can view the Wrapped).

