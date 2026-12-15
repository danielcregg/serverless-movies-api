// Small helpers shared by every endpoint.
// They only use plain Node.js APIs, so the same handlers run on Vercel
// and in the local dev server (scripts/dev-server.js).

/** An error that becomes a JSON error response, e.g. 404 {"error": "Movie 99 not found"}. */
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Sends `data` as pretty-printed JSON so it is easy to read in a terminal. */
function sendJson(res, status, data, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  for (const [name, value] of Object.entries(headers)) {
    res.setHeader(name, value);
  }
  res.end(JSON.stringify(data, null, 2));
}

/**
 * Builds a request handler from one function per HTTP method:
 *
 *   module.exports = endpoint({ GET: listMovies, POST: createMovie });
 *
 * It adds CORS headers, answers OPTIONS (preflight) and HEAD requests,
 * returns 405 with an Allow header for any other method, and turns
 * thrown errors into JSON error responses.
 */
function endpoint(handlers) {
  const allowed = [...Object.keys(handlers), 'OPTIONS'].join(', ');

  return async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', allowed);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      return res.end();
    }

    const method = req.method === 'HEAD' ? 'GET' : req.method;
    const handler = handlers[method];
    if (!handler) {
      return sendJson(res, 405,
        { error: `Method ${req.method} is not allowed here. Use one of: ${allowed}` },
        { Allow: allowed });
    }

    try {
      await handler(req, res);
    } catch (err) {
      if (err instanceof HttpError) {
        return sendJson(res, err.status, { error: err.message });
      }
      console.error(err);
      return sendJson(res, 500, { error: 'Internal server error' });
    }
  };
}

/** The query string of the request, e.g. ?genre=Drama&sortBy=year */
function queryParams(req) {
  return new URL(req.url, 'http://localhost').searchParams;
}

/**
 * Reads a path parameter such as the 7 in /api/movies/7.
 * Vercel puts it in req.query (named after the [id].js file);
 * otherwise we take the last segment of the path.
 */
function pathParam(req, name) {
  if (req.query && req.query[name] !== undefined) {
    return String(req.query[name]);
  }
  const segments = new URL(req.url, 'http://localhost').pathname.split('/').filter(Boolean);
  return decodeURIComponent(segments.pop() || '');
}

/** Parses a path ID and rejects anything that is not a positive whole number. */
function parseId(value, label) {
  if (!/^[1-9][0-9]*$/.test(value)) {
    throw new HttpError(400, `${label} must be a positive whole number, but got "${value}"`);
  }
  return Number(value);
}

/**
 * Reads the request body as a JSON object.
 * Requires the header Content-Type: application/json (415 otherwise).
 */
async function readJsonBody(req) {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    throw new HttpError(415, 'Send the body as JSON with the header Content-Type: application/json');
  }

  let body;
  try {
    // Vercel has already parsed JSON bodies into req.body; elsewhere read the raw stream.
    body = 'body' in req ? req.body : JSON.parse(await readStream(req));
  } catch {
    throw new HttpError(400, 'The request body is not valid JSON');
  }

  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'The request body must be a JSON object, e.g. {"title": "Up"}');
  }
  return body;
}

async function readStream(req) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
  }
  return text;
}

module.exports = { HttpError, sendJson, endpoint, queryParams, pathParam, parseId, readJsonBody };
