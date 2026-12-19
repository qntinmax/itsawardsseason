import { countLabel, getJson, publicPath } from "./api.js";

let ballotPromise;

export function loadBallot() {
  if (!ballotPromise) {
    ballotPromise = getJson(publicPath("ballot.json")).catch((error) => {
      ballotPromise = null;
      throw error;
    });
  }
  return ballotPromise;
}

function missing() {
  const error = new Error("Not found");
  error.status = 404;
  throw error;
}

export async function loadMovie(slug) {
  const ballot = await loadBallot();
  const film = ballot.films.find((item) => item.id === slug);
  if (!film) missing();
  const awardsById = new Map(ballot.awards.map((award) => [award.id, award]));
  const occurrences = film.nominations.map((nomination) => ({
    awardId: nomination.awardId,
    awardName: awardsById.get(nomination.awardId).shortName,
    categoryId: nomination.categoryId,
    category: nomination.category,
    isPicture: nomination.isPicture,
    isWinner: nomination.isWinner,
    shortlist: Boolean(nomination.shortlist),
    detail: nomination.detail,
    people: nomination.people,
  }));
  occurrences.sort((a, b) => a.awardName.localeCompare(b.awardName) || a.category.localeCompare(b.category));
  return { ...film, type: "movie", awards: ballot.awards, occurrences };
}

export async function loadPerson(slug) {
  const ballot = await loadBallot();
  const person = ballot.people.find((item) => item.id === slug);
  if (!person) missing();
  return { ...person, type: "person", awards: ballot.awards };
}

function shortlistPlaces(film) {
  const count = Object.values(film.tallies || {}).reduce((sum, tally) => sum + (tally.shortlists || 0), 0);
  if (!count) return countLabel(0, "nomination");
  return `${count} shortlist ${count === 1 ? "place" : "places"}`;
}

export function searchBallot(ballot, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const people = ballot.people
    .filter((person) => person.name.toLowerCase().includes(needle))
    .map((person) => ({
      type: "person",
      id: person.id,
      title: person.name,
      subtitle: countLabel(person.totalNominations, "nomination"),
      image: person.photoPath,
      nominations: person.totalNominations,
    }));
  const movies = ballot.films
    .filter((film) => film.title.toLowerCase().includes(needle))
    .map((film) => ({
      type: "movie",
      id: film.id,
      title: film.title,
      subtitle: [
        film.year,
        film.totalNominations > 0
          ? countLabel(film.totalNominations, "nomination")
          : shortlistPlaces(film),
      ].filter(Boolean).join(" · "),
      image: film.posterPath,
      nominations: film.totalNominations,
    }));
  return [...people, ...movies]
    .sort((a, b) => {
      const aPrefix = a.title.toLowerCase().startsWith(needle) ? 0 : 1;
      const bPrefix = b.title.toLowerCase().startsWith(needle) ? 0 : 1;
      return aPrefix - bPrefix || b.nominations - a.nominations || a.title.localeCompare(b.title);
    })
    .slice(0, 40);
}
