import { getJson, publicPath } from "./api.js";

let pending;

export function loadArticles() {
  if (!pending) pending = getJson(publicPath("articles.json"));
  return pending;
}
