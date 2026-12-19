function tallyOf(entity, awardId) {
  return entity?.tallies?.[awardId] || { nominations: 0, wins: 0, shortlists: 0 };
}

function row(id, label, left, right, numeric = false, hint = "") {
  return { id, label, left: left ?? null, right: right ?? null, numeric, hint };
}

function directorsOf(film) {
  const seen = new Set();
  const people = [];
  for (const nomination of film?.nominations || []) {
    const category = `${nomination.categoryId || ""} ${nomination.category || ""}`;
    if (!/director/i.test(category)) continue;
    for (const person of nomination.people || []) {
      if (seen.has(person.id)) continue;
      seen.add(person.id);
      people.push(person);
    }
  }
  return people;
}

function uniquePeople(film) {
  const ids = new Set();
  for (const nomination of film?.nominations || []) {
    for (const person of nomination.people || []) ids.add(person.id);
  }
  return ids.size;
}

export function filmsOf(person) {
  const seen = new Set();
  const films = [];
  for (const occurrence of person?.occurrences || []) {
    if (!occurrence.film || seen.has(occurrence.film.id)) continue;
    seen.add(occurrence.film.id);
    films.push(occurrence.film);
  }
  return films;
}

function nominationsOf(person) {
  if (!person) return null;
  const groups = [];
  const byFilm = new Map();
  for (const occurrence of person.occurrences || []) {
    const filmId = occurrence.film?.id || "unknown";
    if (!byFilm.has(filmId)) {
      const group = { id: filmId, title: occurrence.film?.title || "", items: [] };
      byFilm.set(filmId, group);
      groups.push(group);
    }
    byFilm.get(filmId).items.push({
      id: `${occurrence.awardId}-${occurrence.categoryId}-${occurrence.detail || byFilm.get(filmId).items.length}`,
      categoryId: occurrence.categoryId,
      award: occurrence.awardName,
      category: occurrence.category,
      detail: occurrence.detail,
      isWinner: occurrence.isWinner,
    });
  }
  return { total: person.totalNominations, groups };
}

function awardGroups(left, right) {
  const awards = left?.awards || right?.awards || [];
  return awards.map((award) => ({
    id: award.id,
    title: award.shortName,
    rows: [
      row(
        `${award.id}-nominations`,
        "Nominations",
        left ? tallyOf(left, award.id).nominations : null,
        right ? tallyOf(right, award.id).nominations : null,
        true,
      ),
      ...(award.id === "oscars"
        ? [row(
          `${award.id}-shortlists`,
          "Shortlists",
          left ? tallyOf(left, award.id).shortlists || 0 : null,
          right ? tallyOf(right, award.id).shortlists || 0 : null,
          true,
          "Oscar shortlist places are not nominations. Nominations are announced 21 January 2027.",
        )]
        : []),
      row(
        `${award.id}-wins`,
        "Wins",
        left ? tallyOf(left, award.id).wins : null,
        right ? tallyOf(right, award.id).wins : null,
        true,
      ),
    ],
  }));
}

export function comparisonGroups(type, left, right) {
  if (type === "movie") {
    return [
      {
        id: "general",
        title: "General",
        rows: [
          row("director", "Director", left ? directorsOf(left) : null, right ? directorsOf(right) : null),
          row("rating", "Rating", left?.rating, right?.rating, true),
          row("nominations", "Nominations", left?.totalNominations, right?.totalNominations, true),
          row("genres", "Genres", left?.genres?.join(", ") || null, right?.genres?.join(", ") || null),
          row(
            "people",
            "People",
            left ? uniquePeople(left) : null,
            right ? uniquePeople(right) : null,
            true,
            "People from this film named on a nomination. Someone nominated in more than one category is counted once. A picture nomination with no named person is not included.",
          ),
          row("wins", "Wins", left?.totalWins, right?.totalWins, true),
        ],
      },
      ...awardGroups(left, right),
    ];
  }

  return [
    {
      id: "general",
      title: "General",
      rows: [
        row("films", "Films", left ? filmsOf(left) : null, right ? filmsOf(right) : null),
        row("wins", "Wins", left?.totalWins, right?.totalWins, true),
        row("nominations", "Nominations", nominationsOf(left), nominationsOf(right), true),
      ],
    },
    ...awardGroups(left, right),
  ];
}

function scoreMovie(film, against) {
  if (!against) return 0;
  const genres = new Set(against.genres || []);
  const categories = new Set((against.nominations || []).map((nomination) => nomination.categoryId));
  const sharedGenre = (film.genres || []).some((genre) => genres.has(genre)) ? 1 : 0;
  const sharedCategory = (film.nominations || []).some((nomination) => categories.has(nomination.categoryId)) ? 2 : 0;
  return sharedGenre + sharedCategory;
}

function scorePerson(person, against) {
  if (!against) return 0;
  const films = new Set(filmsOf(against).map((film) => film.id));
  const categories = new Set((against.occurrences || []).map((occurrence) => occurrence.categoryId));
  const sharedFilm = (person.occurrences || []).some((occurrence) => films.has(occurrence.film?.id)) ? 2 : 0;
  const sharedCategory = (person.occurrences || []).some((occurrence) => categories.has(occurrence.categoryId)) ? 1 : 0;
  return sharedFilm + sharedCategory;
}

const ROLE_RULES = [
  [/young actor/i, "Performer"],
  [/actress|female actor/i, "Actress"],
  [/male actor|\bactor\b/i, "Actor"],
  [/director/i, "Director"],
  [/screenplay/i, "Writer"],
  [/song/i, "Songwriter"],
  [/score/i, "Composer"],
  [/cinematograph/i, "Cinematographer"],
  [/editing/i, "Editor"],
  [/costume/i, "Costume designer"],
  [/hair|makeup/i, "Hair and makeup"],
  [/production design/i, "Production designer"],
  [/visual effects/i, "Visual effects"],
  [/stunt/i, "Stunt designer"],
  [/sound/i, "Sound"],
  [/casting|ensemble/i, "Casting"],
];

function roleFor(category) {
  for (const [pattern, role] of ROLE_RULES) {
    if (pattern.test(category || "")) return role;
  }
  return "";
}

export function rolesOf(person) {
  const counts = new Map();
  for (const occurrence of person?.occurrences || []) {
    const role = roleFor(occurrence.category);
    if (!role) continue;
    counts.set(role, (counts.get(role) || 0) + 1);
  }
  return [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a) || a.localeCompare(b));
}

export function comparisonChoices(ballot, type, against) {
  if (type === "movie") {
    return [...ballot.films].sort(
      (a, b) =>
        scoreMovie(b, against) - scoreMovie(a, against) ||
        b.totalNominations - a.totalNominations ||
        a.title.localeCompare(b.title),
    );
  }
  return [...ballot.people].sort(
    (a, b) =>
      scorePerson(b, against) - scorePerson(a, against) ||
      b.totalNominations - a.totalNominations ||
      a.name.localeCompare(b.name),
  );
}
