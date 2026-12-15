// GET  /api/movies   list movies (filter with ?genre= &year= &minRating= &search=, sort with ?sortBy= &order=)
// POST /api/movies   add a movie (practice API: the response is real, but nothing is saved)

const movies = require('../movies.json');
const { endpoint, sendJson, queryParams, readJsonBody } = require('../../lib/http');
const { validateMovie, filterAndSort } = require('../../lib/movies');

module.exports = endpoint({
  GET(req, res) {
    const result = filterAndSort(movies, queryParams(req), {
      sortFields: ['id', 'title', 'year', 'rating', 'director'],
      defaultSort: 'id',
    });
    sendJson(res, 200, result);
  },

  async POST(req, res) {
    const fields = validateMovie(await readJsonBody(req));
    const id = Math.max(0, ...movies.map((m) => m.id)) + 1;
    sendJson(res, 201, { id, ...fields }, { Location: `/api/movies/${id}` });
  },
});
