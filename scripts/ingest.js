import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeName, slugify } from "../shared/slug.js";
import { PHOTO_WIDTH, POSTER_WIDTH, writeWebp } from "./images.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "data");
const mediaDir = path.join(root, "media");

function loadDotEnv() {
  const envPath = path.join(root, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function yearOf(value) {
  const year = Number(String(value || "").slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : null;
}

async function main() {
  loadDotEnv();
  const key = process.env.TMDB_API_KEY;
  if (!key) {
    console.error("Set TMDB_API_KEY in the environment or in .env, then run this again.");
    process.exit(1);
  }

  const nominations = JSON.parse(fs.readFileSync(path.join(dataDir, "nominations.json"), "utf8"));
  const overrides = JSON.parse(fs.readFileSync(path.join(dataDir, "tmdb-overrides.json"), "utf8"));
  const films = new Map();
  const persons = new Map();
  for (const award of nominations.awards) {
    for (const category of award.categories || []) {
      for (const nomination of category.nominations || []) {
        films.set(slugify(nomination.film), nomination.film);
        for (const person of nomination.people || []) {
          persons.set(slugify(person), person);
        }
      }
    }
  }

  fs.mkdirSync(path.join(mediaDir, "posters"), { recursive: true });
  fs.mkdirSync(path.join(mediaDir, "people"), { recursive: true });

  let queue = Promise.resolve();
  async function tmdbOnce(pathname, params) {
    const url = new URL(`https://api.themoviedb.org/3${pathname}`);
    url.searchParams.set("api_key", key);
    for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
    const response = await fetch(url);
    if (response.status === 429) {
      await sleep(2000);
      return tmdbOnce(pathname, params);
    }
    if (!response.ok) {
      throw new Error(`TMDB ${response.status} for ${pathname}`);
    }
    return response.json();
  }

  function tmdb(pathname, params = {}) {
    const run = queue.then(async () => {
      await sleep(280);
      return tmdbOnce(pathname, params);
    });
    queue = run.then(() => {}, () => {});
    return run;
  }

  async function download(imagePath, destination, width) {
    if (!imagePath) return false;
    const response = await fetch(`https://image.tmdb.org/t/p/w780${imagePath}`);
    if (!response.ok) return false;
    const bytes = Buffer.from(await response.arrayBuffer());
    await writeWebp(bytes, destination, width);
    return true;
  }

  const genreList = await tmdb("/genre/movie/list", { language: "en-US" });
  const genreNames = new Map((genreList.genres || []).map((genre) => [genre.id, genre.name]));
  const missingOnly = process.argv.includes("--missing");
  const catalogPath = path.join(dataDir, "catalog.json");
  const catalog = missingOnly && fs.existsSync(catalogPath)
    ? JSON.parse(fs.readFileSync(catalogPath, "utf8"))
    : { films: {}, persons: {} };
  catalog.films ||= {};
  catalog.persons ||= {};
  const report = {
    matchedFilms: [],
    matchedPeople: [],
    unmatchedFilms: [],
    unmatchedPeople: [],
    ambiguousFilms: [],
    ambiguousPeople: [],
  };

  for (const [id, title] of films) {
    if (missingOnly && catalog.films[id]) continue;
    try {
    const target = normalizeName(title);
    let movie = null;
    const overrideId = overrides.films?.[id];
    if (overrideId) {
      movie = await tmdb(`/movie/${overrideId}`);
    } else {
      const found = await tmdb("/search/movie", { query: title, include_adult: "false", language: "en-US" });
      const exact = (found.results || [])
        .filter((result) => {
          const names = [normalizeName(result.title), normalizeName(result.original_title || "")];
          const year = yearOf(result.release_date);
          return names.includes(target) && (!year || year >= 2024);
        })
        .sort((a, b) => (yearOf(b.release_date) || 0) - (yearOf(a.release_date) || 0) || b.popularity - a.popularity);
      if (exact.length === 0) {
        report.unmatchedFilms.push(title);
        continue;
      }
      if (exact.length > 1 && yearOf(exact[0].release_date) === yearOf(exact[1].release_date)) {
        report.ambiguousFilms.push(title);
        continue;
      }
      movie = exact[0];
    }

    const genres = (movie.genre_ids || movie.genres?.map((genre) => genre.id) || [])
      .map((genreId) => genreNames.get(genreId) || movie.genres?.find((genre) => genre.id === genreId)?.name)
      .filter(Boolean);
    const rating = movie.vote_average > 0 ? Math.round(movie.vote_average * 10) / 10 : null;
    const posterFile = path.join(mediaDir, "posters", `${id}.webp`);
    const saved = await download(movie.poster_path, posterFile, POSTER_WIDTH);
    catalog.films[id] = {
      tmdbId: movie.id,
      year: yearOf(movie.release_date),
      synopsis: movie.overview?.trim() || null,
      genres,
      rating,
      ratingSource: rating == null ? null : "tmdb",
      posterPath: saved ? `/media/posters/${id}.webp` : null,
    };
    report.matchedFilms.push(title);
      console.log(`film ${title} (${catalog.films[id].year || "year unknown"})`);
    } catch (error) {
      report.unmatchedFilms.push(`${title} (${error.message})`);
    }
  }

  for (const [id, name] of persons) {
    if (missingOnly && catalog.persons[id]) continue;
    try {
    const target = normalizeName(name);
    const overrideId = overrides.persons?.[id];
    let person = null;
    if (overrideId) {
      person = await tmdb(`/person/${overrideId}`);
    } else {
      const found = await tmdb("/search/person", { query: name, include_adult: "false", language: "en-US" });
      const exact = (found.results || [])
        .filter((result) => normalizeName(result.name) === target)
        .sort((a, b) => b.popularity - a.popularity);
      if (exact.length === 0) {
        report.unmatchedPeople.push(name);
        continue;
      }
      if (exact.length > 1 && exact[1].popularity > 1 && exact[1].popularity > exact[0].popularity * 0.5) {
        report.ambiguousPeople.push(name);
        continue;
      }
      person = exact[0];
    }

    const photoFile = path.join(mediaDir, "people", `${id}.webp`);
    const saved = await download(person.profile_path, photoFile, PHOTO_WIDTH);
    catalog.persons[id] = {
      tmdbId: person.id,
      photoPath: saved ? `/media/people/${id}.webp` : null,
    };
    report.matchedPeople.push(name);
      if (report.matchedPeople.length % 25 === 0) console.log(`people ${report.matchedPeople.length}`);
    } catch (error) {
      report.unmatchedPeople.push(`${name} (${error.message})`);
    }
  }

  fs.writeFileSync(path.join(dataDir, "catalog.json"), `${JSON.stringify(catalog, null, 2)}\n`);
  fs.writeFileSync(path.join(dataDir, "ingest-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    `Matched ${report.matchedFilms.length} films and ${report.matchedPeople.length} people. ` +
      `Unmatched films: ${report.unmatchedFilms.length}. Unmatched people: ${report.unmatchedPeople.length}. ` +
      `Ambiguous films: ${report.ambiguousFilms.length}. Ambiguous people: ${report.ambiguousPeople.length}.`,
  );
  if (report.unmatchedFilms.length) console.log(`Unmatched: ${report.unmatchedFilms.join("; ")}`);
  if (report.ambiguousFilms.length) console.log(`Ambiguous: ${report.ambiguousFilms.join("; ")}`);
  console.log("Wrote data/catalog.json and data/ingest-report.json. Restart the web container to load them.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
