// GET /api/boxoffice/:rank   one film by its chart position, e.g. /api/boxoffice/1 for number one

const boxOffice = require('../boxoffice.json');
const { endpoint, sendJson, pathParam, parseId, HttpError } = require('../../lib/http');

module.exports = endpoint({
  GET(req, res) {
    const rank = parseId(pathParam(req, 'rank'), 'Rank');
    const movie = boxOffice.movies.find((m) => m.rank === rank);
    if (!movie) {
      throw new HttpError(404, `No film at rank ${rank}. Ranks go from 1 to ${boxOffice.movies.length}`);
    }
    sendJson(res, 200, movie);
  },
});
