import { useCallback, useState } from "react";

export const WATCHED_KEY = "itsawardsseason:watched:2027";
export const VIEW_KEY = "itsawardsseason:view";

export function loadWatched() {
  try {
    const parsed = JSON.parse(localStorage.getItem(WATCHED_KEY) || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed;
  } catch {
    return {};
  }
}

export function useWatched() {
  const [watched, setWatched] = useState(loadWatched);
  const toggle = useCallback((id) => {
    setWatched((current) => {
      const next = { ...current };
      if (next[id]) delete next[id];
      else next[id] = true;
      localStorage.setItem(WATCHED_KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  return { watched, toggle };
}
