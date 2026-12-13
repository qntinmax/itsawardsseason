import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loadArticles } from "../articles.js";

const groups = [
  ["Explainers", "explainer"],
  ["Films", "film"],
  ["People", "person"],
  ["Categories", "category"],
];

export function Journal() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const previous = document.title;
    document.title = "Articles · It's awards season";
    return () => {
      document.title = previous;
    };
  }, []);

  useEffect(() => {
    let cancel = false;
    loadArticles()
      .then((payload) => {
        if (!cancel) setData(payload);
      })
      .catch(() => {
        if (!cancel) setFailed(true);
      });
    return () => {
      cancel = true;
    };
  }, []);

  if (failed) return <p className="empty">The articles didn’t load.</p>;
  if (!data) return <p className="empty">Loading articles…</p>;

  const featured = data.articles.find((article) => article.featured) || data.articles[0];
  return (
    <section className="journal">
      <Link to={`/articles/${featured.slug}`} className="journal-feature">
        <span className="journal-cover" aria-hidden="true">
          <span className="laurel" />
          <strong>{featured.kicker}</strong>
          <span className="laurel laurel-right" />
        </span>
        <span className="journal-feature-copy">
          <h1>{featured.title}</h1>
          <p>{featured.description}</p>
        </span>
      </Link>
      {groups.map(([label, kind]) => {
        const items = data.articles.filter((article) => article.kind === kind && article !== featured);
        if (items.length === 0) return null;
        return (
          <section className="journal-group" key={kind}>
            <h2>{label}</h2>
            <ul className="journal-list">
              {items.map((article) => (
                <li key={article.slug}>
                  <Link to={`/articles/${article.slug}`}>{article.title}</Link>
                  <p>{article.description}</p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </section>
  );
}
