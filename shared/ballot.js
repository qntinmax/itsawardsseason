import fs from "node:fs";
import path from "node:path";
import { slugify } from "./slug.js";

function remember(map, id, record, label) {
  const existing = map.get(id);
  if (existing && existing.name !== record.name) {
    throw new Error(`${label} slug ${id} is used by both "${existing.name}" and "${record.name}"`);
  }
  if (!existing) map.set(id, record);
  return id;
}

function emptyTally(awards) {
  return Object.fromEntries(awards.map((award) => [award.id, { nominations: 0, wins: 0, shortlists: 0 }]));
}

function totals(tallies) {
  return {
    totalNominations: Object.values(tallies).reduce((sum, tally) => sum + tally.nominations, 0),
    totalWins: Object.values(tallies).reduce((sum, tally) => sum + tally.wins, 0),
  };
}

export function loadSeason(dataDir) {
  const raw = JSON.parse(fs.readFileSync(path.join(dataDir, "nominations.json"), "utf8"));
  const catalogPath = path.join(dataDir, "catalog.json");
  const catalog = fs.existsSync(catalogPath)
    ? JSON.parse(fs.readFileSync(catalogPath, "utf8"))
    : { films: {}, persons: {} };

  const films = new Map();
  const persons = new Map();
  const categories = [];
  const nominationRows = [];
  const seenCategory = new Set();

  raw.awards.forEach((award, awardIndex) => {
    award.sortOrder = awardIndex;
    for (const [categoryIndex, category] of (award.categories || []).entries()) {
      if (seenCategory.has(category.id)) {
        throw new Error(`Duplicate category id ${category.id}`);
      }
      seenCategory.add(category.id);
      categories.push({
        id: category.id,
        awardId: award.id,
        name: category.name,
        isPicture: Boolean(category.isPicture),
        shortlist: Boolean(category.shortlist),
        sortOrder: categoryIndex,
      });
      for (const nomination of category.nominations || []) {
        if (!nomination.film) {
          throw new Error(`Nomination in ${category.id} is missing a film`);
        }
        const filmId = remember(films, slugify(nomination.film), { name: nomination.film }, "Film");
        const people = [];
        const seenPeople = new Set();
        for (const personName of nomination.people || []) {
          const personId = remember(persons, slugify(personName), { name: personName }, "Person");
          if (seenPeople.has(personId)) continue;
          seenPeople.add(personId);
          people.push(personId);
        }
        nominationRows.push({
          filmId,
          categoryId: category.id,
          isWinner: Boolean(nomination.winner),
          shortlist: Boolean(category.shortlist),
          detail: nomination.detail?.trim() || null,
          people,
        });
      }
    }
  });

  return { awards: raw.awards, categories, films, persons, nominationRows, catalog };
}

export function buildBallot(dataDir) {
  const season = loadSeason(dataDir);
  const awards = season.awards.map((award) => ({
    id: award.id,
    name: award.name,
    shortName: award.shortName,
    edition: award.edition,
    nominationsOn: award.nominationsOn,
    shortlistsOn: award.shortlistsOn || null,
    ceremonyOn: award.ceremonyOn,
    nominationsStatus: award.nominationsStatus,
  }));
  const categoryById = new Map(season.categories.map((category) => [category.id, category]));
  const personMeta = new Map();
  for (const [id, person] of season.persons) {
    const extra = season.catalog.persons?.[id] || {};
    personMeta.set(id, { id, name: person.name, photoPath: extra.photoPath || null });
  }

  const nominationsByFilm = new Map();
  for (const row of season.nominationRows) {
    const list = nominationsByFilm.get(row.filmId) || [];
    list.push(row);
    nominationsByFilm.set(row.filmId, list);
  }

  const films = [...season.films.entries()].map(([id, film]) => {
    const extra = season.catalog.films?.[id] || {};
    const tallies = emptyTally(awards);
    const nominations = (nominationsByFilm.get(id) || []).map((nomination) => {
      const category = categoryById.get(nomination.categoryId);
      if (nomination.shortlist) tallies[category.awardId].shortlists += 1;
      else {
        tallies[category.awardId].nominations += 1;
        if (nomination.isWinner) tallies[category.awardId].wins += 1;
      }
      return {
        awardId: category.awardId,
        categoryId: category.id,
        category: category.name,
        isPicture: category.isPicture,
        isWinner: nomination.isWinner,
        shortlist: nomination.shortlist,
        detail: nomination.detail,
        people: nomination.people.map((personId) => {
          const person = personMeta.get(personId);
          return { id: person.id, name: person.name };
        }),
      };
    });
    nominations.sort((a, b) => a.awardId.localeCompare(b.awardId) || a.category.localeCompare(b.category));
    return {
      id,
      title: film.name,
      year: extra.year ?? null,
      synopsis: extra.synopsis || null,
      genres: extra.genres || [],
      rating: extra.rating ?? null,
      ratingSource: extra.ratingSource || null,
      posterPath: extra.posterPath || null,
      tallies,
      ...totals(tallies),
      nominations,
    };
  });
  films.sort((a, b) => a.title.localeCompare(b.title));

  const people = [...personMeta.values()].map((person) => {
    const tallies = emptyTally(awards);
    const occurrences = [];
    for (const film of films) {
      for (const nomination of film.nominations) {
        if (!nomination.people.some((item) => item.id === person.id)) continue;
        const award = awards.find((item) => item.id === nomination.awardId);
        if (nomination.shortlist) tallies[award.id].shortlists += 1;
        else tallies[award.id].nominations += 1;
        if (nomination.isWinner) tallies[award.id].wins += 1;
        occurrences.push({
          awardId: award.id,
          awardName: award.shortName,
          categoryId: nomination.categoryId,
          category: nomination.category,
          isWinner: nomination.isWinner,
          detail: nomination.detail,
          film: { id: film.id, title: film.title, year: film.year, posterPath: film.posterPath },
        });
      }
    }
    occurrences.sort((a, b) => a.awardName.localeCompare(b.awardName) || a.category.localeCompare(b.category));
    return { ...person, tallies, ...totals(tallies), occurrences };
  });
  people.sort((a, b) => a.name.localeCompare(b.name));

  return {
    awards,
    categories: season.categories.map((category) => ({
      id: category.id,
      awardId: category.awardId,
      name: category.name,
      isPicture: category.isPicture,
      shortlist: category.shortlist,
    })),
    films,
    people,
  };
}
