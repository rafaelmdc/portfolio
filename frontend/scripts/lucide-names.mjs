// Writes cms/lucide_icons.txt: every Lucide icon name (kebab-case) the site can
// render, so the CMS can reject a mistyped feature icon. Run after upgrading
// lucide-react: `pnpm icons:sync`.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { icons } = require("lucide-react");
const dynamic = require("lucide-react/dynamicIconImports");
const pascal = (name) => name.split("-").map((s) => s[0].toUpperCase() + s.slice(1)).join("");

// dynamicIconImports holds the canonical file names; keep those that resolve to
// a component in `icons` (the rest are deprecated aliases).
const names = Object.keys(dynamic.default ?? dynamic).filter((n) => icons[pascal(n)]).sort();
const out = fileURLToPath(new URL("../../cms/lucide_icons.txt", import.meta.url));
writeFileSync(out, names.join("\n") + "\n");
console.log(`${names.length} icons -> ${out}`);
