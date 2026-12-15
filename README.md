# Serverless Movies API

A free REST API for practising HTTP requests and JSON. No sign-up, no API key and no rate limit.

**Base URL:** https://serverless-movies-api.vercel.app

```bash
curl https://serverless-movies-api.vercel.app/api/movies/1
```

```json
{
  "id": 1,
  "title": "The Shawshank Redemption",
  "year": 1994,
  "genres": ["Drama"],
  "director": "Frank Darabont",
  "rating": 9.3,
  "description": "A banker serving a life sentence for a murder he did not commit forms a lasting friendship with a fellow prisoner while quietly planning his future."
}
```

> **Practice API: changes are not saved.** `POST`, `PUT`, `PATCH` and `DELETE` check your request and send back exactly the response a real API would (status code, headers and JSON), but the data never changes. Every user always sees the same 10 movies, so you can't break anything for anyone else.

## Endpoints

| Method | Path | What it does | Success |
|---|---|---|---|
| `GET` | `/api/movies` | List all movies (filter and sort with the query parameters below) | `200` |
| `GET` | `/api/movies/{id}` | Get one movie | `200` |
| `POST` | `/api/movies` | Add a movie | `201` + `Location` header |
| `PUT` | `/api/movies/{id}` | Replace a movie (send every required field) | `200` |
| `PATCH` | `/api/movies/{id}` | Change some fields of a movie | `200` |
| `DELETE` | `/api/movies/{id}` | Delete a movie | `200` |
| `GET` | `/api/genres` | List all genres | `200` |
| `GET` | `/api/genres/{id}` | Get one genre (`POST`, `PUT`, `PATCH` and `DELETE` work as for movies) | `200` |
| `GET` | `/api/boxoffice` | The 10 most popular films showing in Irish cinemas this week | `200` |
| `GET` | `/api/boxoffice/{rank}` | One film by chart position, e.g. `/api/boxoffice/1` | `200` |

### Query parameters

`/api/movies` and `/api/boxoffice` accept these, in any combination:

| Parameter | Example | Meaning |
|---|---|---|
| `genre` | `?genre=Drama` | Only movies with this genre (not case sensitive) |
| `year` | `?year=1994` | Only movies from this year |
| `minRating` | `?minRating=8.8` | Only movies rated at least this |
| `search` | `?search=nolan` | Text in the title, director or description |
| `sortBy` | `?sortBy=rating` | Movies: `id`, `title`, `year`, `rating`, `director`. Box office: `rank`, `title`, `year`, `rating`, `popularity` |
| `order` | `?order=desc` | `asc` (default) or `desc` |

Example: `/api/movies?genre=Crime&sortBy=rating&order=desc`

### Sending a movie

`POST` and `PUT` need `title`, `year` and `director`. `PATCH` needs at least one field. Send the header `Content-Type: application/json`.

| Field | Type | Rules |
|---|---|---|
| `title` | text | required |
| `year` | whole number | required, 1888 to 2100 |
| `director` | text | required |
| `genres` | list of text | optional, default `[]` |
| `rating` | number | optional, 0 to 10, default `0` |
| `description` | text | optional, default `""` |

The server chooses the `id`; any `id` you send is ignored, and so are unknown fields.

### Status codes

Every response is JSON. Errors look like `{"error": "Movie 99 not found"}`.

| Code | When |
|---|---|
| `200 OK` | The request worked |
| `201 Created` | `POST` worked; the `Location` header holds the new movie's URL |
| `400 Bad Request` | Bad JSON, a missing or wrong field, a bad query parameter, or an ID that isn't a positive whole number |
| `404 Not Found` | No movie, genre or film with that ID or rank |
| `405 Method Not Allowed` | That method isn't supported on that path; the `Allow` header lists the ones that are |
| `415 Unsupported Media Type` | The body wasn't sent with `Content-Type: application/json` |

## Example in Java

Java 15 or later (for the `"""` text block), no libraries needed:

```java
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

public class Main {
    public static void main(String[] args) throws Exception {
        HttpClient client = HttpClient.newHttpClient();

        // GET one movie
        HttpRequest get = HttpRequest.newBuilder()
                .uri(URI.create("https://serverless-movies-api.vercel.app/api/movies/1"))
                .build();
        HttpResponse<String> response = client.send(get, HttpResponse.BodyHandlers.ofString());
        System.out.println(response.statusCode());
        System.out.println(response.body());

        // POST a new movie
        String json = """
                {"title": "Brooklyn", "year": 2015, "director": "John Crowley", "genres": ["Drama"]}
                """;
        HttpRequest post = HttpRequest.newBuilder()
                .uri(URI.create("https://serverless-movies-api.vercel.app/api/movies"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json))
                .build();
        HttpResponse<String> created = client.send(post, HttpResponse.BodyHandlers.ofString());
        System.out.println(created.statusCode());                                    // 201
        System.out.println(created.headers().firstValue("Location").orElse("none")); // /api/movies/11
    }
}
```

To turn the JSON into Java objects, a record with matching field names works with [Gson](https://github.com/google/gson) 2.10 or later:

```java
record Movie(int id, String title, int year, List<String> genres,
             String director, double rating, String description) {}

// body of GET /api/movies, which is a JSON array
Movie[] movies = new Gson().fromJson(response.body(), Movie[].class);
```

Box office films use the same field names plus a few extra ones (`rank`, `releaseDate`, `voteCount`, `popularity`, `runtime`, `posterUrl`), so the same `Movie` record can read them too. Gson ignores fields that the record doesn't have.

## Static copy on GitHub Pages

The same data is also published as plain JSON files. They are read-only, with no query parameters or single-item URLs, but they keep working even if Vercel is down:

- https://danielcregg.github.io/serverless-movies-api/api/movies.json
- https://danielcregg.github.io/serverless-movies-api/api/genres.json
- https://danielcregg.github.io/serverless-movies-api/api/boxoffice.json

## How it works

```text
api/
  movies.json            the data (GitHub Pages also publishes it as-is)
  genres.json
  boxoffice.json         updated every Monday by GitHub Actions
  movies/index.js        GET, POST     /api/movies
  movies/[id].js         GET, PUT, PATCH, DELETE   /api/movies/{id}
  genres/index.js, genres/[id].js
  boxoffice/index.js, boxoffice/[rank].js
lib/
  http.js                CORS, JSON responses, errors, reading the request body
  movies.js              movie validation, filtering and sorting
  genres.js              genre validation
scripts/
  dev-server.js          runs the API locally
  update-boxoffice.js    fetches the box office data from TMDB
test/
  api.test.js            tests for every endpoint
```

Vercel turns each file in `api/` into a serverless function. A file name in square brackets, such as `[id].js`, matches any value in that part of the URL, so `/api/movies/7` runs `api/movies/[id].js`.

## Run it locally

Needs Node.js 18 or later. There are no dependencies to install.

```bash
npm run dev    # http://localhost:3000/api/movies
npm test       # tests every endpoint
```

## Deploy your own copy

1. Fork this repository.
2. In [Vercel](https://vercel.com), choose **Add New → Project**, import the fork and click **Deploy**. No settings need changing.
3. For the static copy, turn on GitHub Pages under **Settings → Pages** (branch `main`, folder `/`).
4. For the weekly box office update, get a free key at [themoviedb.org](https://www.themoviedb.org/settings/api) and add it under **Settings → Secrets and variables → Actions** as `TMDB_API_KEY`. The **Update box office** workflow runs every Monday at 09:00 UTC; you can also run it from the **Actions** tab.

## Data sources

The box office list comes from [The Movie Database (TMDB)](https://www.themoviedb.org/): the 10 most popular films currently showing in Irish cinemas.

This product uses the TMDB API but is not endorsed or certified by TMDB.

## License

[MIT](LICENSE)
