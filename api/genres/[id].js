// GET    /api/genres/:id   one genre
// PUT    /api/genres/:id   replace a genre
// PATCH  /api/genres/:id   change some fields of a genre
// DELETE /api/genres/:id   delete a genre
// Practice API: PUT, PATCH and DELETE return real responses, but nothing is saved.

const genres = require('../genres.json');
const { endpoint, sendJson, pathParam, parseId, readJsonBody, HttpError } = require('../../lib/http');
const { validateGenre } = require('../../lib/genres');

function findGenre(req) {
  const id = parseId(pathParam(req, 'id'), 'Genre ID');
  const genre = genres.find((g) => g.id === id);
  if (!genre) {
    throw new HttpError(404, `Genre ${id} not found`);
  }
  return genre;
}

module.exports = endpoint({
  GET(req, res) {
    sendJson(res, 200, findGenre(req));
  },

  async PUT(req, res) {
    const genre = findGenre(req);
    const fields = validateGenre(await readJsonBody(req));
    sendJson(res, 200, { id: genre.id, ...fields });
  },

  async PATCH(req, res) {
    const genre = findGenre(req);
    const changes = validateGenre(await readJsonBody(req), { partial: true });
    sendJson(res, 200, { ...genre, ...changes });
  },

  DELETE(req, res) {
    const genre = findGenre(req);
    sendJson(res, 200, { message: `Genre ${genre.id} deleted` });
  },
});
