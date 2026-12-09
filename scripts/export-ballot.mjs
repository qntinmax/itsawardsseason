import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildBallot } from "../shared/ballot.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, "web", "public", "ballot.json");
fs.writeFileSync(target, JSON.stringify(buildBallot(path.join(root, "data"))));
console.log(`wrote ${target}`);
