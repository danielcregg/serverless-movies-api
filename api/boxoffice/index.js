// GET /api/boxoffice   the 10 most popular films showing in Irish cinemas this week
// Filter with ?genre= &year= &minRating= &search=, sort with ?sortBy= &order=
// Read-only. The data is refreshed every Monday by .github/workflows/update-boxoffice.yml

const boxOffice = require('../boxoffice.json');
const { endpoint, sendJson, queryParams } = require('../../lib/http');
const { filterAndSort } = require('../../lib/movies');

module.exports = endpoint({
  GET(req, res) {
    const movies = filterAndSort(boxOffice.movies, queryParams(req), {
      sortFields: ['rank', 'title', 'year', 'rating', 'popularity'],
      defaultSort: 'rank',
    });
    sendJson(res, 200, { ...boxOffice, movies });
  },
});
