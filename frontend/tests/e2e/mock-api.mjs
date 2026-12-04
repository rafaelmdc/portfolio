// Stand-in for the Django content API, used by the Playwright web server.
// Serves fixtures/<set>/ at the Django paths; POST /__fixture {"set": "..."}
// switches the active set.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.MOCK_PORT ?? 3101);
let active = 'default';
const SETS = ['default', 'empty', 'edge'];

const load = (name) => JSON.parse(readFileSync(join(here, 'fixtures', active, `${name}.json`), 'utf8'));
const json = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

const PAGE_TYPES = { 'cms.BlogPage': 'blog', 'cms.PortfolioProjectPage': 'projects' };

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://mock');

  if (req.method === 'POST' && url.pathname === '/__fixture') {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try {
        const { set } = JSON.parse(raw);
        if (!SETS.includes(set)) throw new Error('unknown fixture set');
        readFileSync(join(here, 'fixtures', set, 'site.json'));
        active = set;
        json(res, 200, { set });
      } catch {
        json(res, 400, { error: 'unknown fixture set' });
      }
    });
    return;
  }

  // Mirror Django's APPEND_SLASH: a bare API path 301s to the slashed one.
  if (url.pathname.startsWith('/api/') && !url.pathname.endsWith('/')) {
    res.writeHead(301, { location: `${url.pathname}/${url.search}` });
    return res.end();
  }

  if (url.pathname === '/api/v2/site/') return json(res, 200, load('site'));

  // Fixture images: /media/fixtures/<file> from fixtures/images/.
  const media = /^\/media\/fixtures\/([\w.-]+)$/.exec(url.pathname);
  if (media) {
    try {
      const body = readFileSync(join(here, 'fixtures', 'images', media[1]));
      const type = media[1].endsWith('.png') ? 'image/png' : 'image/jpeg';
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
      return res.end(body);
    } catch {
      return json(res, 404, { detail: 'not found' });
    }
  }

  if (url.pathname === '/api/v2/pages/') {
    const file = PAGE_TYPES[url.searchParams.get('type') ?? ''];
    if (!file) return json(res, 400, { error: 'unsupported type' });
    let items = load(file);
    const slug = url.searchParams.get('slug');
    if (slug) items = items.filter((p) => p.meta.slug === slug);
    return json(res, 200, { meta: { total_count: items.length }, items });
  }

  json(res, 404, { detail: 'not found' });
}).listen(port, '127.0.0.1', () => console.log(`mock api on ${port}`));
