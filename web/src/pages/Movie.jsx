import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { countLabel } from "../api.js";
import { loadMovie } from "../ballot.js";
import { AwardIcon } from "../awards.jsx";
import { BackLink } from "../components/BackLink.jsx";
import { CompareLink } from "../components/CompareLink.jsx";
import { Poster } from "../components/Poster.jsx";
import { SeenButton } from "../components/SeenButton.jsx";
import { useWatched } from "../watched.js";

export function Movie() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const [movie, setMovie] = useState(null);
  const [error, setError] = useState("");
  const { watched, toggle } = useWatched();
  const listQuery = listSearch(params);

  useEffect(() => {
    let ignore = false;
    setMovie(null);
    setError("");
    loadMovie(slug)
      .then((data) => {
        if (ignore) return;
        setMovie(data);
        document.title = `${data.title} · It's awards season`;
      })
      .catch((reason) => {
        if (!ignore) setError(reason.status === 404 ? "That film isn't on the ballot." : "The film didn't load.");
      });
    return () => {
      ignore = true;
    };
  }, [slug]);

  if (error) return <p className="empty">{error}</p>;
  if (!movie) return <p className="empty">Loading…</p>;

  return (
    <article>
      <BackLink to={listQuery ? `/?${listQuery}` : "/"}>{returnLabel(params, movie.nominations, movie.awards)}</BackLink>
      <div className="entity">
        <Poster src={movie.posterPath} title={movie.title} className="entity-poster" eager />
        <div>
          <div className="title-row">
            <div>
              <h1>
                {movie.title} {movie.year && <span className="year">{movie.year}</span>}
              </h1>
            </div>
            <div>
              <CompareLink type="movie" id={movie.id} />
            </div>
          </div>
          {movie.genres?.length > 0 && <p className="genres">{movie.genres.join(" · ")}</p>}
          {movie.rating != null && (
            <p className="rating">
              {movie.rating.toFixed(1)} <small>{movie.ratingSource === "tmdb" ? "TMDB" : movie.ratingSource}</small>
            </p>
          )}
          {movie.synopsis && <p className="synopsis">{movie.synopsis}</p>}
          <div className="entity-actions">
            <SeenButton on={Boolean(watched[movie.id])} onToggle={() => toggle(movie.id)} />
          </div>
          <Totals awards={movie.awards} tallies={movie.tallies} totalNominations={movie.totalNominations} totalWins={movie.totalWins} />
        </div>
      </div>
      <Occurrences items={movie.occurrences} mode="movie" search={listQuery} />
    </article>
  );
}

export function Totals({ awards, tallies, totalNominations, totalWins }) {
  return (
    <div className="totals">
      <p>
        {countLabel(totalNominations, "nomination")}
        <span> · </span>
        {countLabel(totalWins, "win")}
        {awards.some((award) => (tallies[award.id]?.shortlists || 0) > 0) && (
          <>
            <span> · </span>
            {shortlistLabel(awards.reduce((sum, award) => sum + (tallies[award.id]?.shortlists || 0), 0))}
          </>
        )}
      </p>
      <div className="tally-row">
        {awards.map((award) => {
          const tally = tallies[award.id] || { nominations: 0, wins: 0, shortlists: 0 };
          const pending = award.nominationsStatus === "upcoming" && tally.nominations === 0;
          return (
            <div className="tally" key={award.id}>
              <span className="tally-icon">
                <AwardIcon id={award.id} />
              </span>
              <span className="tally-text">
                <strong>{tally.nominations || tally.shortlists || 0}</strong>
                <span>{award.shortName}</span>
                {tally.wins > 0 && <em>{countLabel(tally.wins, "win")}</em>}
                {pending && tally.shortlists > 0 && <em>{tally.shortlists === 1 ? "shortlist" : "shortlists"}</em>}
                {pending && <small title="Nominations 21 January 2027">Nominations 21 January 2027</small>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function shortlistLabel(count) {
  return `${count} shortlist ${count === 1 ? "place" : "places"}`;
}

export function listSearch(params) {
  const next = new URLSearchParams();
  for (const key of ["award", "category", "page"]) {
    const value = params.get(key);
    if (value) next.set(key, value);
  }
  return next.toString();
}

export function returnLabel(params, nominations, awards) {
  const categoryId = params.get("category");
  const nomination = nominations.find((item) => item.categoryId === categoryId);
  if (nomination) return nomination.category;
  const award = awards.find((item) => item.id === params.get("award"));
  if (award) return award.shortName;
  return "All films";
}

export function Occurrences({ items, mode, search = "" }) {
  const suffix = search ? `?${search}` : "";
  if (!items.length) return <p className="empty">No nominations yet.</p>;
  return (
    <ul className="occurrences">
      {items.map((item, index) => (
        <li key={`${item.awardId}-${item.category}-${index}`}>
          <span className="mark" title={item.awardName}>
            <AwardIcon id={item.awardId} />
          </span>
          <div>
            <Link className="award-link" to={`/?award=${item.awardId}`}>
              {item.awardName}
            </Link>
            <Link className="category-link" to={`/?category=${item.categoryId}`}>
              {item.category}
            </Link>
            {item.isWinner && <em className="win-tag">Win</em>}
            {item.shortlist && <em className="win-tag">Shortlist</em>}
            <p>
              {item.detail && <span className="detail">“{item.detail}”</span>}
              {mode === "movie" &&
                item.people?.map((person, personIndex) => (
                  <span key={person.id}>
                    {item.detail || personIndex > 0 ? " · " : ""}
                    <Link to={`/person/${person.id}${suffix}`}>{person.name}</Link>
                  </span>
                ))}
              {mode === "person" && item.film && (
                <>
                  {item.detail ? " · " : null}
                  <Link to={`/movie/${item.film.id}${suffix}`}>{item.film.title}</Link>
                </>
              )}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
