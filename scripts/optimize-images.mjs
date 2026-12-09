import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PHOTO_WIDTH, POSTER_WIDTH, writeWebp } from "./images.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mediaDir = path.join(root, "media");
const jobs = [
  ["posters", POSTER_WIDTH],
  ["people", PHOTO_WIDTH],
];

let before = 0;
let after = 0;
let count = 0;

for (const [folder, width] of jobs) {
  const dir = path.join(mediaDir, folder);
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".jpg")) continue;
    const source = path.join(dir, name);
    const target = path.join(dir, name.replace(/\.jpg$/, ".webp"));
    const bytes = fs.readFileSync(source);
    before += bytes.length;
    await writeWebp(bytes, target, width);
    after += fs.statSync(target).size;
    fs.unlinkSync(source);
    count += 1;
  }
}

const catalogPath = path.join(root, "data", "catalog.json");
const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
for (const film of Object.values(catalog.films)) {
  if (film.posterPath) film.posterPath = film.posterPath.replace(/\.jpe?g$/, ".webp");
}
for (const person of Object.values(catalog.persons)) {
  if (person.photoPath) person.photoPath = person.photoPath.replace(/\.jpe?g$/, ".webp");
}
fs.writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);

console.log(
  `${count} images, ${(before / 1024 / 1024).toFixed(1)} MB -> ${(after / 1024 / 1024).toFixed(1)} MB`,
);
