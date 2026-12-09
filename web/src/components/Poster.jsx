import { useState } from "react";
import { publicPath } from "../api.js";

export function Poster({ src, title, className = "", eager = false }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`poster ${className}`.trim()}>
      {src && !failed ? (
        <img
          src={publicPath(src)}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="monogram" aria-hidden="true">
          {initials(title)}
        </span>
      )}
    </div>
  );
}

function initials(title) {
  return title
    .split(/\s+/)
    .filter((word) => word && !["the", "a", "an", "of", "and"].includes(word.toLowerCase()))
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}
