// Repository invariants, on Node's own runner with no dependencies:
//   npm run test:invariants
// Each test holds a rule a build would not catch on its own. They read source
// files only, so they also run in the frontend's prebuild gate.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, extname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { projects } from "../frontend/src/content/projects.ts";
import { PERSON, SITE } from "../frontend/src/content/site.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

const walk = (dir: string, keep: (path: string) => boolean): string[] =>
  readdirSync(join(ROOT, dir)).flatMap((name) => {
    const path = `${dir}/${name}`;
    return statSync(join(ROOT, path)).isDirectory() ? walk(path, keep) : keep(path) ? [path] : [];
  });

// What git holds, and what is new and not ignored.
const tracked = () =>
  execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" })
    .split("\0")
    .filter((file) => file && existsSync(join(ROOT, file)));

// ----- Colour ----------------------------------------------------------------

const TOKENS = read("frontend/src/styles/tokens.css");
// Each colour names its value in both themes: light-dark(light, dark).
const inTheme = (which: "$1" | "$2") => TOKENS.replace(/light-dark\(((?:#\w+)|(?:rgb\([^)]*\))), ((?:#\w+)|(?:rgb\([^)]*\)))\)/g, which);
const LIGHT = inTheme("$1");
const DARK = inTheme("$2");

const hexTokens = (css: string) => new Map([...css.matchAll(/(--color-[\w-]+):\s*(#[0-9a-f]{6});/gi)].map(([, name, hex]) => [name!, hex!.toLowerCase()]));

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const SURFACES = ["--color-bg", "--color-bg-turned", "--color-surface", "--color-sunk"];
const TEXT = [
  "--color-ink-strong",
  "--color-ink",
  "--color-ink-soft",
  "--color-ink-muted",
  "--color-accent",
  "--color-accent-hover",
  "--color-success",
  "--color-warning",
  "--color-danger",
];
const LINES = ["--color-rule-strong", "--color-field"];

for (const [theme, css] of [
  ["light", LIGHT],
  ["dark", DARK],
] as const) {
  test(`${theme} theme: every text colour is 7:1 on every surface, and control borders 3:1`, () => {
    const tokens = hexTokens(css);
    const get = (name: string) => {
      const value = tokens.get(name);
      assert.ok(value, `${name} is not set as a hex colour in the ${theme} block of tokens.css`);
      return value;
    };
    for (const ink of TEXT) {
      for (const surface of SURFACES) {
        const ratio = contrast(get(ink), get(surface));
        assert.ok(ratio >= 7, `${theme}: ${ink} on ${surface} is ${ratio.toFixed(2)}:1, under 7:1`);
      }
    }
    for (const line of LINES) {
      for (const surface of ["--color-bg", "--color-bg-turned", "--color-surface"]) {
        const ratio = contrast(get(line), get(surface));
        assert.ok(ratio >= 3, `${theme}: ${line} on ${surface} is ${ratio.toFixed(2)}:1, under the 3:1 WCAG 1.4.11 asks of a control's boundary`);
      }
    }
    assert.ok(contrast(get("--color-accent-ink"), get("--color-accent")) >= 7, `${theme}: button text on the accent is under 7:1`);
  });
}

// The dock's words stand on glass (.glass in components.css), and what is under
// it scrolls: the page, a heading, a filled button. A lens may lie between.
for (const [theme, css] of [
  ["light", LIGHT],
  ["dark", DARK],
] as const) {
  test(`${theme} theme: the dock's words are 7:1 on its glass, whatever is under it`, () => {
    const tokens = hexTokens(css);
    const over = (name: string, under: string) => {
      const [r, g, b, alpha] = css
        .match(new RegExp(`${name}: rgb\\((\\d+) (\\d+) (\\d+) / ([\\d.]+)\\)`))!
        .slice(1)
        .map(Number);
      const mix = [r!, g!, b!].map((part, i) => Math.round(part * alpha! + parseInt(under.slice(1 + 2 * i, 3 + 2 * i), 16) * (1 - alpha!)));
      return `#${mix.map((part) => part.toString(16).padStart(2, "0")).join("")}`;
    };
    for (const under of ["--color-bg", "--color-bg-turned", "--color-surface", "--color-ink-strong", "--color-accent"]) {
      const glass = over("--glass", tokens.get(under)!);
      for (const ground of [glass, over("--glass-lens", glass)]) {
        const ratio = contrast(tokens.get("--color-ink-strong")!, ground);
        assert.ok(ratio >= 7, `${theme}: the dock's words over ${under} are ${ratio.toFixed(2)}:1, under 7:1`);
      }
    }
  });
}

test("stylesheets take every colour from the tokens", () => {
  const literal = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|\b(?:white|black)\b(?![-\w])/i;
  const sheets = walk("frontend/src", (path) => extname(path) === ".css" && !path.endsWith("styles/tokens.css"));
  assert.ok(sheets.length >= 8, "expected the stylesheets under frontend/src");
  for (const path of sheets) {
    const css = read(path).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const declaration of css.split(/[;{}]/)) {
      // Paper's token values are the one literal print.css may hold.
      if (path.endsWith("styles/print.css") && /^\s*--color-[\w-]+:/.test(declaration)) continue;
      const found = declaration.match(literal);
      assert.ok(!found, `${path} writes the colour "${found?.[0]}"; use a token from styles/tokens.css`);
    }
  }
});

test("the theme-color metas match each theme's page colour", () => {
  const html = read("frontend/index.html");
  const meta = (scheme: string) =>
    html.match(new RegExp(`<meta name="theme-color" media="\\(prefers-color-scheme: ${scheme}\\)" content="(#[0-9a-f]{6})"`, "i"))?.[1];
  assert.equal(meta("light")?.toLowerCase(), hexTokens(LIGHT).get("--color-bg"));
  assert.equal(meta("dark")?.toLowerCase(), hexTokens(DARK).get("--color-bg"));
});

// ----- Stylesheets ----------------------------------------------------------

// Imported nowhere, a stylesheet never loads; imported twice, it ships twice.
// Component styles are @imported by styles/index.css so they are in the one
// stylesheet every prerendered page links.
test("every stylesheet is loaded exactly once", () => {
  const sheets = walk("frontend/src", (path) => extname(path) === ".css");
  const loads = new Map(sheets.map((path) => [path, 0]));
  const resolve = (from: string, spec: string) => {
    const parts = from.split("/").slice(0, -1);
    for (const segment of spec.split("/")) {
      if (segment === "..") parts.pop();
      else if (segment !== ".") parts.push(segment);
    }
    return parts.join("/");
  };
  for (const path of walk("frontend/src", (p) => /\.(css|tsx?)$/.test(p))) {
    const source = read(path);
    const pattern = extname(path) === ".css" ? /^\s*@import\s+"([^"]+)";/gm : /^\s*import\s+"([^"]+\.css)";/gm;
    for (const [, spec] of source.matchAll(pattern)) {
      const target = spec!.startsWith("@/") ? `frontend/src/${spec!.slice(2)}` : resolve(path, spec!);
      assert.ok(loads.has(target), `${path} loads ${spec}, which is not a stylesheet under frontend/src`);
      loads.set(target, loads.get(target)! + 1);
    }
  }
  loads.delete("frontend/src/styles/index.css");
  for (const [path, count] of loads) assert.equal(count, 1, `${path} is loaded ${count} times`);
  assert.match(read("frontend/src/main.tsx"), /import "@\/styles\/index\.css";/, "main.tsx must import styles/index.css");
});

// ----- Security headers -----------------------------------------------------

test("the CSP allows no inline script or style, and the page holds none", () => {
  const csp = read("frontend/public/_headers").match(/Content-Security-Policy: (.+)/)?.[1] ?? "";
  const directive = (name: string) =>
    csp
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name} `)) ?? "";
  for (const name of ["script-src", "style-src"]) {
    assert.ok(directive(name), `the CSP has no ${name}`);
    assert.doesNotMatch(directive(name), /unsafe-inline|unsafe-eval/, `${name} must not allow inline code`);
  }
  // Beyond this origin: Cloudflare Web Analytics (head.ts), the beacon's
  // script and the endpoint it reports a page view to; and Cloudflare
  // Turnstile (useTurnstile.ts), its script and the frame it draws its
  // widget in.
  assert.equal(
    directive("script-src"),
    "script-src 'self' https://static.cloudflareinsights.com https://challenges.cloudflare.com",
    "scripts come from this origin, the analytics beacon and Turnstile only"
  );
  assert.equal(directive("frame-src"), "frame-src https://challenges.cloudflare.com", "the only frame is Turnstile's");
  assert.equal(directive("style-src"), "style-src 'self'", "styles come from this origin only");
  assert.equal(
    directive("connect-src"),
    "connect-src 'self' https://cloudflareinsights.com",
    "the contact form posts to its own origin and the beacon to its endpoint; nothing else is needed"
  );
  const html = read("frontend/index.html");
  const inline = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi)].filter(([, attributes]) => !/\bsrc=/.test(attributes!));
  assert.deepEqual(inline, [], "index.html holds an inline script, which the CSP would block");
  // A style attribute in prerendered markup is blocked the same way.
  const jsx = walk("frontend/src", (path) => path.endsWith(".tsx")).filter((path) => /\bstyle=\{/.test(read(path)));
  assert.deepEqual(jsx, [], "these components render a style attribute, which the CSP blocks in prerendered HTML");
});

test("the API sends the same HSTS header as the pages", () => {
  const pages = read("frontend/public/_headers")
    .match(/Strict-Transport-Security: (.+)/)?.[1]
    ?.trim();
  const api = read("frontend/worker/answers.ts").match(/"Strict-Transport-Security": "([^"]+)"/)?.[1];
  assert.ok(pages, "public/_headers sets no HSTS header");
  assert.equal(api, pages, "worker/answers.ts and public/_headers state different HSTS values");
});

// ----- Demo films -----------------------------------------------------------

// The elements of a WebM file up to its first frames: each has an id, whose first
// byte tells how long it is, and a size written in the same way.
const HOLDS_OTHERS = new Set(["18538067", "1549a966", "1654ae6b", "ae"]); // the whole, what it is, its tracks, a track
const CLUSTER = "1f43b675";
function headerOf(file: string) {
  const bytes = readFileSync(join(ROOT, file));
  const found: { id: string; body: Buffer }[] = [];
  const read = (from: number, to: number) => {
    let at = from;
    while (at < to) {
      const idLength = Math.clz32(bytes[at]!) - 23;
      const id = bytes.toString("hex", at, at + idLength);
      at += idLength;
      const sizeLength = Math.clz32(bytes[at]!) - 23;
      const size = Number(BigInt(`0x${bytes.toString("hex", at, at + sizeLength)}`) & ((1n << BigInt(7 * sizeLength)) - 1n));
      at += sizeLength;
      found.push({ id, body: bytes.subarray(at, at + size) });
      if (id === CLUSTER) return;
      if (HOLDS_OTHERS.has(id)) {
        read(at, Math.min(to, at + size));
        if (found.at(-1)!.id === CLUSTER) return;
      }
      at += size;
    }
  };
  read(0, bytes.length);
  const all = (id: string) => found.filter((element) => element.id === id).map(({ body }) => body);
  return { size: bytes.length, all, has: (id: string) => all(id).length > 0 };
}

test("each project has a demo film and its poster in both languages, and there is no other", () => {
  const wanted = projects.flatMap(({ slug }) => [slug, `${slug}.it`]).flatMap((name) => [`${name}.webm`, `${name}.webp`]);
  assert.deepEqual(readdirSync(join(ROOT, "frontend/src/assets/demos")).sort(), wanted.sort());
});

// Nobody waits for one or watches it to the end otherwise, and a page that begins to speak is closed.
test("a demo film is under 45 seconds and 3 MB, and silent", () => {
  for (const film of walk("frontend/src/assets/demos", (path) => extname(path) === ".webm")) {
    const { size, all } = headerOf(film);
    assert.ok(size < 3_000_000, `${film} is ${(size / 1e6).toFixed(1)} MB`);
    const [length] = all("4489");
    assert.ok(length, `${film} does not say how long it is`);
    const tick = all("2ad7b1")[0]?.readUIntBE(0, all("2ad7b1")[0]!.length) ?? 1_000_000; // nanoseconds
    const seconds = ((length.length === 8 ? length.readDoubleBE() : length.readFloatBE()) * tick) / 1e9;
    assert.ok(seconds > 5 && seconds < 45, `${film} is ${seconds.toFixed(1)} seconds long`);
    assert.deepEqual(
      all("83").map((kind) => kind[0]),
      [1],
      `${film} must hold one track, of pictures`
    );
  }
});

// With the index at the end, where FFmpeg puts it unless told otherwise, WebKit
// fails when a visitor jumps ahead as soon as the video starts.
test("a film's index comes before its frames", () => {
  const films = walk("frontend/src/assets", (path) => extname(path) === ".webm");
  assert.ok(films.length > 0);
  for (const film of films) {
    const { has } = headerOf(film);
    assert.ok(has(CLUSTER), `${film} holds no frames`);
    assert.ok(has("1c53bb6b"), `${film}: its index belongs in front (docs/design.md, Generated assets)`);
  }
});

// ----- Deployment -----------------------------------------------------------

test("the Worker publishes the build, runs the API first, and names one origin", () => {
  const config = read("frontend/wrangler.jsonc");
  const value = (key: string) => config.match(new RegExp(`"${key}":\\s*"([^"]+)"`))?.[1];
  assert.equal(value("directory"), "./dist", "assets.directory must be the Vite build output");
  // With "404-page" the host answers them itself, and gives a missing file in
  // /assets/ the year-long cache rule of the files that are there.
  assert.equal(value("not_found_handling"), "none", "unknown paths must reach the Worker, which serves dist/404.html");
  assert.equal(value("binding"), "ASSETS", "the Worker reaches the build through the ASSETS binding");
  assert.ok(existsSync(join(ROOT, "frontend", value("main") ?? "missing")), "wrangler.jsonc main must point at the Worker entry");
  assert.match(
    config,
    /"run_worker_first":\s*\[\s*"\/api\/\*",\s*"\/assets\/\*\.webm"\s*\]/,
    "only /api/* and the videos should reach the Worker before the assets"
  );
  assert.match(config, /"workers_dev":\s*false/, "workers_dev: false keeps the site off a second, workers.dev address");
  assert.doesNotMatch(config, /"account_id"/, "the account comes from a repository variable, not this public file");
  const domain = config.match(/"pattern":\s*"([^"]+)",\s*"custom_domain":\s*true/)?.[1];
  assert.equal(`https://${domain}`, SITE.url, "the first custom domain must be SITE.url");
  assert.equal(read(".github/workflows/deploy.yml").match(/^\s*SITE_URL:\s*(\S+)$/m)?.[1], SITE.url, "deploy.yml verifies a different origin than SITE.url");
});

// Wrangler is not a dependency of the site (it would add a large native
// binary to every npm ci). It has its own manifest and lockfile in deploy/,
// so the deploy and local work run one version, with every package under it
// pinned by hash; `npx wrangler@x` pins the top package and nothing below it.
test("Wrangler comes from deploy/, pinned by a lockfile, and from nowhere else", () => {
  const manifest = JSON.parse(read("deploy/package.json"));
  const pinned: string = manifest.devDependencies?.wrangler ?? "";
  assert.match(pinned, /^\d+\.\d+\.\d+$/, "deploy/package.json must name one exact Wrangler version");
  const lock = JSON.parse(read("deploy/package-lock.json"));
  assert.equal(lock.packages["node_modules/wrangler"]?.version, pinned, "deploy/package-lock.json holds another Wrangler version");
  const site = JSON.parse(read("frontend/package.json"));
  assert.ok(!site.dependencies?.wrangler && !site.devDependencies?.wrangler, "wrangler belongs in deploy/package.json, not the site's");
  const elsewhere = /npx\s+(--yes\s+)?wrangler|wrangler-action/;
  for (const file of [".github/workflows/deploy.yml", "frontend/package.json", "package.json", "docs/deployment.md", "docs/development.md", "README.md"]) {
    assert.doesNotMatch(read(file), elsewhere, `${file} fetches Wrangler outside the lockfile`);
  }
});

// A lockfile is thousands of lines nobody reads in a pull request, and one of
// them is enough to fetch a package from somewhere else.
test("every package in both lockfiles comes from the npm registry, pinned by a hash", () => {
  for (const file of ["frontend/package-lock.json", "deploy/package-lock.json"]) {
    const packages = Object.entries<{ integrity?: string; resolved?: string }>(JSON.parse(read(file)).packages).filter(([name]) => name);
    assert.ok(packages.length > 0, `${file} holds no package`);
    for (const [name, { integrity, resolved }] of packages) {
      assert.match(integrity ?? "", /^sha512-/, `${name} has no SHA-512 hash in ${file}`);
      assert.ok(resolved?.startsWith("https://registry.npmjs.org/"), `${name} in ${file} does not come from the npm registry`);
    }
  }
});

// ----- Workflows --------------------------------------------------------------

const workflows = readdirSync(join(ROOT, ".github/workflows")).map((file) => ({ file, text: read(`.github/workflows/${file}`) }));
// Each job of a workflow: its id and its lines.
const jobsOf = (text: string) => {
  const [, jobs = ""] = text.split(/^jobs:\n/m);
  return jobs
    .split(/^(?= {2}[\w-]+:\n)/m)
    .filter((part) => /^ {2}[\w-]+:\n/.test(part))
    .map((part) => ({ id: part.match(/[\w-]+/)![0], body: part }));
};

// A tag can be moved to other code after it was read, and a token left in the
// checkout can be used by every step after it.
test("workflows pin each action to a commit, may only read, and keep no token in the checkout", () => {
  for (const { file, text } of workflows) {
    assert.match(text, /^permissions:\n {2}contents: read\n\n/m, `${file} must start from contents: read and nothing else`);
    assert.doesNotMatch(text, /^\s+[\w-]+: write\s*$/m, `${file} asks for a permission to write`);
    for (const [line, action] of text.matchAll(/^\s*(?:- )?uses: (\S+).*$/gm)) {
      if (action!.startsWith("./")) continue;
      assert.match(line, /@[0-9a-f]{40} # v\d+\.\d+\.\d+$/, `${file}: "${line.trim()}" is not a full commit SHA with its version beside it`);
    }
    const checkouts = text.split("actions/checkout@").length - 1;
    assert.equal(text.split("persist-credentials: false").length - 1, checkouts, `${file}: a checkout leaves its token behind`);
  }
});

test("every job has a time limit", () => {
  for (const { file, text } of workflows) {
    const jobs = jobsOf(text);
    assert.ok(jobs.length > 0, `no job found in ${file}`);
    for (const { id, body } of jobs) assert.match(body, /^ {4}(?:timeout-minutes: \d+|uses: \.\/.+)$/m, `${file}: ${id} may run for GitHub's six hours`);
  }
});

// The ruleset on main knows the checks by these names. The site is published
// only by the last job, once all the others have passed.
test("the checks main waits for are the jobs of ci.yml, and only they lead to a deploy", () => {
  const ci = jobsOf(read(".github/workflows/ci.yml"));
  // webkit stands for its parts: see the test below.
  const checks = ci.filter(({ id }) => id !== "deploy" && id !== "webkit-parts");
  const names = checks.map(({ body }) => body.match(/^ {4}name: (.+)$/m)![1]!);
  const rules = read("docs/deployment.md").match(/^## The rules on `main`\n([\s\S]*?)^## /m)![1]!;
  const required = [...rules.matchAll(/^- `(.+)`$/gm)].map(([, name]) => name!);
  assert.deepEqual(names.sort(), required.sort(), "a job of ci.yml and the list in docs/deployment.md differ: the ruleset on main has to name the jobs as they are");
  const deploy = ci.find(({ id }) => id === "deploy")!.body;
  assert.deepEqual(
    deploy
      .match(/needs: \[(.+)\]/)![1]!
      .split(", ")
      .sort(),
    checks.map(({ id }) => id).sort(),
    "the deploy must wait for every check"
  );
  assert.deepEqual([...read(".github/workflows/deploy.yml").matchAll(/^ {2}(workflow_\w+|push|pull_request\w*|schedule):/gm)].map(([, event]) => event), ["workflow_call"]);
  for (const { file, text } of workflows) if (file !== "ci.yml") assert.doesNotMatch(text, /uses: .*deploy\.yml/, `${file} deploys without the checks`);
});

// A skipped check counts as passed on a pull request, and the result of a
// matrix can say success while one of its jobs is still failed.
test("WebKit's check is green only when every part of it has passed", () => {
  const text = read(".github/workflows/ci.yml");
  const jobs = jobsOf(text);
  const body = (id: string) => jobs.find((job) => job.id === id)!.body;
  assert.doesNotMatch(text, /continue-on-error/, "a step or a job of ci.yml may fail unseen");
  assert.deepEqual(jobs.filter((job) => /^ {4}strategy:/m.test(job.body)).map(({ id }) => id), ["webkit-parts"], "only webkit asks each job of a matrix for its own result");

  const parts = body("webkit-parts");
  const numbers = parts.match(/^ {8}part: \[(.+)\]$/m)![1]!.split(", ").map(Number);
  assert.deepEqual(numbers, numbers.map((_, index) => index + 1), "a part is missing, so its tests never run");
  assert.match(parts, /^ {6}PARTS: \$\{\{ strategy\.job-total \}\}$/m, "the tests must be divided by the number of parts there are");
  for (const n of numbers) assert.match(parts, new RegExp(`^ {6}part-${n}: \\$\\{\\{ steps\\.passed\\.outputs\\.part-${n} \\}\\}$`, "m"), `part ${n} does not hand on that it has passed`);
  assert.match(parts, /^ {6}- \*suite\n(?:.*\n)*? {6}- name: .+\n {8}id: passed\n {8}run: echo "part-\$PART=passed" >> "\$GITHUB_OUTPUT"\n/m, "a part may say that it has passed only after its tests, and on no condition");

  const gate = body("webkit");
  assert.match(gate, /^ {4}needs: webkit-parts\n {4}if: always\(\)$/m, "without always() this check is skipped when a part fails, and skipped counts as passed");
  assert.match(gate, /^ {10}RESULT: \$\{\{ needs\.webkit-parts\.result \}\}$/m);
  for (const n of numbers) assert.match(gate, new RegExp(`^ {10}PART_${n}: \\$\\{\\{ needs\\.webkit-parts\\.outputs\\.part-${n} \\}\\}$`, "m"));
  const asked = `test "$RESULT ${numbers.map((n) => `$PART_${n}`).join(" ")}" = "success ${numbers.map(() => "passed").join(" ")}"`;
  assert.equal(gate.trimEnd().split("\n").at(-1)!.trim(), asked, "the gate must ask for the result and for every part");
});

// A package's install script runs with whatever the job holds, before any
// check has passed.
test("no workflow installs packages with their install scripts", () => {
  for (const { file, text } of workflows) {
    for (const line of text.split("\n").filter((line) => !line.trim().startsWith("#") && /\bnpm\b.*\s(?:ci|i|install)\b/.test(line))) {
      assert.match(line, /--ignore-scripts/, `${file}: "${line.trim()}" runs install scripts`);
    }
  }
});

// .nvmrc is the one pin: local work, CI and the deploy read it.
test("the Node version is pinned once and every engines range admits it", () => {
  const nvmrc = Number(read(".nvmrc").trim());
  for (const file of readdirSync(join(ROOT, ".github/workflows"))) {
    const workflow = read(`.github/workflows/${file}`);
    assert.doesNotMatch(workflow, /^\s*node-version:/m, `${file} hardcodes a Node version; use node-version-file: ".nvmrc"`);
    const setups = workflow.split("actions/setup-node@").length - 1;
    const pinned = (workflow.match(/node-version-file:\s*"?\.nvmrc"?/g) ?? []).length;
    assert.equal(pinned, setups, `${file}: every setup-node step must read .nvmrc`);
  }
  for (const file of ["package.json", "frontend/package.json", "deploy/package.json"]) {
    const range: string = JSON.parse(read(file)).engines?.node ?? "";
    const admits = range.split("||").some((part) => {
      const match = part.trim().match(/^(>=|\^)(\d+)\.\d+\.\d+$/);
      assert.ok(match, `cannot read the engines range "${range}" in ${file}`);
      return match[1] === ">=" ? nvmrc >= Number(match[2]) : nvmrc === Number(match[2]);
    });
    assert.ok(admits, `${file} engines.node "${range}" does not admit Node ${nvmrc}`);
  }
});

// npm's .cmd launchers on Windows break in a folder whose path holds "&", so a
// script starts a tool by its entry file: node node_modules/<tool>/...
test("npm scripts start every tool through node", () => {
  for (const file of ["package.json", "frontend/package.json", "deploy/package.json"]) {
    for (const [name, script] of Object.entries<string>(JSON.parse(read(file)).scripts)) {
      for (const command of script.split("&&")) {
        assert.match(command.trim(), /^(node|npm) /, `${file}: "${name}" runs "${command.trim()}"`);
      }
    }
  }
});

test("both manifests and the newest changelog release name one version", () => {
  const released = read("CHANGELOG.md").match(/^## \[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}$/m)?.[1];
  for (const file of ["package.json", "frontend/package.json"]) {
    assert.equal(JSON.parse(read(file)).version, released, `${file} and the newest release in CHANGELOG.md differ`);
  }
});

// ----- Code that Node runs without a bundler ---------------------------------

// The tests, the prerender and the Worker load these with Node's type
// stripping, which needs relative imports with their .ts extension.
test("the shared modules import only relative .ts files", () => {
  const modules = [
    ...walk("frontend/src/content", (path) => path.endsWith(".ts")),
    ...walk("frontend/src/shared", (path) => path.endsWith(".ts")),
    "frontend/src/routes.ts",
    "frontend/src/meta.ts",
    "frontend/src/head.ts",
  ];
  for (const path of modules) {
    for (const [, spec] of read(path).matchAll(/^\s*(?:import|export)\s[^;]*?from\s+"([^"]+)"/gm)) {
      assert.match(spec!, /^\.\.?\/.+\.ts$/, `${path} imports "${spec}"; use a relative path ending in .ts`);
    }
  }
});

// ----- Documents --------------------------------------------------------------

// A heading's address on GitHub.
const slug = (heading: string) =>
  heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .trim()
    .replace(/ /g, "-");
const proseOf = (path: string) => read(path).replace(/^```[\s\S]*?^```/gm, "");

// links.yml asks the web once a week. A file that was moved is known here.
test("every link from one document to another leads to a file and a heading that are there", () => {
  const documents = tracked().filter((file) => extname(file) === ".md");
  assert.ok(documents.length >= 8, "expected the documents of the repository");
  for (const file of documents) {
    for (const [, link] of proseOf(file).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(?:https?|mailto):/.test(link!)) continue;
      const [path = "", heading] = link!.split("#");
      const target = path ? posix.normalize(posix.join(dirname(file), path)) : file;
      assert.ok(existsSync(join(ROOT, target)), `${file} links to ${link}, which is not there`);
      if (!heading) continue;
      const headings = [...proseOf(target).matchAll(/^#{1,6} (.+)$/gm)].map(([, text]) => slug(text!));
      assert.ok(headings.includes(heading), `${file} links to ${link}, and ${basename(target)} has no such heading`);
    }
  }
});

// The prerender writes security.txt from site.ts. The two documents hold the
// same addresses as text.
test("a report reaches the same person from every document", () => {
  assert.ok(read("SECURITY.md").includes(`mailto:${PERSON.email}`) && read("SECURITY.md").includes(`${SITE.repository}/security/advisories/new`), "SECURITY.md and security.txt name different ways to report");
  assert.ok(read("CODE_OF_CONDUCT.md").includes(PERSON.email), "CODE_OF_CONDUCT.md names another address than site.ts");
});

// ----- House style ------------------------------------------------------------

test("no file uses an em dash", () => {
  const EM_DASH = String.fromCharCode(0x2014);
  const BINARY = new Set([".png", ".jpg", ".ico", ".webp", ".avif", ".webm", ".woff2", ".pdf"]);
  const files = tracked().filter((file) => !BINARY.has(extname(file).toLowerCase()));
  const hits = files.flatMap((file) =>
    read(file)
      .split("\n")
      .flatMap((line, i) => (line.includes(EM_DASH) ? [`${file}:${i + 1}`] : []))
  );
  assert.deepEqual(hits, [], "Rewrite these lines with a colon, comma or full stop.");
});
