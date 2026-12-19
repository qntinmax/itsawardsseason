import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { publicPath } from "../api.js";
import { loadPerson } from "../ballot.js";
import { BackLink } from "../components/BackLink.jsx";
import { CompareLink } from "../components/CompareLink.jsx";
import { listSearch, Occurrences, returnLabel, Totals } from "./Movie.jsx";

export function Person() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const listQuery = listSearch(params);
  const [person, setPerson] = useState(null);
  const [error, setError] = useState("");
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    let ignore = false;
    setPerson(null);
    setError("");
    setPhotoFailed(false);
    loadPerson(slug)
      .then((data) => {
        if (ignore) return;
        setPerson(data);
        document.title = `${data.name} · It's awards season`;
      })
      .catch((reason) => {
        if (!ignore) setError(reason.status === 404 ? "That person isn't on a nomination." : "The person didn't load.");
      });
    return () => {
      ignore = true;
    };
  }, [slug]);

  if (error) return <p className="empty">{error}</p>;
  if (!person) return <p className="empty">Loading…</p>;

  return (
    <article>
      <BackLink to={listQuery ? `/?${listQuery}` : "/"}>
        {returnLabel(params, person.occurrences, person.awards)}
      </BackLink>
      <div className="entity">
        {person.photoPath && !photoFailed ? (
          <img
            className="entity-photo"
            src={publicPath(person.photoPath)}
            alt=""
            decoding="async"
            onError={() => setPhotoFailed(true)}
          />
        ) : (
          <div className="entity-photo monogram" aria-hidden="true">
            {person.name.slice(0, 1)}
          </div>
        )}
        <div>
          <div className="title-row">
            <div>
              <h1>{person.name}</h1>
            </div>
            <div>
              <CompareLink type="person" id={person.id} />
            </div>
          </div>
          <Totals
            awards={person.awards}
            tallies={person.tallies}
            totalNominations={person.totalNominations}
            totalWins={person.totalWins}
          />
        </div>
      </div>
      <Occurrences items={person.occurrences} mode="person" search={listQuery} />
    </article>
  );
}
