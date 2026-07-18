import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";

const root = process.cwd();
const ignoredDirectories = new Set([".git", ".vs", "dist", "node_modules"]);
const ignoredFiles = new Set([".env"]);
const textExtensions = new Set(["", ".env", ".example", ".js", ".jsx", ".json", ".md", ".css", ".html", ".yml", ".yaml"]);
const secretPatterns = [
  { label: "OpenAI API key", pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/g },
  { label: "private key", pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g }
];

const findings = [];

function scan(directory) {
  for (const name of readdirSync(directory)) {
    if (ignoredDirectories.has(name) || ignoredFiles.has(name)) continue;
    const path = join(directory, name);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      scan(path);
      continue;
    }
    if (!textExtensions.has(extname(name).toLowerCase()) || stat.size > 1_000_000) continue;
    const contents = readFileSync(path, "utf8");
    for (const { label, pattern } of secretPatterns) {
      pattern.lastIndex = 0;
      if (pattern.test(contents)) findings.push(`${relative(root, path)}: possible ${label}`);
    }
  }
}

scan(root);

if (findings.length) {
  console.error("Potential committed secrets detected:\n" + findings.map((item) => `- ${item}`).join("\n"));
  process.exit(1);
}

console.log("Secret scan passed (local .env intentionally excluded).");
