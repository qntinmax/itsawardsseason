import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { countLabel, formatMonthDay } from "../api.js";
import { loadMovie } from "../ballot.js";
import { AwardIcon } from "../awards.jsx";
import { BackLink } from "../components/BackLink.jsx";
import { CompareLink } from "../components/CompareLink.jsx";
import { Poster } from "../components/Poster.jsx";
import { SeenButton } from "../components/SeenButton.jsx";
import { useWatched } from "../watched.js";

export function Movie() {
  const { slug } = useParams();
  const [movie, setMovie] = useState(null);
  const [error, setError] = useState("");
  const { watched, toggle } = useWatched();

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
        if (!ignore) setError(reason.status === 404 ? "That film isn't nominated." : "The film didn't load.");
      });
    return () => {
      ignore = true;
    };
  }, [slug]);

  if (error) return <p className="empty">{error}</p>;
  if (!movie) return <p className="empty">Loading…</p>;

  return (
    <article>
      <BackLink />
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
      <Occurrences items={movie.occurrences} mode="movie" />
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
      </p>
      <div className="tally-row">
        {awards.map((award) => {
          const tally = tallies[award.id] || { nominations: 0, wins: 0 };
          const pending = award.nominationsStatus === "upcoming" && tally.nominations === 0;
          return (
            <div className="tally" key={award.id}>
              <span className="tally-icon">
                <AwardIcon id={award.id} />
              </span>
              <span className="tally-text">
                <strong>{tally.nominations}</strong>
                <span>{award.shortName}</span>
                {tally.wins > 0 && <em>{countLabel(tally.wins, "win")}</em>}
                {pending && <small title={`Nominations ${formatMonthDay(award.nominationsOn)}`}>{formatMonthDay(award.nominationsOn)}</small>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Occurrences({ items, mode }) {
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
            <p>
              {item.detail && <span className="detail">“{item.detail}”</span>}
              {mode === "movie" &&
                item.people?.map((person, personIndex) => (
                  <span key={person.id}>
                    {item.detail || personIndex > 0 ? " · " : ""}
                    <Link to={`/person/${person.id}`}>{person.name}</Link>
                  </span>
                ))}
              {mode === "person" && item.film && (
                <>
                  {item.detail ? " · " : null}
                  <Link to={`/movie/${item.film.id}`}>{item.film.title}</Link>
                </>
              )}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
