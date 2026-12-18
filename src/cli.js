#!/usr/bin/env node
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { parseCliArgs, getConfig } from './env.js';
import { fetchGuildHistory, getGuildDataDir } from './discord/fetcher.js';
import { analyzeGuildData, loadGuildDataFromDisk } from './analyzer/index.js';
import { buildWrappedHtml } from './builder/buildHtml.js';
import { generateDemoDataset } from './demo/generateDemo.js';

function printHelp() {
  console.log(`
✨ Discord Wrapped CLI

Commands:
  npm start              Fetch server history, analyze, and generate wrapped HTML
  npm run fetch          Only fetch & cache messages from Discord
  npm run build          Re-analyze cached messages and rebuild HTML
  npm run demo           Generate an instant demo Wrapped with sample data
  npm run serve          Serve the generated Wrapped on http://localhost:3456

Options:
  --year <YYYY>          Analyze a specific calendar year (default: rolling past 365 days)
  --days <N>             Rolling window in days (default: 365)
  --guild <ID>           Discord Server (Guild) ID (overrides DISCORD_GUILD_ID)
  --token <TOKEN>        Discord Bot Token (overrides DISCORD_BOT_TOKEN)
  --exclude <ID,ID>      Comma-separated channel IDs to skip
  --include-bots         Include bot messages in stats
  --tz <HOURS>           Timezone offset in hours (e.g. -6 for CST)
  --fresh                Ignore cached channel files and re-fetch from Discord
  --port <PORT>          Port for "serve" command (default: 3456)
`);
}

function startStaticServer(outputDir, port) {
  const indexPath = path.join(outputDir, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error('No generated Wrapped found in output/index.html. Run "npm start" or "npm run demo" first.');
  }

  const server = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    if (reqPath === '/wrapped-data.json') {
      const jsonPath = path.join(outputDir, 'wrapped-data.json');
      if (fs.existsSync(jsonPath)) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        fs.createReadStream(jsonPath).pipe(res);
        return;
      }
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(indexPath).pipe(res);
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`\n🌐 Discord Wrapped is live at: http://localhost:${port}`);
    console.log(`   Press Ctrl+C to stop.\n`);
  });
}

async function main() {
  const cliArgs = parseCliArgs(process.argv.slice(2));
  const cmd = cliArgs._[0] || 'run';

  if (cmd === 'help' || cliArgs.help || cliArgs.h) {
    printHelp();
    return;
  }

  const config = getConfig(cliArgs);
  const outputDir = path.join(process.cwd(), 'output');

  if (cmd === 'demo') {
    console.log('\n🧪 Generating realistic 12-month demo dataset...');
    const demoYear = config.year || new Date().getFullYear();
    const { meta, channelDatasets } = generateDemoDataset(demoYear, config.tzOffsetHours);
    console.log('📊 Analyzing messages, GIFs by month, superlatives & member stats...');
    const wrapped = analyzeGuildData(meta, channelDatasets, config);
    const { htmlPath } = buildWrappedHtml(wrapped, outputDir);
    console.log(`\n🎉 Demo Wrapped built successfully!`);
    console.log(`   📄 Open directly in your browser: ${htmlPath}`);
    console.log(`   🌐 Or run "npm run serve" to preview at http://localhost:${config.port}\n`);
    return;
  }

  if (cmd === 'serve') {
    startStaticServer(outputDir, config.port);
    return;
  }

  if (cmd === 'fetch') {
    await fetchGuildHistory(config);
    return;
  }

  if (cmd === 'build') {
    if (!config.guildId) {
      throw new Error('Missing DISCORD_GUILD_ID. Set it in .env or pass --guild <ID>.');
    }
    const dataDir = getGuildDataDir(config.guildId);
    console.log(`\n📂 Loading cached messages from ${dataDir}...`);
    const { meta, channelDatasets } = loadGuildDataFromDisk(dataDir);
    console.log('📊 Analyzing messages, Most Used GIF by Month, archetypes & leaderboards...');
    const wrapped = analyzeGuildData(meta, channelDatasets, config);
    const { htmlPath } = buildWrappedHtml(wrapped, outputDir);
    console.log(`\n🎉 Wrapped generated!`);
    console.log(`   📄 Standalone shareable file: ${htmlPath}`);
    console.log(`   🌐 Or run "npm run serve" to view at http://localhost:${config.port}\n`);
    return;
  }

  if (cmd === 'run') {
    const { dataDir } = await fetchGuildHistory(config);
    console.log('\n📊 Analyzing messages, Most Used GIF by Month, archetypes & leaderboards...');
    const { meta, channelDatasets } = loadGuildDataFromDisk(dataDir);
    const wrapped = analyzeGuildData(meta, channelDatasets, config);
    const { htmlPath } = buildWrappedHtml(wrapped, outputDir);
    console.log(`\n🎉 Your Discord Wrapped is ready!`);
    console.log(`   📄 Standalone shareable HTML: ${htmlPath}`);
    console.log(`   🌐 Preview locally with: npm run serve\n`);
    return;
  }

  console.error(`Unknown command: "${cmd}"`);
  printHelp();
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(`\n❌ Error: ${err.message}\n`);
  process.exitCode = 1;
});
