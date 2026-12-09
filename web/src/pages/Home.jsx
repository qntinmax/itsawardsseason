import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { formatMonthDay } from "../api.js";
import { loadBallot } from "../ballot.js";
import { AwardIcon } from "../awards.jsx";
import { Marks } from "../components/Marks.jsx";
import { Poster } from "../components/Poster.jsx";
import { SeenButton } from "../components/SeenButton.jsx";
import { useWatched, VIEW_KEY } from "../watched.js";

const PAGE_SIZE = 100;

export function Home() {
  const [season, setSeason] = useState(null);
  const [error, setError] = useState("");
  const [params, setParams] = useSearchParams();
  const [watch, setWatch] = useState("all");
  const [view, setView] = useState(() => (localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid"));
  const { watched, toggle } = useWatched();

  const requestedAward = params.get("award");
  const award = season?.awards.some((item) => item.id === requestedAward) ? requestedAward : "all";
  const requestedCategory = season?.categories.find((item) => item.id === params.get("category"));
  const category =
    requestedCategory && (award === "all" || requestedCategory.awardId === award) ? requestedCategory.id : "all";
  const requestedPage = Number.parseInt(params.get("page") || "1", 10);

  useEffect(() => {
    document.title = "It's awards season";
    let ignore = false;
    loadBallot()
      .then((data) => {
        if (!ignore) setSeason(data);
      })
      .catch(() => {
        if (!ignore) setError("The ballot didn't load.");
      });
    return () => {
      ignore = true;
    };
  }, []);

  function chooseView(next) {
    setView(next);
    localStorage.setItem(VIEW_KEY, next);
  }

  function updateParams(changes) {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes)) {
      if (value == null || value === "all" || value === 1) next.delete(name);
      else next.set(name, String(value));
    }
    setParams(next, { replace: true });
  }

  function chooseAward(next) {
    const current = season.categories.find((item) => item.id === category);
    const keepCategory = next === "all" || current?.awardId === next;
    updateParams({ award: next, category: keepCategory ? category : "all", page: 1 });
  }

  function chooseWatch(next) {
    setWatch(next);
    updateParams({ page: 1 });
  }

  function choosePage(next) {
    updateParams({ page: next });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const films = useMemo(() => {
    if (!season) return [];
    const rows = season.films.filter((film) => {
      const inAward = award === "all" || film.tallies[award]?.nominations > 0;
      const inCategory = category === "all" || film.nominations.some((nomination) => nomination.categoryId === category);
      const seen = Boolean(watched[film.id]);
      const inWatch = watch === "all" || (watch === "seen" ? seen : !seen);
      return inAward && inCategory && inWatch;
    });
    const countFor = (film) => (award === "all" ? film.totalNominations : film.tallies[award]?.nominations || 0);
    rows.sort((a, b) => countFor(b) - countFor(a) || a.title.localeCompare(b.title));
    return rows;
  }, [season, award, category, watch, watched]);

  if (error) return <p className="empty">{error}</p>;
  if (!season) return <p className="empty">Loading the ballot…</p>;

  const pageCount = Math.max(1, Math.ceil(films.length / PAGE_SIZE));
  const page = Number.isInteger(requestedPage) ? Math.min(Math.max(requestedPage, 1), pageCount) : 1;
  const offset = (page - 1) * PAGE_SIZE;
  const visible = films.slice(offset, offset + PAGE_SIZE);
  const seenCount = films.filter((film) => watched[film.id]).length;
  const selectedAward = season.awards.find((item) => item.id === award);
  const oscarsPending = selectedAward?.id === "oscars" && selectedAward.nominationsStatus === "upcoming" && films.length === 0;
  const categoryGroups = season.awards
    .filter((item) => award === "all" || item.id === award)
    .map((item) => ({
      award: item,
      categories: season.categories.filter((entry) => entry.awardId === item.id),
    }))
    .filter((group) => group.categories.length > 0);

  return (
    <section>
      <div className="toolbar">
        <p className="progress">
          {seenCount} of {films.length} seen
        </p>
        <div className="chips" role="group" aria-label="Award">
          <Chip pressed={award === "all"} onClick={() => chooseAward("all")}>
            All
          </Chip>
          {season.awards.map((item) => (
            <Chip key={item.id} pressed={award === item.id} onClick={() => chooseAward(item.id)}>
              <AwardIcon id={item.id} />
              {item.shortName}
            </Chip>
          ))}
        </div>
        <label className="sort">
          <span className="sr">Category</span>
          <select value={category} onChange={(event) => updateParams({ category: event.target.value, page: 1 })}>
            <option value="all">All categories</option>
            {categoryGroups.map((group) => (
              <optgroup key={group.award.id} label={`── ${group.award.name} ──`}>
                {group.categories.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <WatchFilter value={watch} onChange={chooseWatch} />
        <div className="view-toggle" role="group" aria-label="Layout">
          <IconButton label="Grid" pressed={view === "grid"} onClick={() => chooseView("grid")}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="4" y="4" width="6.5" height="6.5" />
              <rect x="13.5" y="4" width="6.5" height="6.5" />
              <rect x="4" y="13.5" width="6.5" height="6.5" />
              <rect x="13.5" y="13.5" width="6.5" height="6.5" />
            </svg>
          </IconButton>
          <IconButton label="List" pressed={view === "list"} onClick={() => chooseView("list")}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="4" y="5" width="4" height="4" />
              <rect x="4" y="15" width="4" height="4" />
              <path d="M11 7h9M11 17h9" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          </IconButton>
        </div>
      </div>

      {oscarsPending ? (
        <p className="empty">
          Oscar nominations arrive {formatMonthDay(selectedAward.nominationsOn)}.
        </p>
      ) : films.length === 0 ? (
        <p className="empty">Nothing matches these filters.</p>
      ) : (
        <>
          <p className="sort-note">
            Sorted by number of nominations
            {pageCount > 1 && ` · ${offset + 1}–${offset + visible.length} of ${films.length}`}
          </p>
          {view === "grid" ? (
            <FilmGrid films={visible} awards={season.awards} watched={watched} toggle={toggle} />
          ) : (
            <FilmList films={visible} offset={offset} awards={season.awards} watched={watched} toggle={toggle} />
          )}
          {pageCount > 1 && <Pager page={page} pageCount={pageCount} onChange={choosePage} />}
        </>
      )}
    </section>
  );
}

function FilmGrid({ films, awards, watched, toggle }) {
  return (
    <div className="grid">
      {films.map((film) => (
        <article className="card" key={film.id}>
          <div className="card-visual">
            <Link to={`/movie/${film.id}`} className="poster-link" aria-label={film.title}>
              <Poster src={film.posterPath} title={film.title} />
            </Link>
            <Marks tallies={film.tallies} awards={awards} />
          </div>
          <div className="card-meta">
            <Link to={`/movie/${film.id}`} className="card-title">
              {film.title}
            </Link>
            {film.year && <span className="year">{film.year}</span>}
            <SeenButton on={Boolean(watched[film.id])} onToggle={() => toggle(film.id)} />
          </div>
        </article>
      ))}
    </div>
  );
}

function FilmList({ films, offset, awards, watched, toggle }) {
  return (
    <ol className="list">
      {films.map((film, index) => (
        <li className="list-row" key={film.id}>
          <Link to={`/movie/${film.id}`} className="poster-link" aria-label={film.title}>
            <Poster src={film.posterPath} title={film.title} className="thumb" />
          </Link>
          <div className="list-title">
            <Link to={`/movie/${film.id}`}>
              <span className="rank">{offset + index + 1}.</span> {film.title}
            </Link>
            {film.year && <span className="year">{film.year}</span>}
          </div>
          <Marks tallies={film.tallies} awards={awards} />
          <SeenButton on={Boolean(watched[film.id])} onToggle={() => toggle(film.id)} />
        </li>
      ))}
    </ol>
  );
}

function Pager({ page, pageCount, onChange }) {
  return (
    <nav className="pager" aria-label="Pages">
      <button type="button" className="chip" disabled={page === 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span>
        Page {page} of {pageCount}
      </span>
      <button type="button" className="chip" disabled={page === pageCount} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </nav>
  );
}

const watchOptions = [
  { value: "all", label: "All films" },
  { value: "seen", label: "Seen" },
  { value: "unseen", label: "To see" },
];

function WatchFilter({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(event) {
      if (event.key === "Escape") setOpen(false);
    }
    function onPointer(event) {
      if (box.current && !box.current.contains(event.target)) setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const current = watchOptions.find((option) => option.value === value);
  return (
    <div className="watch-filter" ref={box}>
      <button
        type="button"
        className={value === "all" ? "icon-button" : "icon-button on"}
        aria-haspopup="true"
        aria-expanded={open}
        title={`Showing: ${current.label}`}
        onClick={() => setOpen((state) => !state)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="3" fill="currentColor" />
        </svg>
        <span className="sr">Watched filter: {current.label}</span>
      </button>
      {open && (
        <div className="popover" role="menu" aria-label="Watched filter">
          {watchOptions.map((option) => (
            <button
              type="button"
              role="menuitemradio"
              aria-checked={value === option.value}
              className={value === option.value ? "popover-item on" : "popover-item"}
              key={option.value}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function IconButton({ label, pressed, onClick, children }) {
  return (
    <button
      type="button"
      className={pressed ? "icon-button on" : "icon-button"}
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function Chip({ pressed, onClick, children }) {
  return (
    <button type="button" className={pressed ? "chip on" : "chip"} aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  );
}
