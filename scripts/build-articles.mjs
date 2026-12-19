import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildBallot } from "../shared/ballot.js";
import { rolesOf } from "../web/src/compare.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const explainersDir = path.join(root, "articles", "explainers");
const outFile = path.join(root, "web", "public", "articles.json");

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function link(href, text) {
  return `<a href="${esc(href)}">${esc(text)}</a>`;
}

function count(n, noun) {
  const word = n === 1 ? noun : `${noun}s`;
  return `${n} ${word}`;
}

function parseExplainer(file) {
  const raw = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const metaBlock = raw.match(/^<!--([\s\S]*?)-->/);
  const meta = {};
  if (metaBlock) {
    for (const line of metaBlock[1].split("\n")) {
      const match = line.match(/^\s*([a-z]+):\s*(.*)$/i);
      if (match) meta[match[1].toLowerCase()] = match[2].trim();
    }
  }
  const topics = [];
  const sectionRe = /<section id="([^"]+)">\s*<h2>([\s\S]*?)<\/h2>([\s\S]*?)<\/section>/g;
  for (const match of raw.matchAll(sectionRe)) {
    topics.push({
      id: match[1],
      question: match[2].replace(/<[^>]+>/g, "").trim(),
      html: match[3].trim(),
    });
  }
  if (!meta.title || !meta.description || topics.length === 0) {
    throw new Error(`Explainer ${path.basename(file)} needs a title, a description, and at least one section`);
  }
  return {
    slug: path.basename(file, ".html"),
    kind: "explainer",
    title: meta.title,
    description: meta.description,
    kicker: meta.kicker || "Article",
    featured: meta.featured === "true",
    order: Number(meta.order || 0),
    topics,
  };
}

function shortlistCount(n) {
  return `${n} shortlist ${n === 1 ? "place" : "places"}`;
}

function filmArticle(film, awards) {
  const awardById = new Map(awards.map((award) => [award.id, award]));
  const nominated = film.nominations.filter((nomination) => !nomination.shortlist);
  const shortlisted = film.nominations.filter((nomination) => nomination.shortlist);
  const groups = [];
  for (const award of awards) {
    const rows = nominated.filter((nomination) => nomination.awardId === award.id);
    if (rows.length) groups.push({ award, rows });
  }
  const split = groups.map((group) => `${count(group.rows.length, "nomination")} at the ${group.award.name}`);
  const across = split.length === 1 ? split[0] : `${split.slice(0, -1).join(", ")} and ${split.at(-1)}`;
  const title = nominated.length
    ? `How many nominations does ${film.title} have?`
    : `Is ${film.title} on the Oscar shortlist?`;
  const lines = nominated.map((nomination) => {
    const award = awardById.get(nomination.awardId);
    const people = nomination.people.map((person) => link(`/person/${person.id}`, person.name)).join(", ");
    const category = link(`/?award=${nomination.awardId}&category=${nomination.categoryId}`, nomination.category);
    const detail = nomination.detail ? ` <em>${esc(nomination.detail)}</em>` : "";
    const winner = nomination.isWinner ? " Winner." : "";
    return `<li>${esc(award.shortName)} · ${category}${people ? `: ${people}` : ""}${detail}${winner}</li>`;
  });
  const shortlistLines = shortlisted.map((nomination) => {
    const award = awardById.get(nomination.awardId);
    const category = link(`/?award=${nomination.awardId}&category=${nomination.categoryId}`, nomination.category);
    const detail = nomination.detail ? ` <em>${esc(nomination.detail)}</em>` : "";
    return `<li>${esc(award.shortName)} · ${category}${detail}</li>`;
  });
  const topics = nominated.length
    ? [
      {
        id: "total",
        question: title,
        html: `<p><strong>${esc(film.title)}</strong> has <strong>${count(film.totalNominations, "nomination")}</strong> this season. Open ${link(`/movie/${film.id}`, film.title)} for the poster, the synopsis, and every ballot line.</p>`,
      },
      {
        id: "awards",
        question: "How are those nominations split across the awards?",
        html: `<ul>${groups.map((group) => `<li>${link(`/?award=${group.award.id}`, group.award.name)}: ${count(group.rows.length, "nomination")}</li>`).join("")}</ul>`,
      },
      {
        id: "categories",
        question: "Which categories, and who is named?",
        html: `<ul>${lines.join("")}</ul>`,
      },
    ]
    : [
      {
        id: "total",
        question: title,
        html: `<p><strong>${esc(film.title)}</strong> has <strong>0 nominations</strong> this season. Official Oscar nominations are announced 21 January 2027. Open ${link(`/movie/${film.id}`, film.title)} for the poster, the synopsis, and every ballot line.</p>`,
      },
    ];
  if (shortlisted.length) {
    topics.push({
      id: "shortlist",
      question: `Is ${film.title} on the Oscar shortlist?`,
      html: `<p>Yes. <strong>${esc(film.title)}</strong> has <strong>${shortlistCount(shortlisted.length)}</strong> on the Academy shortlists announced 15 December 2026. Those places are not nominations. Official Oscar nominations are announced 21 January 2027.</p><ul>${shortlistLines.join("")}</ul>`,
    });
  }
  return {
    slug: nominated.length ? `how-many-nominations-does-${film.id}-have` : `is-${film.id}-on-the-oscar-shortlist`,
    kind: "film",
    title,
    description: nominated.length
      ? `${film.title} has ${count(film.totalNominations, "nomination")} this season: ${across}.${shortlisted.length ? ` It also has ${shortlistCount(shortlisted.length)}, which are not nominations.` : ""}`
      : `${film.title} has ${shortlistCount(shortlisted.length)} on the Academy shortlists. Those are not nominations. Official Oscar nominations are announced 21 January 2027.`,
    kicker: film.title,
    featured: false,
    order: 0,
    topics,
  };
}

function joinWords(items) {
  if (items.length <= 1) return items[0] || "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
}

const RELATED = {
  "cc-picture": {
    plain: "best picture",
    note: "Critics Choice uses one Best Picture category. The Golden Globes split picture nominees into drama and musical or comedy, so a film is entered in one of those Globes lists, not both.",
    related: ["gg-picture-drama", "gg-picture-comedy"],
    oscar: "Best Picture",
  },
  "gg-picture-drama": {
    plain: "best picture",
    note: "This is the Golden Globes drama picture list. Musicals and comedies are nominated separately. Critics Choice Best Picture is a single list and is not limited to dramas, so it is the closest overall equivalent rather than the same category.",
    related: ["cc-picture", "gg-picture-comedy"],
    oscar: "Best Picture",
  },
  "gg-picture-comedy": {
    plain: "best picture",
    note: "The Golden Globes place musicals and comedies in this picture category, apart from dramas. Critics Choice keeps Best Picture as the overall list and Best Comedy as its own prize.",
    related: ["cc-picture", "cc-comedy", "gg-picture-drama"],
    oscar: "Best Picture",
  },
  "cc-comedy": {
    plain: "comedy",
    note: "Best Comedy is a Critics Choice prize of its own. At the Golden Globes, comedies compete in Best Motion Picture – Musical or Comedy, together with musicals.",
    related: ["gg-picture-comedy"],
    oscar: "",
  },
  "cc-animated": {
    plain: "animated film",
    note: "Both awards keep animation in its own picture category. The names differ slightly.",
    related: ["gg-picture-animated"],
    oscar: "Best Animated Feature Film",
  },
  "gg-picture-animated": {
    plain: "animated film",
    note: "The Golden Globes call this Best Motion Picture – Animated. Critics Choice calls the closest prize Best Animated Feature.",
    related: ["cc-animated"],
    oscar: "Best Animated Feature Film",
  },
  "cc-foreign": {
    plain: "international film",
    note: "Critics Choice calls this Best Foreign Language Film. The Golden Globes call the closest prize Best Motion Picture – Non-English Language. They are the same kind of category, not the same ballot.",
    related: ["gg-picture-international"],
    oscar: "Best International Feature Film",
  },
  "gg-picture-international": {
    plain: "international film",
    note: "The Golden Globes call this Best Motion Picture – Non-English Language. Critics Choice calls the closest prize Best Foreign Language Film.",
    related: ["cc-foreign"],
    oscar: "Best International Feature Film",
  },
  "cc-actress": {
    plain: "best actress",
    note: "Someone looking for the actress category will find this list under the name Best Actress. The Golden Globes call the lead prize Best Female Actor, and they split it into drama and musical or comedy. A nomination in one list is not a nomination in the others.",
    related: ["gg-actress-drama", "gg-actress-comedy"],
    oscar: "Best Actress",
  },
  "gg-actress-drama": {
    plain: "best actress",
    note: "This is the Golden Globes actress category for dramas. They say “female actor” rather than “actress”. Musicals and comedies have a separate Globes list. Critics Choice uses one lead list, Best Actress, with no drama or comedy split.",
    related: ["gg-actress-comedy", "cc-actress"],
    oscar: "Best Actress",
  },
  "gg-actress-comedy": {
    plain: "best actress",
    note: "This is the Golden Globes actress category for musicals or comedies. Dramas have their own Globes list. Critics Choice calls the lead prize Best Actress and does not split it by genre.",
    related: ["gg-actress-drama", "cc-actress"],
    oscar: "Best Actress",
  },
  "cc-actor": {
    plain: "best actor",
    note: "Someone looking for the actor category will find this list under the name Best Actor. The Golden Globes call the lead prize Best Male Actor, and they split it into drama and musical or comedy.",
    related: ["gg-actor-drama", "gg-actor-comedy"],
    oscar: "Best Actor",
  },
  "gg-actor-drama": {
    plain: "best actor",
    note: "This is the Golden Globes actor category for dramas. They say “male actor” rather than only “actor”. Musicals and comedies have a separate Globes list. Critics Choice uses one lead list, Best Actor.",
    related: ["gg-actor-comedy", "cc-actor"],
    oscar: "Best Actor",
  },
  "gg-actor-comedy": {
    plain: "best actor",
    note: "This is the Golden Globes actor category for musicals or comedies. Dramas have their own Globes list. Critics Choice calls the lead prize Best Actor and does not split it by genre.",
    related: ["gg-actor-drama", "cc-actor"],
    oscar: "Best Actor",
  },
  "cc-supporting-actress": {
    plain: "supporting actress",
    note: "Critics Choice says Best Supporting Actress. The Golden Globes say Best Female Actor in a Supporting Role in Any Motion Picture. That Globes prize is not split into drama and comedy.",
    related: ["gg-supporting-actress"],
    oscar: "Best Supporting Actress",
  },
  "gg-supporting-actress": {
    plain: "supporting actress",
    note: "The Golden Globes call this Best Female Actor in a Supporting Role. Critics Choice calls the closest prize Best Supporting Actress. Neither show splits supporting actress nominees into drama and comedy.",
    related: ["cc-supporting-actress"],
    oscar: "Best Supporting Actress",
  },
  "cc-supporting-actor": {
    plain: "supporting actor",
    note: "Critics Choice says Best Supporting Actor. The Golden Globes say Best Male Actor in a Supporting Role in Any Motion Picture, with no drama or comedy split.",
    related: ["gg-supporting-actor"],
    oscar: "Best Supporting Actor",
  },
  "gg-supporting-actor": {
    plain: "supporting actor",
    note: "The Golden Globes call this Best Male Actor in a Supporting Role. Critics Choice calls the closest prize Best Supporting Actor.",
    related: ["cc-supporting-actor"],
    oscar: "Best Supporting Actor",
  },
  "cc-director": {
    plain: "best director",
    note: "Both prizes nominate the director of a film. Critics Choice calls it Best Director. The Golden Globes call it Best Director – Motion Picture.",
    related: ["gg-director"],
    oscar: "Best Director",
  },
  "gg-director": {
    plain: "best director",
    note: "The Golden Globes call this Best Director – Motion Picture. Critics Choice calls the closest prize Best Director. A directing nomination is not the same line as a picture nomination.",
    related: ["cc-director"],
    oscar: "Best Director",
  },
  "gg-screenplay": {
    plain: "screenplay",
    note: "The Golden Globes put original and adapted scripts in one category, Best Screenplay. Critics Choice splits that work into Best Original Screenplay and Best Adapted Screenplay. A script is only one of those two at Critics Choice.",
    related: ["cc-original-screenplay", "cc-adapted-screenplay"],
    oscar: "Best Original Screenplay and Best Adapted Screenplay",
  },
  "cc-original-screenplay": {
    plain: "original screenplay",
    note: "This Critics Choice list is only for original scripts. Adapted scripts have their own Critics Choice category. The Golden Globes do not split them: both compete in Best Screenplay – Motion Picture.",
    related: ["cc-adapted-screenplay", "gg-screenplay"],
    oscar: "Best Original Screenplay",
  },
  "cc-adapted-screenplay": {
    plain: "adapted screenplay",
    note: "This Critics Choice list is only for adapted scripts. Original scripts have their own Critics Choice category. The Golden Globes combine both in Best Screenplay – Motion Picture.",
    related: ["cc-original-screenplay", "gg-screenplay"],
    oscar: "Best Adapted Screenplay",
  },
  "cc-score": {
    plain: "score",
    note: "Critics Choice calls this Best Score. The Golden Globes call the closest prize Best Original Score – Motion Picture. A score nomination is not a song nomination.",
    related: ["gg-score"],
    oscar: "Best Original Score",
  },
  "gg-score": {
    plain: "score",
    note: "The Golden Globes call this Best Original Score. Critics Choice calls the closest prize Best Score.",
    related: ["cc-score"],
    oscar: "Best Original Score",
  },
  "cc-song": {
    plain: "song",
    note: "Critics Choice calls this Best Song. The Golden Globes call the closest prize Best Original Song – Motion Picture.",
    related: ["gg-song"],
    oscar: "Best Original Song",
  },
  "gg-song": {
    plain: "song",
    note: "The Golden Globes call this Best Original Song. Critics Choice calls the closest prize Best Song.",
    related: ["cc-song"],
    oscar: "Best Original Song",
  },
  "cc-young": {
    plain: "young actor or actress",
    note: "Best Young Actor / Actress is a Critics Choice category. The Golden Globes film ballot tracked here has no separate young performer prize. A young performer can still be nominated in a lead or supporting category, and that is a different line.",
    related: [],
    oscar: "",
  },
};

function relatedCategoryLinks(ids, categories, awardById, liveIds) {
  return ids.map((id) => {
    const category = categories.find((item) => item.id === id);
    if (!category) return "";
    const award = awardById.get(category.awardId);
    const href = liveIds.has(id)
      ? `/articles/who-is-nominated-for-${id}`
      : `/?award=${award.id}&category=${id}`;
    return `${link(href, category.name)} (${esc(award.name)})`;
  }).filter(Boolean);
}

function equivalentTopic(category, award, categories, awardById, liveIds) {
  const related = RELATED[category.id];
  let html;
  if (!related) {
    const other = award.id === "golden-globes"
      ? "Critics Choice does not have this prize."
      : "The Golden Globes film ballot tracked here does not have this prize.";
    html = `<p><strong>${esc(category.name)}</strong> is a ${esc(award.name)} category on its own. ${other}</p>`;
  } else {
    const links = relatedCategoryLinks(related.related, categories, awardById, liveIds);
    const closest = links.length
      ? `<p>The closest ${links.length === 1 ? "equivalent" : "equivalents"} on this site: ${joinWords(links)}.</p>`
      : "";
    const oscar = related.oscar
      ? `<p>The Academy’s usual ${related.oscar.includes(" and ") ? "names are" : "name for this prize is"} ${esc(related.oscar)}. Official Oscar nominations are announced 21 January 2027. Any Oscar shortlist on this site is not a nomination.</p>`
      : "";
    html = `<p>${related.note} This page is the <strong>${esc(related.plain)}</strong> list at the ${esc(award.name)}.</p>${closest}${oscar}`;
  }
  return {
    id: "equivalents",
    question: "What is the equivalent category at the other awards?",
    html,
  };
}

const PAGE_ROLES = new Set(["Actress", "Actor", "Performer", "Director"]);
const ROLE_PHRASE = {
  Actress: "an actress",
  Actor: "an actor",
  Performer: "a young actor or actress",
  Director: "a director",
  Writer: "a writer",
  Songwriter: "a songwriter",
  Composer: "a composer",
  Cinematographer: "a cinematographer",
  Editor: "an editor",
  "Costume designer": "a costume designer",
  "Hair and makeup": "a hair and makeup designer",
  "Production designer": "a production designer",
  "Visual effects": "a visual effects artist",
  "Stunt designer": "a stunt designer",
  Sound: "a sound nominee",
  Casting: "part of a casting nomination",
};

function personArticle(person) {
  const roles = rolesOf(person);
  if (!roles.some((role) => PAGE_ROLES.has(role))) return null;
  const title = `Has ${person.name} been nominated?`;
  const as = joinWords(roles.map((role) => ROLE_PHRASE[role] || role.toLowerCase()));
  const groups = [];
  const byFilm = new Map();
  for (const occurrence of person.occurrences) {
    const id = occurrence.film?.id || "unknown";
    if (!byFilm.has(id)) {
      const group = { film: occurrence.film, items: [] };
      byFilm.set(id, group);
      groups.push(group);
    }
    byFilm.get(id).items.push(occurrence);
  }
  const films = groups.map((group) => {
    const items = group.items.map((item) => {
      const detail = item.detail ? ` <em>${esc(item.detail)}</em>` : "";
      const winner = item.isWinner ? " Winner." : "";
      return `<li>${esc(item.awardName)} · ${link(`/articles/who-is-nominated-for-${item.categoryId}`, item.category)}${detail}${winner}</li>`;
    }).join("");
    const filmLink = group.film ? link(`/movie/${group.film.id}`, group.film.title) : "Unknown film";
    return `<li>${filmLink}<ul>${items}</ul></li>`;
  }).join("");
  const wins = person.occurrences.filter((item) => item.isWinner);
  const winHtml = wins.length
    ? `<p>Has <strong>${esc(person.name)}</strong> won? Yes. ${count(wins.length, "win")} ${wins.length === 1 ? "is" : "are"} marked:</p><ul>${wins.map((item) => `<li>${esc(item.awardName)} · ${link(`/articles/who-is-nominated-for-${item.categoryId}`, item.category)}, for ${link(`/movie/${item.film.id}`, item.film.title)}</li>`).join("")}</ul>`
    : `<p>Has <strong>${esc(person.name)}</strong> won? No. None of these nominations is marked as a win yet.</p>`;
  return {
    slug: `has-${person.id}-been-nominated`,
    kind: "person",
    title,
    description: `${person.name} has ${count(person.totalNominations, "nomination")} this season, as ${as}.`,
    kicker: roles.join(" · "),
    featured: false,
    order: 0,
    topics: [
      {
        id: "nominated",
        question: title,
        html: `<p>Has <strong>${esc(person.name)}</strong> been nominated to any awards? Yes. ${esc(person.name)} has <strong>${count(person.totalNominations, "nomination")}</strong> this season, as ${esc(as)}. Open ${link(`/person/${person.id}`, person.name)} for the full page.</p>`,
      },
      {
        id: "films",
        question: "Which films, and in which categories?",
        html: `<ul>${films}</ul>`,
      },
      {
        id: "won",
        question: `Has ${person.name} won?`,
        html: winHtml,
      },
    ],
  };
}

function categoryArticle(category, award, films, categories, awardById, liveIds) {
  const rows = [];
  for (const film of films) {
    for (const nomination of film.nominations) {
      if (nomination.categoryId === category.id) rows.push({ film, nomination });
    }
  }
  if (rows.length === 0) return null;
  const title = `Who is nominated for ${category.name}?`;
  const items = rows.map(({ film, nomination }) => {
    const people = nomination.people.map((person) => link(`/person/${person.id}`, person.name)).join(", ");
    const detail = nomination.detail ? ` <em>${esc(nomination.detail)}</em>` : "";
    const winner = nomination.isWinner ? " Winner." : "";
    return `<li>${link(`/movie/${film.id}`, film.title)}${people ? ` — ${people}` : ""}${detail}${winner}</li>`;
  });
  const filter = `/?award=${award.id}&category=${category.id}`;
  return {
    slug: `who-is-nominated-for-${category.id}`,
    kind: "category",
    title,
    description: `${count(rows.length, "nomination")} for ${category.name} at the ${award.name}.`,
    kicker: award.shortName,
    featured: false,
    order: 0,
    topics: [
      {
        id: "nominees",
        question: title,
        html: `<ul>${items.join("")}</ul>`,
      },
      {
        id: "count",
        question: "How many nominations is that?",
        html: `<p>That is <strong>${count(rows.length, "nomination")}</strong>. The same list, with the rest of this award’s categories, is on the <a href="${esc(filter)}">${esc(award.shortName)} ballot</a>.</p>`,
      },
      equivalentTopic(category, award, categories, awardById, liveIds),
    ],
  };
}

const explainers = fs.readdirSync(explainersDir)
  .filter((name) => name.endsWith(".html"))
  .map((name) => parseExplainer(path.join(explainersDir, name)))
  .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

if (explainers.filter((article) => article.featured).length !== 1) {
  throw new Error("Mark exactly one explainer as featured");
}

const ballot = buildBallot(path.join(root, "data"));
const awardById = new Map(ballot.awards.map((award) => [award.id, award]));
const liveIds = new Set(ballot.films.flatMap((film) => film.nominations.filter((nomination) => !nomination.shortlist).map((nomination) => nomination.categoryId)));
const films = ballot.films
  .filter((film) => film.totalNominations > 0 || film.nominations.some((nomination) => nomination.shortlist))
  .map((film) => filmArticle(film, ballot.awards));
const people = ballot.people
  .map((person) => personArticle(person))
  .filter(Boolean)
  .sort((a, b) => a.title.localeCompare(b.title));
const categories = ballot.categories
  .filter((category) => !category.shortlist)
  .map((category) => categoryArticle(category, awardById.get(category.awardId), ballot.films, ballot.categories, awardById, liveIds))
  .filter(Boolean)
  .sort((a, b) => a.kicker.localeCompare(b.kicker) || a.title.localeCompare(b.title));

const articles = [...explainers, ...films, ...people, ...categories];
const slugs = new Set();
for (const article of articles) {
  if (slugs.has(article.slug)) throw new Error(`Duplicate article slug ${article.slug}`);
  slugs.add(article.slug);
}

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify({
  published: new Date().toISOString().slice(0, 10),
  articles,
}));
console.log(`wrote ${articles.length} articles (${explainers.length} explainers, ${films.length} films, ${people.length} people, ${categories.length} categories)`);
