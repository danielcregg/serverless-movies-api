// Validation for genres sent by a client.

const { HttpError } = require('./http');

/**
 * Returns a clean copy of the genre with only known fields.
 * With { partial: true } (PATCH) only the fields that were sent are checked.
 */
function validateGenre(body, { partial = false } = {}) {
  const errors = [];
  const genre = {};

  if (body.name !== undefined || !partial) {
    if (typeof body.name !== 'string' || body.name.trim() === '') errors.push('name is required and must be text');
    else genre.name = body.name.trim();
  }
  if (body.description !== undefined) {
    if (typeof body.description !== 'string') errors.push('description must be text');
    else genre.description = body.description;
  } else if (!partial) {
    genre.description = '';
  }

  if (errors.length > 0) {
    throw new HttpError(400, errors.join('; '));
  }
  if (partial && Object.keys(genre).length === 0) {
    throw new HttpError(400, 'Send at least one field to change: name or description');
  }
  return genre;
}

module.exports = { validateGenre };
