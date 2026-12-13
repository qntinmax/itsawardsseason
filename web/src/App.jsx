import { useEffect } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { publicPath } from "./api.js";
import { Search } from "./components/Search.jsx";
import { Article } from "./pages/Article.jsx";
import { Comparison } from "./pages/Comparison.jsx";
import { Home } from "./pages/Home.jsx";
import { Journal } from "./pages/Journal.jsx";
import { Movie } from "./pages/Movie.jsx";
import { Person } from "./pages/Person.jsx";

export function App() {
  return (
    <div className="shell">
      <StripSlash />
      <header className="top">
        <Link to="/" className="wordmark">
          <span className="laurel" aria-hidden="true" />
          <span className="wordmark-text">
            <span className="wordmark-line">It's awards season</span>
            <small>2026–27</small>
          </span>
          <span className="laurel laurel-right" aria-hidden="true" />
        </Link>
        <Search />
        <nav className="sections" aria-label="Sections">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "section-link on" : "section-link")}>
            Films
          </NavLink>
          <NavLink to="/articles" className={({ isActive }) => (isActive ? "section-link on" : "section-link")}>
            Articles
          </NavLink>
        </nav>
      </header>
      <p className="site-line">Follow, track, and compare the awards contenders.</p>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/articles" element={<Journal />} />
          <Route path="/articles/:slug" element={<Article />} />
          <Route path="/movie/comparison" element={<Comparison type="movie" />} />
          <Route path="/person/comparison" element={<Comparison type="person" />} />
          <Route path="/movie/:slug" element={<Movie />} />
          <Route path="/person/:slug" element={<Person />} />
          <Route path="*" element={<p className="empty">That page isn't on the ballot.</p>} />
        </Routes>
      </main>
      <footer>
        <p>Seen marks stay in this browser.</p>
        <a className="tmdb-credit" href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">
          <img src={publicPath("tmdb.svg")} alt="The Movie Database" />
          <span>This product uses the TMDB API but is not endorsed or certified by TMDB.</span>
        </a>
      </footer>
    </div>
  );
}

function StripSlash() {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (location.pathname.length > 1 && location.pathname.endsWith("/")) {
      navigate(`${location.pathname.replace(/\/+$/, "")}${location.search}`, { replace: true });
    }
  }, [location, navigate]);
  return null;
}
