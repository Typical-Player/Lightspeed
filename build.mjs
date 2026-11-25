import { transform } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";

const SRC = "frontend";
const OUT = "dist";
const min = (code, loader = "js") =>
    transform(code, { loader, minify: true, target: "es2020" }).then((r) => r.code);
const read = (f) => readFile(`${SRC}/${f}`, "utf8");

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

// Static files (html, icon, assets). JS and CSS are handled below.
await cp(SRC, OUT, { recursive: true, filter: (p) => !/\.(js|css)$/.test(p) });

// Python sources the worker fetches at runtime
for (const dir of ["backend", "ia_models"])
    await cp(dir, `${OUT}/py/${dir}`, {
        recursive: true,
        filter: (p) => !p.includes("__pycache__"),
    });

// One script: classic files concatenated in order (no bundling, so globals survive)
const order = ["animaciones.js", "fondo.js", "juego.js"];
const code = (await Promise.all(order.map(read))).join("\n;\n");
await writeFile(`${OUT}/app.min.js`, await min(code));

await writeFile(`${OUT}/pyworker.js`, await min(await read("pyworker.js")));
await writeFile(`${OUT}/style.css`, await min(await read("style.css"), "css"));

// HTML: replace the 3 local script tags with the single minified one
let html = await read("index.html");
let first = true;
html = html.replace(
    /<script defer src="(animaciones|fondo|juego)\.js"><\/script>\s*/g,
    () => (first ? ((first = false), '<script defer src="app.min.js"></script>\n') : ""),
);
await writeFile(`${OUT}/index.html`, html);