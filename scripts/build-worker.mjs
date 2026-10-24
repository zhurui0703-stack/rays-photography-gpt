import { readFile, readdir, mkdir, writeFile, cp } from 'node:fs/promises';
import path from 'node:path';
// Keep the original Vite SPA. Embed its small compiled assets in a single Worker ESM.
// No framework rewrite, external asset binding, runtime photo data or secrets.
const assets = {};
async function collect(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await collect(file);
    else {
      const url = '/' + path.relative('dist', file).split(path.sep).join('/');
      const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript; charset=utf-8' : file.endsWith('.css') ? 'text/css; charset=utf-8' : 'application/octet-stream';
      assets[url] = { body: (await readFile(file)).toString('base64'), type };
    }
  }
}
await collect('dist');
const server = await readFile('server/ai.js', 'utf8');
const worker = `${server}\nconst assets = ${JSON.stringify(assets)};\nexport default { async fetch(request, env) {
  const pathname = new URL(request.url).pathname;
  if (pathname.startsWith('/api/')) return handleAI(request, env);
  if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', {status:405});
  const asset = assets[pathname === '/' ? '/index.html' : pathname];
  if (!asset) return new Response('Not found', {status:404});
  return new Response(request.method === 'HEAD' ? null : Uint8Array.from(atob(asset.body), c => c.charCodeAt(0)), { headers: {
    'Content-Type':asset.type, 'Cache-Control': pathname.startsWith('/assets/') ? 'private, max-age=31536000, immutable' : 'no-store',
    'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'same-origin'
  }});
}};\n`;
await mkdir('dist/server', { recursive: true });
await mkdir('dist/.openai', { recursive: true });
await writeFile('dist/server/index.js', worker);
await cp('.openai/hosting.json', 'dist/.openai/hosting.json');
const { default: module } = await import(`data:text/javascript;base64,${Buffer.from(worker).toString('base64')}`);
if (typeof module.fetch !== 'function') throw new Error('Missing Worker fetch export');
const response = await module.fetch(new Request('https://example.test/'), {});
if (response.status !== 200 || !(await response.text()).includes('root')) throw new Error('Missing SPA');
console.log('Validated SPA + API Worker artifact');
