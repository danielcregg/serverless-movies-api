// Validation, filtering and sorting for movies.
// Used by /api/movies and /api/boxoffice, which share the same movie fields.

const { HttpError } = require('./http');

const MIN_YEAR = 1888; // the oldest surviving film

/**
 * Checks a movie sent by a client and returns a clean copy with only known fields,
 * in the same order as the stored movies (title, year, genres, director, rating, description).
 * With { partial: true } (PATCH) only the fields that were sent are checked.
 */
function validateMovie(body, { partial = false } = {}) {
  const errors = [];
  const movie = {};
  const has = (field) => body[field] !== undefined;

  if (has('title') || !partial) {
    if (typeof body.title !== 'string' || body.title.trim() === '') errors.push('title is required and must be text');
    else movie.title = body.title.trim();
  }
  if (has('year') || !partial) {
    if (!Number.isInteger(body.year) || body.year < MIN_YEAR || body.year > 2100) errors.push(`year is required and must be a whole number from ${MIN_YEAR} to 2100`);
    else movie.year = body.year;
  }
  if (has('genres')) {
    if (!Array.isArray(body.genres) || !body.genres.every((g) => typeof g === 'string' && g.trim() !== '')) errors.push('genres must be a list of text, e.g. ["Drama"]');
    else movie.genres = body.genres.map((g) => g.trim());
  } else if (!partial) {
    movie.genres = [];
  }
  if (has('director') || !partial) {
    if (typeof body.director !== 'string' || body.director.trim() === '') errors.push('director is required and must be text');
    else movie.director = body.director.trim();
  }
  if (has('rating')) {
    if (typeof body.rating !== 'number' || body.rating < 0 || body.rating > 10) errors.push('rating must be a number from 0 to 10');
    else movie.rating = body.rating;
  } else if (!partial) {
    movie.rating = 0;
  }
  if (has('description')) {
    if (typeof body.description !== 'string') errors.push('description must be text');
    else movie.description = body.description;
  } else if (!partial) {
    movie.description = '';
  }

  if (errors.length > 0) {
    throw new HttpError(400, errors.join('; '));
  }
  if (partial && Object.keys(movie).length === 0) {
    throw new HttpError(400, 'Send at least one field to change: title, year, director, genres, rating or description');
  }
  return movie;
}

/**
 * Applies the query parameters genre, year, minRating, search, sortBy and order
 * to a list of movies. Returns a new array; the original list is never changed.
 */
function filterAndSort(movies, params, { sortFields, defaultSort }) {
  let result = movies;

  const genre = params.get('genre');
  if (genre) {
    result = result.filter((m) => m.genres.some((g) => g.toLowerCase() === genre.toLowerCase()));
  }

  const year = params.get('year');
  if (year !== null) {
    if (!/^[0-9]+$/.test(year)) throw new HttpError(400, `year must be a whole number, but got "${year}"`);
    result = result.filter((m) => m.year === Number(year));
  }

  const minRating = params.get('minRating');
  if (minRating !== null) {
    const value = Number(minRating);
    if (minRating.trim() === '' || Number.isNaN(value)) throw new HttpError(400, `minRating must be a number, but got "${minRating}"`);
    result = result.filter((m) => m.rating >= value);
  }

  const search = params.get('search');
  if (search) {
    const text = search.toLowerCase();
    result = result.filter((m) =>
      [m.title, m.director, m.description].some((field) => String(field).toLowerCase().includes(text)));
  }

  const sortBy = params.get('sortBy') || defaultSort;
  if (!sortFields.includes(sortBy)) {
    throw new HttpError(400, `sortBy must be one of: ${sortFields.join(', ')}`);
  }
  const order = params.get('order') || 'asc';
  if (order !== 'asc' && order !== 'desc') {
    throw new HttpError(400, 'order must be asc or desc');
  }

  const direction = order === 'desc' ? -1 : 1;
  return [...result].sort((a, b) => direction * compare(a[sortBy], b[sortBy]));
}

function compare(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1; // missing values go last
  if (b === null || b === undefined) return -1;
  if (typeof a === 'string') return a.localeCompare(b, 'en', { sensitivity: 'base' });
  return a - b;
}

module.exports = { validateMovie, filterAndSort };
