// LOCAL DEVELOPMENT SERVER (never deployed). Serves the dashboard and routes /api/fashion-ai to the same handler as Vercel.
// Default AI provider here is the Claude Code CLI (your own Claude subscription, on this computer only):
//   cd fashion-returns && node tools/local-dev.mjs
// To try Groq locally instead: AI_PROVIDER=groq GROQ_API_KEY=... node tools/local-dev.mjs. Port: PORT or 4320.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const aiHandler = require('../api/fashion-ai.js');
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon'};
process.env.AI_PROVIDER ??= 'claude-cli';
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/api/fashion-ai') return aiHandler(req, res);
  if (path.startsWith('/api/')) { res.statusCode = 501; return res.end(JSON.stringify({state: 'local_only', message: 'Only the AI endpoint runs locally.'})); }
  const file = normalize(join(root, path === '/' ? 'index.html' : path));
  if (!file.startsWith(root) || /\/(server-lib|api|tests|tools)\//.test(file)) { res.statusCode = 404; return res.end('Not found'); }
  try { const body = await readFile(file); res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream'); res.end(body); }
  catch { res.statusCode = 404; res.end('Not found'); }
}).listen(Number(process.env.PORT) || 4320, '127.0.0.1', () => console.log(`Local dashboard + AI (${process.env.AI_PROVIDER}) on http://localhost:${process.env.PORT || 4320}`));
