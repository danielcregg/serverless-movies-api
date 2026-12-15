// Runs the API on your own machine: npm run dev, then open http://localhost:3000
//
// It copies how Vercel routes requests to the files in api/:
//   /api/movies     -> api/movies/index.js
//   /api/movies/7   -> api/movies/[id].js   (with req.query.id = '7')
// It also serves index.html and the static JSON files such as /api/movies.json.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;

/** Finds the handler file for a path such as /api/movies/7, or returns null. */
function findHandler(pathname) {
  const [api, resource, param, ...rest] = pathname.split('/').filter(Boolean);
  if (api !== 'api' || !resource || rest.length > 0) return null;

  const folder = path.join(ROOT, 'api', resource);
  if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) return null;

  if (param === undefined) {
    return { file: path.join(folder, 'index.js'), query: {} };
  }
  const dynamicFile = fs.readdirSync(folder).find((name) => /^\[\w+\]\.js$/.test(name));
  if (!dynamicFile) return null;
  const paramName = dynamicFile.slice(1, -'].js'.length);
  return { file: path.join(folder, dynamicFile), query: { [paramName]: decodeURIComponent(param) } };
}

/** Serves index.html and api/*.json; everything else is a 404. */
function serveStatic(pathname, res) {
  const file = pathname === '/' ? 'index.html' : pathname.slice(1);
  const allowed = file === 'index.html' || /^api\/[\w-]+\.json$/.test(file);
  const fullPath = path.join(ROOT, file);

  if (!allowed || !fs.existsSync(fullPath)) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: `Nothing found at ${pathname}` }, null, 2));
  }
  const type = file.endsWith('.html') ? 'text/html' : 'application/json';
  res.writeHead(200, { 'Content-Type': `${type}; charset=utf-8`, 'Access-Control-Allow-Origin': '*' });
  res.end(fs.readFileSync(fullPath));
}

function createServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const handler = findHandler(url.pathname);
    if (!handler) {
      return serveStatic(url.pathname, res);
    }
    req.query = { ...Object.fromEntries(url.searchParams), ...handler.query };
    return require(handler.file)(req, res);
  });
}

if (require.main === module) {
  createServer().listen(PORT, () => {
    console.log(`Movies API running at http://localhost:${PORT}`);
    console.log(`Try http://localhost:${PORT}/api/movies`);
  });
}

module.exports = { createServer };
