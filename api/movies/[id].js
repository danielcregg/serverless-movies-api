// GET    /api/movies/:id   one movie
// PUT    /api/movies/:id   replace a movie (send every required field)
// PATCH  /api/movies/:id   change some fields of a movie
// DELETE /api/movies/:id   delete a movie
// Practice API: PUT, PATCH and DELETE return real responses, but nothing is saved.

const movies = require('../movies.json');
const { endpoint, sendJson, pathParam, parseId, readJsonBody, HttpError } = require('../../lib/http');
const { validateMovie } = require('../../lib/movies');

function findMovie(req) {
  const id = parseId(pathParam(req, 'id'), 'Movie ID');
  const movie = movies.find((m) => m.id === id);
  if (!movie) {
    throw new HttpError(404, `Movie ${id} not found`);
  }
  return movie;
}

module.exports = endpoint({
  GET(req, res) {
    sendJson(res, 200, findMovie(req));
  },

  async PUT(req, res) {
    const movie = findMovie(req);
    const fields = validateMovie(await readJsonBody(req));
    sendJson(res, 200, { id: movie.id, ...fields });
  },

  async PATCH(req, res) {
    const movie = findMovie(req);
    const changes = validateMovie(await readJsonBody(req), { partial: true });
    sendJson(res, 200, { ...movie, ...changes });
  },

  DELETE(req, res) {
    const movie = findMovie(req);
    sendJson(res, 200, { message: `Movie ${movie.id} deleted` });
  },
});
