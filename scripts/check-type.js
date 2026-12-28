// Lists text sizes that are off the type scale.
// The scale is described in tailwind.config.js. Run with `npm run type`.
const fs = require("fs");
const path = require("path");
const { theme } = require("../tailwind.config.js");

const ROOT = path.join(__dirname, "..");
// The logo, launch art and map pins set their own sizes.
const SKIP = /AppLaunchScreen|MaintenanceScreen|PLAvatar|PLWordmark|PropertyMap|themed-|hello-wave/;

const SIZES = new Set(Object.values(theme.fontSize).map((v) => parseFloat([v].flat()[0])));
const CLASS = /(?<=["'`\s])text-(?:\[[\d.]+(?:px|rem)\]|xs|sm|base|lg|xl|\dxl)(?=["'`\s])/g;
const STYLE = /\bfontSize: ([^,}\n]+)/g;

const files = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const at = path.join(dir, e.name);
    return e.isDirectory() ? files(at) : at.endsWith(".tsx") ? [at] : [];
  });

let count = 0;
for (const file of ["app", "components", "lib"].flatMap((d) => files(path.join(ROOT, d)))) {
  const name = path.relative(ROOT, file).replace(/\\/g, "/");
  if (SKIP.test(name)) continue;
  fs.readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      const off = [
        ...line.matchAll(CLASS),
        // `size * 0.3` follows the shape it sits in, so only plain numbers count.
        ...[...line.matchAll(STYLE)].filter(
          ([, v]) =>
            !v.includes("*") &&
            (v.match(/(?<![\w.])\d+(\.\d+)?/g) ?? []).some((n) => !SIZES.has(Number(n))),
        ),
      ];
      for (const [text] of off) {
        console.log(`${name}:${i + 1}  ${text.trim()}`);
        count += 1;
      }
    });
}
console.log(count ? `\n${count} off the type scale` : "Every size is on the type scale");
process.exitCode = count ? 1 : 0;
