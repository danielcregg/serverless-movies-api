// Fetches the 10 most popular films showing in Irish cinemas from TMDB
// and writes them to api/boxoffice.json.
//
// GitHub Actions runs this every Monday (.github/workflows/update-boxoffice.yml).
// To run it yourself: TMDB_API_KEY=your-key npm run update-boxoffice
// Get a free key at https://www.themoviedb.org/settings/api

const fs = require('node:fs');
const path = require('node:path');

const API_KEY = process.env.TMDB_API_KEY;
const REGION = 'IE';
const OUTPUT_FILE = path.join(__dirname, '..', 'api', 'boxoffice.json');

/** Calls the TMDB API. The key is never printed, even in error messages. */
async function tmdb(endpoint, params = {}) {
  const url = new URL(`https://api.themoviedb.org/3${endpoint}`);
  url.search = new URLSearchParams({ api_key: API_KEY, language: 'en-US', ...params });
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`TMDB ${endpoint} returned ${res.status} ${res.statusText}`);
  }
  return res.json();
}

const round1 = (n) => Math.round(n * 10) / 10;

async function main() {
  if (!API_KEY) {
    throw new Error('Set the TMDB_API_KEY environment variable first');
  }

  // Films currently showing in Irish cinemas, most popular first.
  const nowPlaying = await tmdb('/movie/now_playing', { region: REGION, page: 1 });
  const top10 = nowPlaying.results
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 10);
  if (top10.length === 0) {
    throw new Error('TMDB returned no films');
  }

  const movies = await Promise.all(top10.map(async (film, index) => {
    const details = await tmdb(`/movie/${film.id}`, { append_to_response: 'credits' });
    const director = details.credits.crew.find((person) => person.job === 'Director');
    return {
      rank: index + 1,
      id: film.id,
      title: film.title,
      year: film.release_date ? Number(film.release_date.slice(0, 4)) : null,
      releaseDate: film.release_date || null,
      genres: details.genres.map((g) => g.name),
      director: director ? director.name : 'Unknown',
      rating: round1(film.vote_average),
      voteCount: film.vote_count,
      popularity: round1(film.popularity),
      runtime: details.runtime || null,
      description: film.overview,
      posterUrl: film.poster_path ? `https://image.tmdb.org/t/p/w500${film.poster_path}` : null,
    };
  }));

  const data = {
    lastUpdated: new Date().toISOString(),
    region: 'Ireland',
    source: 'The Movie Database (TMDB)',
    movies,
  };
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(data, null, 2) + '\n');

  console.log(`Updated ${path.relative(process.cwd(), OUTPUT_FILE)} at ${data.lastUpdated}`);
  movies.slice(0, 3).forEach((m) => console.log(`${m.rank}. ${m.title} (${m.year}), rating ${m.rating}`));
}

main().catch((err) => {
  console.error(`Box office update failed: ${err.message}`);
  process.exit(1);
});
