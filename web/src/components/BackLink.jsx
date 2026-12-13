import { Link } from "react-router-dom";

export function BackLink({ to = "/", children = "All films" }) {
  return (
    <Link to={to} className="back">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M19 12H5M11 6l-6 6 6 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>{children}</span>
    </Link>
  );
}
