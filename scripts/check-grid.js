// Lists spacing that is off the 8-point grid (4 is the only half step).
// The scale is described in tailwind.config.js. Run with `npm run grid`.
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
// Drawings and motion helpers, where the numbers are the picture itself.
const SKIP =
  /components\/(brand|anim)\/|PhotoFan|Doorway|HouseLights|PropertyMap|parallax|themed-|hello-wave|collapsible/;

const CLASS =
  /(?<=["'`\s]-?)(?:gap|space|[pm])(?:-?[xytblr])?-(\[[\d.]+px\]|[\d.]+)(?=["'`\s])/g;
const STYLE =
  /\b(?:(?:padding|margin)(?:Horizontal|Vertical|Top|Bottom|Left|Right|Start|End)?|gap|rowGap|columnGap): -?([\d.]+)(?=[,\s}])/g;

const files = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const at = path.join(dir, e.name);
    return e.isDirectory() ? files(at) : at.endsWith(".tsx") ? [at] : [];
  });

// 1 and 2 are nudges that line up icons with text, not spacing.
const onGrid = (px) => px <= 2 || px === 4 || px % 8 === 0;

let count = 0;
for (const file of ["app", "components", "lib"].flatMap((d) => files(path.join(ROOT, d)))) {
  const name = path.relative(ROOT, file).replace(/\\/g, "/");
  if (SKIP.test(name)) continue;
  fs.readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      const off = [
        ...[...line.matchAll(CLASS)].filter(([, v]) =>
          !onGrid(v.startsWith("[") ? parseFloat(v.slice(1)) : Number(v) * 4),
        ),
        ...[...line.matchAll(STYLE)].filter(([, v]) => !onGrid(Number(v))),
      ];
      for (const [text] of off) {
        console.log(`${name}:${i + 1}  ${text}`);
        count += 1;
      }
    });
}
console.log(count ? `\n${count} off the grid` : "Everything is on the grid");
process.exitCode = count ? 1 : 0;
