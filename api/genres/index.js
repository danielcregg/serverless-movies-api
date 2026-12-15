// GET  /api/genres   list genres
// POST /api/genres   add a genre (practice API: the response is real, but nothing is saved)

const genres = require('../genres.json');
const { endpoint, sendJson, readJsonBody } = require('../../lib/http');
const { validateGenre } = require('../../lib/genres');

module.exports = endpoint({
  GET(req, res) {
    sendJson(res, 200, genres);
  },

  async POST(req, res) {
    const fields = validateGenre(await readJsonBody(req));
    const id = Math.max(0, ...genres.map((g) => g.id)) + 1;
    sendJson(res, 201, { id, ...fields }, { Location: `/api/genres/${id}` });
  },
});
