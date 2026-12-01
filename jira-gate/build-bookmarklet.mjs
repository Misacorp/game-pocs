import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(dir, 'gate.js'), 'utf8')
  .split('\n')
  .map((l) => l.replace(/\s+\/\/ .*$/, '').trim())
  .filter(Boolean)
  .join('\n');
const href = 'javascript:' + encodeURIComponent(src);
writeFileSync(join(dir, 'bookmarklet.txt'), href + '\n');
writeFileSync(
  join(dir, 'install.html'),
  `<!doctype html><meta charset="utf-8"><title>Jira Gate</title>
<style>body{font:14px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#172B4D;display:grid;place-items:center;height:100vh;margin:0}
a{background:#0C66E4;color:#fff;padding:8px 14px;border-radius:3px;text-decoration:none;font-weight:500}</style>
<a href="${href.replace(/"/g, '&quot;')}">Jira</a>\n`
);
console.log(`bookmarklet: ${href.length} chars`);
