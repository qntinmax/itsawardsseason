import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { loadArticles } from "../articles.js";
import { BackLink } from "../components/BackLink.jsx";

export function Article() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const topic = params.get("topic");
  const [article, setArticle] = useState(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancel = false;
    setArticle(null);
    setMissing(false);
    loadArticles()
      .then((payload) => {
        if (cancel) return;
        const found = payload.articles.find((item) => item.slug === slug);
        if (!found) setMissing(true);
        else setArticle(found);
      })
      .catch(() => {
        if (!cancel) setMissing(true);
      });
    return () => {
      cancel = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!article) return undefined;
    const previous = document.title;
    document.title = `${article.title} · It's awards season`;
    return () => {
      document.title = previous;
    };
  }, [article]);

  useEffect(() => {
    if (!article || !topic) return;
    const el = document.getElementById(topic);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [article, topic]);

  if (missing) return <p className="empty">That article isn’t on the site.</p>;
  if (!article) return <p className="empty">Loading…</p>;

  return (
    <article className="piece">
      <BackLink to="/articles">Articles</BackLink>
      <p className="kicker">{article.kicker}</p>
      <h1>{article.title}</h1>
      <p className="lede">{article.description}</p>
      <nav className="on-this" aria-label="On this article">
        <p className="on-this-title">On this article</p>
        <ul className="topic-list">
          {article.topics.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={topic === item.id ? "on" : undefined}
                onClick={() => setParams({ topic: item.id })}
              >
                {item.question}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {article.topics.map((item) => (
        <section
          key={item.id}
          id={item.id}
          className={topic === item.id ? "topic-block on" : "topic-block"}
        >
          <h2>{item.question}</h2>
          <div dangerouslySetInnerHTML={{ __html: item.html }} />
        </section>
      ))}
    </article>
  );
}
