import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { publicPath } from "../api.js";
import { loadBallot, searchBallot } from "../ballot.js";
import { Poster } from "./Poster.jsx";

export function Search() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const box = useRef(null);

  useEffect(() => {
    const trimmed = query.trim();
    setResults([]);
    if (!trimmed) {
      setLoading(false);
      setOpen(false);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setOpen(true);
      try {
        const ballot = await loadBallot();
        if (!cancelled) setResults(searchBallot(ballot, trimmed));
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 1000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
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
  }, []);

  function openResult(result) {
    navigate(result.type === "person" ? `/person/${result.id}` : `/movie/${result.id}`);
    setQuery("");
    setOpen(false);
    setResults([]);
  }

  return (
    <div className="search" ref={box}>
      <label className="sr" htmlFor="site-search">
        Search people and movies
      </label>
      <input
        id="site-search"
        type="search"
        placeholder="Search a person or movie"
        value={query}
        autoComplete="off"
        onChange={(event) => setQuery(event.target.value)}
        onFocus={() => {
          if (query.trim()) setOpen(true);
        }}
      />
      {open && (
        <div className="search-results" role="listbox" aria-label="Search results">
          {loading && <p className="search-note">Looking through the ballot…</p>}
          {!loading && results.length === 0 && <p className="search-note">No matches</p>}
          {results.map((result) => (
            <button
              type="button"
              className="search-hit"
              role="option"
              key={`${result.type}-${result.id}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => openResult(result)}
            >
              {result.type === "movie" ? (
                <Poster src={result.image} title={result.title} className="thumb" />
              ) : (
                <Face src={result.image} name={result.title} />
              )}
              <span>
                <strong>{result.title}</strong>
                <small>{result.subtitle}</small>
              </span>
              <em>{result.type === "person" ? "Person" : "Film"}</em>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Face({ src, name }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return <img className="face" src={publicPath(src)} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />;
  }
  return (
    <span className="face monogram" aria-hidden="true">
      {name.slice(0, 1)}
    </span>
  );
}
