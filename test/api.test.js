// Run with: npm test
// Starts the local dev server on a free port and checks every endpoint.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../scripts/dev-server');
const movies = require('../api/movies.json');
const genres = require('../api/genres.json');
const boxOffice = require('../api/boxoffice.json');

let server;
let base;

before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://localhost:${server.address().port}`;
});

after(() => server.close());

async function call(method, path, body, headers = { 'Content-Type': 'application/json' }) {
  const options = { method, headers };
  if (body !== undefined) options.body = typeof body === 'string' ? body : JSON.stringify(body);
  const res = await fetch(base + path, options);
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
}

const newMovie = { title: 'Brooklyn', year: 2015, director: 'John Crowley', genres: ['Drama', 'Romance'], rating: 7.5 };

// ---- Movies: reading ----

test('GET /api/movies returns every movie', async () => {
  const res = await call('GET', '/api/movies');
  assert.equal(res.status, 200);
  assert.equal(res.body.length, movies.length);
  assert.deepEqual(Object.keys(res.body[0]), ['id', 'title', 'year', 'genres', 'director', 'rating', 'description']);
});

test('GET /api/movies filters by genre, year, minRating and search', async () => {
  assert.ok((await call('GET', '/api/movies?genre=action')).body.every((m) => m.genres.includes('Action')));
  assert.ok((await call('GET', '/api/movies?year=1994')).body.every((m) => m.year === 1994));
  assert.ok((await call('GET', '/api/movies?minRating=9')).body.every((m) => m.rating >= 9));
  assert.deepEqual((await call('GET', '/api/movies?search=nolan')).body.map((m) => m.id), [3, 6, 9]);
});

test('GET /api/movies sorts with sortBy and order', async () => {
  const ratings = (await call('GET', '/api/movies?sortBy=rating&order=desc')).body.map((m) => m.rating);
  assert.deepEqual(ratings, [...ratings].sort((a, b) => b - a));
  const titles = (await call('GET', '/api/movies?sortBy=title')).body.map((m) => m.title);
  assert.deepEqual(titles, [...titles].sort((a, b) => a.localeCompare(b)));
});

test('GET /api/movies rejects bad query parameters with 400', async () => {
  for (const query of ['year=abc', 'minRating=high', 'sortBy=colour', 'order=up']) {
    const res = await call('GET', `/api/movies?${query}`);
    assert.equal(res.status, 400, query);
    assert.equal(typeof res.body.error, 'string');
  }
});

test('GET /api/movies/:id returns one movie, 404 if missing, 400 if not a number', async () => {
  assert.deepEqual((await call('GET', '/api/movies/3')).body, movies[2]);
  assert.equal((await call('GET', '/api/movies/999')).status, 404);
  assert.equal((await call('GET', '/api/movies/abc')).status, 400);
  assert.equal((await call('GET', '/api/movies/0')).status, 400);
});

// ---- Movies: writing (simulated) ----

test('POST /api/movies returns 201, a new id and a Location header', async () => {
  const res = await call('POST', '/api/movies', newMovie);
  assert.equal(res.status, 201);
  assert.equal(res.body.id, movies.length + 1);
  assert.equal(res.headers.get('location'), `/api/movies/${res.body.id}`);
  assert.equal(res.body.description, '');
});

test('POST /api/movies keeps only known fields and ignores a client id', async () => {
  const res = await call('POST', '/api/movies', { ...newMovie, id: 500, colour: 'blue' });
  assert.equal(res.body.id, movies.length + 1);
  assert.equal(res.body.colour, undefined);
});

test('POST /api/movies rejects missing or wrong fields with 400', async () => {
  const res = await call('POST', '/api/movies', { title: 'Up', year: 'last year' });
  assert.equal(res.status, 400);
  assert.match(res.body.error, /year/);
  assert.match(res.body.error, /director/);
});

test('POST /api/movies needs Content-Type: application/json (415) and valid JSON (400)', async () => {
  assert.equal((await call('POST', '/api/movies', newMovie, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await call('POST', '/api/movies', '{"title": ', { 'Content-Type': 'application/json' })).status, 400);
  assert.equal((await call('POST', '/api/movies', '[1, 2]')).status, 400);
});

test('PUT /api/movies/:id replaces the movie and needs every required field', async () => {
  const res = await call('PUT', '/api/movies/1', newMovie);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { id: 1, ...newMovie, description: '' });
  assert.equal((await call('PUT', '/api/movies/1', { rating: 5 })).status, 400);
  assert.equal((await call('PUT', '/api/movies/999', newMovie)).status, 404);
});

test('PATCH /api/movies/:id changes only the fields sent', async () => {
  const res = await call('PATCH', '/api/movies/1', { rating: 9.9 });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ...movies[0], rating: 9.9 });
  assert.equal((await call('PATCH', '/api/movies/1', {})).status, 400);
  assert.equal((await call('PATCH', '/api/movies/1', { rating: 11 })).status, 400);
});

test('DELETE /api/movies/:id returns 200, or 404 if missing', async () => {
  const res = await call('DELETE', '/api/movies/2');
  assert.equal(res.status, 200);
  assert.equal(res.body.message, 'Movie 2 deleted');
  assert.equal((await call('DELETE', '/api/movies/999')).status, 404);
});

test('writes are simulated: the data never changes', async () => {
  await call('POST', '/api/movies', newMovie);
  await call('PUT', '/api/movies/1', newMovie);
  await call('PATCH', '/api/movies/1', { title: 'Changed' });
  await call('DELETE', '/api/movies/1');
  const res = await call('GET', '/api/movies');
  assert.deepEqual(res.body, movies);
});

// ---- Methods, CORS ----

test('an unsupported method gets 405 with an Allow header', async () => {
  const res = await call('DELETE', '/api/movies');
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET, POST, OPTIONS');
});

test('OPTIONS answers CORS preflight with 204', async () => {
  const res = await fetch(`${base}/api/movies/1`, { method: 'OPTIONS' });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.equal(res.headers.get('access-control-allow-methods'), 'GET, PUT, PATCH, DELETE, OPTIONS');
});

test('HEAD works wherever GET does', async () => {
  const res = await fetch(`${base}/api/movies`, { method: 'HEAD' });
  assert.equal(res.status, 200);
});

// ---- Genres ----

test('genres: list, one, 404, and simulated writes', async () => {
  assert.deepEqual((await call('GET', '/api/genres')).body, genres);
  assert.deepEqual((await call('GET', '/api/genres/1')).body, genres[0]);
  assert.equal((await call('GET', '/api/genres/99')).status, 404);
  const created = await call('POST', '/api/genres', { name: 'Animation' });
  assert.equal(created.status, 201);
  assert.equal(created.body.id, genres.length + 1);
  assert.equal((await call('POST', '/api/genres', {})).status, 400);
  assert.equal((await call('PATCH', '/api/genres/2', { name: 'Melodrama' })).body.name, 'Melodrama');
  assert.equal((await call('DELETE', '/api/genres/2')).status, 200);
  assert.deepEqual((await call('GET', '/api/genres')).body, genres);
});

// ---- Box office ----

test('box office: list with metadata, filters, one film by rank, read-only', async () => {
  const list = await call('GET', '/api/boxoffice');
  assert.equal(list.status, 200);
  assert.equal(list.body.region, 'Ireland');
  assert.deepEqual(list.body.movies.map((m) => m.rank), boxOffice.movies.map((m) => m.rank));

  const first = await call('GET', '/api/boxoffice/1');
  assert.equal(first.body.rank, 1);
  assert.equal((await call('GET', '/api/boxoffice/99')).status, 404);
  assert.equal((await call('POST', '/api/boxoffice', newMovie)).status, 405);
});

test('box office movies share the movie field names', () => {
  for (const movie of boxOffice.movies) {
    for (const field of ['id', 'title', 'year', 'genres', 'director', 'rating', 'description']) {
      assert.ok(field in movie, `box office movie "${movie.title}" is missing ${field}`);
    }
  }
});

// ---- Static files ----

test('the static JSON copies and the docs page are served', async () => {
  assert.deepEqual((await call('GET', '/api/movies.json')).body, movies);
  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
});
