// Reads the two files of a build that configure the host, for the check of a
// deploy (verify-deploy.mjs) and the browser tests' server (e2e/serve.mjs).
import { readFileSync } from "node:fs";

const linesOf = (file) =>
  readFileSync(file, "utf8")
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trim().startsWith("#"));

// _headers: an unindented path starts a rule, indented "Name: value" lines
// belong to it, and "#" starts a comment. Names are given in lower case.
export function readHeaderRules(file) {
  const rules = [];
  for (const line of linesOf(file)) {
    if (/^\s/.test(line)) {
      const colon = line.indexOf(":");
      rules.at(-1).headers.push([line.slice(0, colon).trim().toLowerCase(), line.slice(colon + 1).trim()]);
    } else {
      rules.push({ pattern: line.trim(), headers: [] });
    }
  }
  return rules;
}

// _redirects: one "from to status" rule a line.
export const readRedirectRules = (file) =>
  linesOf(file).map((line) => {
    const [from, to, status] = line.split(/\s+/);
    return { from, to, status: Number(status) };
  });
