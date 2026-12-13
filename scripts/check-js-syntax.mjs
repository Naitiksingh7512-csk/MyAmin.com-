import fs from "node:fs";
import { spawnSync } from "node:child_process";

const htmlFiles = ["index.html", "ma-control-9f2c7a61b4e8.html", "amin-control-center.html"];
const jsFiles = ["supabase-auth.js", "booking-calls.js", "admin-command-center.js", "admin-guard.js", "nearby-map.js"];
let failed = false;

function check(source, label) {
  const result = spawnSync(process.execPath, ["--check", "--input-type=module"], {
    input: source,
    encoding: "utf8"
  });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write("\nJavaScript syntax error in " + label + "\n" + (result.stderr || result.stdout));
  } else {
    process.stdout.write("Syntax OK: " + label + "\n");
  }
}

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (let i = 0; i < scripts.length; i++) {
    const attrs = scripts[i][1];
    const code = scripts[i][2];
    if (!code.trim() || /application\/ld\+json/i.test(attrs) || /\bsrc\s*=/.test(attrs)) continue;
    check(code, file + " inline script #" + (i + 1));
  }
}
for (const file of jsFiles) check(fs.readFileSync(file, "utf8"), file);
if (failed) process.exit(1);
