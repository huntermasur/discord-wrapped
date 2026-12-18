import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_DIR = path.resolve(__dirname, '../../web');

export function buildWrappedHtml(wrappedData, outputDir = path.join(process.cwd(), 'output')) {
  fs.mkdirSync(outputDir, { recursive: true });

  const template = fs.readFileSync(path.join(WEB_DIR, 'template.html'), 'utf8');
  const styles = fs.readFileSync(path.join(WEB_DIR, 'styles.css'), 'utf8');
  const script = fs.readFileSync(path.join(WEB_DIR, 'app.js'), 'utf8');

  const safeJson = JSON.stringify(wrappedData)
    .replace(/<\/script/gi, '<\\/script')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  const title = `${wrappedData.meta.guild.name} — Discord Wrapped (${wrappedData.meta.rangeLabel})`;

  const html = template
    .replace('<!--TITLE-->', escapeHtmlAttr(title))
    .replace('/*__STYLES__*/', styles)
    .replace('/*__WRAPPED_DATA__*/', `window.__WRAPPED_DATA__ = ${safeJson};`)
    .replace('/*__APP_SCRIPT__*/', script);

  const safeSlug = wrappedData.meta.guild.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'server';

  const htmlPath = path.join(outputDir, `discord-wrapped-${safeSlug}.html`);
  const latestPath = path.join(outputDir, 'index.html');
  const jsonPath = path.join(outputDir, 'wrapped-data.json');

  fs.writeFileSync(htmlPath, html, 'utf8');
  fs.writeFileSync(latestPath, html, 'utf8');
  fs.writeFileSync(jsonPath, JSON.stringify(wrappedData, null, 2), 'utf8');

  return { htmlPath, latestPath, jsonPath };
}

function escapeHtmlAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
