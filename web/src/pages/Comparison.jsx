import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { countLabel, publicPath } from "../api.js";
import { loadBallot, loadMovie, loadPerson } from "../ballot.js";
import { comparisonChoices, comparisonGroups, filmsOf, rolesOf } from "../compare.js";
import { BackLink } from "../components/BackLink.jsx";

const LOADERS = { movie: loadMovie, person: loadPerson };

export function Comparison({ type }) {
  const [params, setParams] = useSearchParams();
  const [ballot, setBallot] = useState(null);
  const [pair, setPair] = useState([undefined, undefined]);
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(null);
  const [query, setQuery] = useState("");
  const [hint, setHint] = useState("");
  const ids = parseIds(params.get("ids"));

  useEffect(() => {
    let ignore = false;
    setError("");
    loadBallot()
      .then((data) => {
        if (!ignore) setBallot(data);
      })
      .catch(() => {
        if (!ignore) setError("The ballot didn't load.");
      });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    setPair([undefined, undefined]);
    Promise.all(ids.map((id) => (id ? LOADERS[type](id).catch(() => null) : Promise.resolve(null)))).then((next) => {
      if (!ignore) setPair(next);
    });
    return () => {
      ignore = true;
    };
  }, [type, ids[0], ids[1]]);

  useEffect(() => {
    const names = pair.map((entity) => entity?.title || entity?.name).filter(Boolean);
    document.title = `${names.length ? `${names.join(" vs ")} · ` : ""}Compare · It's awards season`;
  }, [pair]);

  const ready = pair.every((entity) => entity !== undefined);
  const against = picking == null ? null : pair[picking === 0 ? 1 : 0];
  const choices = useMemo(() => {
    if (!ballot || picking == null) return [];
    const needle = query.trim().toLowerCase();
    return comparisonChoices(ballot, type, against).filter((entity) => {
      if (!needle) return true;
      const label = type === "movie" ? entity.title : entity.name;
      if (label.toLowerCase().includes(needle)) return true;
      return type === "person" && rolesOf(entity).some((role) => role.toLowerCase().includes(needle));
    });
  }, [ballot, picking, type, against, query]);

  function writeIds(next) {
    const value = formatIds(next);
    const paramsNext = new URLSearchParams();
    if (value) paramsNext.set("ids", value);
    setParams(paramsNext, { replace: true });
  }

  function choose(id) {
    if (picking == null) return;
    const other = ids[picking === 0 ? 1 : 0];
    if (id === other) return;
    const next = [...ids];
    next[picking] = id;
    writeIds(next);
    setPicking(null);
    setQuery("");
  }

  function clearSlot(slot) {
    const next = [...ids];
    next[slot] = "";
    writeIds(next);
    setPicking(null);
  }

  if (error) return <p className="empty">{error}</p>;

  const backTo = pair[0]
    ? `/${type}/${pair[0].id}`
    : pair[1]
      ? `/${type}/${pair[1].id}`
      : "/";

  return (
    <article className="compare">
      <BackLink to={backTo}>{pair[0] ? pair[0].title || pair[0].name : pair[1] ? pair[1].title || pair[1].name : "All films"}</BackLink>
      <h1>Compare</h1>
      <div className="cmp-cards">
        {[0, 1].map((slot) => (
          <Slot
            key={slot}
            type={type}
            entity={ready ? pair[slot] : undefined}
            missing={Boolean(ids[slot]) && ready && !pair[slot]}
            picking={picking === slot}
            onPick={() => {
              setPicking((current) => (current === slot ? null : slot));
              setQuery("");
            }}
            onClear={() => clearSlot(slot)}
          />
        ))}
      </div>
      {picking != null && (
        <Picker
          type={type}
          query={query}
          onQuery={setQuery}
          choices={choices}
          selectedId={ids[picking]}
          blockedId={ids[picking === 0 ? 1 : 0]}
          onChoose={choose}
        />
      )}
      {picking == null && ready && <Groups groups={comparisonGroups(type, pair[0], pair[1])} onHint={setHint} />}
      {hint && <Hint text={hint} onClose={() => setHint("")} />}
    </article>
  );
}

function parseIds(raw) {
  if (!raw) return ["", ""];
  const [left = "", right = ""] = raw.split(",");
  return [left, right === left ? "" : right];
}

function formatIds(pair) {
  if (!pair[0] && !pair[1]) return "";
  if (!pair[1]) return pair[0];
  return `${pair[0]},${pair[1]}`;
}

function Slot({ type, entity, missing, picking, onPick, onClear }) {
  if (entity === undefined) {
    return <div className="cmp-card cmp-pending" aria-hidden="true" />;
  }
  if (!entity) {
    return (
      <button type="button" className={picking ? "cmp-empty-slot on" : "cmp-empty-slot"} onClick={onPick}>
        <span className="cmp-plus" aria-hidden="true">
          +
        </span>
        <span>{type === "movie" ? "Select a film" : "Select a person"}</span>
        {missing && <small>That one isn't on the ballot.</small>}
      </button>
    );
  }
  const name = entity.title || entity.name;
  const films = type === "person" ? filmsOf(entity) : [];
  const subtitle =
    type === "movie"
      ? entity.year || "Film"
      : films.length === 1
        ? films[0].title
        : films.length > 1
          ? `${films.length} films`
          : "Person";
  return (
    <div className="cmp-card">
      <button type="button" className="cmp-icon clear" aria-label={`Remove ${name}`} onClick={onClear}>
        <CloseIcon />
      </button>
      <button type="button" className={picking ? "cmp-icon replace on" : "cmp-icon replace"} aria-label={`Replace ${name}`} onClick={onPick}>
        <ReplaceIcon />
      </button>
      <Portrait src={type === "movie" ? entity.posterPath : entity.photoPath} name={name} wide={type === "movie"} />
      <strong>
        <Link to={`/${type}/${entity.id}`}>{name}</Link>
      </strong>
      <small>{subtitle}</small>
    </div>
  );
}

function Groups({ groups, onHint }) {
  return groups.map((group) => (
    <section className="cmp-group" key={group.id}>
      <h2>{group.title}</h2>
      <div className="cmp-rows">
        {group.rows.map((item) => {
          const shared = sharedCategoryIds(item);
          const expanded = Boolean(item.left?.groups || item.right?.groups);
          return (
            <div className="cmp-row" key={item.id}>
              <Value side="left" item={item} shared={shared} />
              {item.hint ? (
                <button type="button" className="cmp-label cmp-hint" onClick={() => onHint(item.hint)}>
                  {item.label}
                </button>
              ) : (
                <span className={expanded ? "cmp-label strong" : "cmp-label"}>{item.label}</span>
              )}
              <Value side="right" item={item} shared={shared} />
            </div>
          );
        })}
      </div>
    </section>
  ));
}

function Hint({ text, onClose }) {
  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="info-layer" onClick={onClose}>
      <div
        className="info-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="About this row"
        onClick={(event) => event.stopPropagation()}
      >
        <p>{text}</p>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

function sharedCategoryIds(item) {
  const ids = (pack) => (pack?.groups || []).flatMap((group) => group.items.map((entry) => entry.categoryId));
  const right = new Set(ids(item.right));
  return new Set(ids(item.left).filter((id) => right.has(id)));
}

function asNumber(value) {
  if (typeof value === "number") return value;
  if (value && typeof value.total === "number") return value.total;
  return null;
}

function Value({ side, item, shared }) {
  const value = side === "left" ? item.left : item.right;
  const other = side === "left" ? item.right : item.left;
  const valueNumber = asNumber(value);
  const otherNumber = asNumber(other);
  const best = item.numeric && valueNumber != null && otherNumber != null && valueNumber > otherNumber;
  return (
    <div className={`cmp-value ${side}${best && typeof value === "number" ? " best" : ""}`}>
      <Cell value={value} best={best} shared={shared} />
    </div>
  );
}

function Cell({ value, best = false, shared }) {
  if (value && Array.isArray(value.groups)) return <NominationList value={value} best={best} shared={shared} />;
  if (Array.isArray(value)) {
    if (!value.length) return <span className="cmp-dash">—</span>;
    return (
      <span className="cmp-stack">
        {value.map((item) => (
          <Link key={item.id} to={item.title ? `/movie/${item.id}` : `/person/${item.id}`}>
            {item.title || item.name}
          </Link>
        ))}
      </span>
    );
  }
  if (value == null || value === "") return <span className="cmp-dash">—</span>;
  return <span>{typeof value === "number" && !Number.isInteger(value) ? value.toFixed(1) : value}</span>;
}

function NominationList({ value, best, shared }) {
  return (
    <span className="cmp-noms">
      <span className={best ? "cmp-noms-total best" : "cmp-noms-total"}>{value.total}</span>
      {value.groups.map((group, index) => (
        <span className={index > 0 ? "cmp-film-group split" : "cmp-film-group"} key={group.id}>
          {group.title && <Link to={`/movie/${group.id}`}>{group.title}</Link>}
          {group.items.map((item) => (
            <span
              className={`cmp-nom${item.isWinner ? " win" : ""}${shared?.has(item.categoryId) ? " shared" : ""}`}
              key={item.id}
            >
              {item.award} · {item.category}
              {item.detail ? <em>{item.detail}</em> : null}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

function Picker({ type, query, onQuery, choices, selectedId, blockedId, onChoose }) {
  const noun = type === "movie" ? "film" : "person";
  return (
    <div className="cmp-picker">
      <label className="sr" htmlFor="compare-search">
        Search a {noun} to compare
      </label>
      <input
        id="compare-search"
        type="search"
        value={query}
        placeholder={type === "movie" ? "Search a film" : "Search a person"}
        onChange={(event) => onQuery(event.target.value)}
      />
      <div className="cmp-choices" role="listbox" aria-label={`Choose a ${noun}`}>
        {choices.length === 0 && <p className="cmp-note">No matches</p>}
        {choices.map((entity) => {
          const name = entity.title || entity.name;
          const blocked = entity.id === blockedId;
          return (
            <button
              type="button"
              role="option"
              aria-selected={entity.id === selectedId}
              className={entity.id === selectedId ? "cmp-choice on" : "cmp-choice"}
              key={entity.id}
              disabled={blocked}
              onClick={() => onChoose(entity.id)}
            >
              <Portrait src={type === "movie" ? entity.posterPath : entity.photoPath} name={name} wide={type === "movie"} />
              <span>
                <strong>{name}</strong>
                <small>
                  {type === "movie"
                    ? [entity.year, countLabel(entity.totalNominations, "nomination")].filter(Boolean).join(" · ")
                    : [rolesOf(entity).join(", "), countLabel(entity.totalNominations, "nomination")].filter(Boolean).join(" · ")}
                </small>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Portrait({ src, name, wide }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return <img className={wide ? "cmp-photo wide" : "cmp-photo"} src={publicPath(src)} alt="" onError={() => setFailed(true)} />;
  }
  return (
    <span className={wide ? "cmp-photo wide monogram" : "cmp-photo monogram"} aria-hidden="true">
      {name.slice(0, 1)}
    </span>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function ReplaceIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 8H7l3.5-3.5M4 16h13L13.5 19.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M17.5 4.5 21 8l-3.5 3.5M6.5 12.5 3 16l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
