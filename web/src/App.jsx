import { Link, Route, Routes } from "react-router-dom";
import { publicPath } from "./api.js";
import { Search } from "./components/Search.jsx";
import { Home } from "./pages/Home.jsx";
import { Movie } from "./pages/Movie.jsx";
import { Person } from "./pages/Person.jsx";

export function App() {
  return (
    <div className="shell">
      <header className="top">
        <Link to="/" className="wordmark" aria-label="It's awards season, 2026–27">
          <span className="laurel" aria-hidden="true" />
          <span className="wordmark-text" aria-hidden="true">
            <span className="wordmark-line">It's awards season</span>
            <small>2026–27</small>
          </span>
          <span className="laurel laurel-right" aria-hidden="true" />
        </Link>
        <Search />
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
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
