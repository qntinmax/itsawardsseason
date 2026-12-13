import { Link } from "react-router-dom";

export function CompareLink({ type, id }) {
  const noun = type === "movie" ? "films" : "people";
  return (
    <Link className="compare-entry" to={`/${type}/comparison?ids=${id}`}>
      <span className="compare-short">Compare</span>
      <span className="compare-long">Compare {noun}</span>
    </Link>
  );
}
