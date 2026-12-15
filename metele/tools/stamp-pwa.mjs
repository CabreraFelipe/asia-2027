// Run only after Vite has built both environments. Changes to the client OR worker
// produce a different service-worker script, so browsers detect every new build.
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const client = fileURLToPath(new URL("../dist/client/", import.meta.url));
const worker = fileURLToPath(new URL("../dist/metele/index.js", import.meta.url));
const marker = "__METELE_BUILD__";
const hash = createHash("sha256");
async function visit(dir, prefix = "") {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name, "en"))) {
    const relative = prefix + entry.name;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await visit(path, relative + "/");
    else if (entry.isFile()) {
      const bytes = await readFile(path);
      hash.update(relative + "\0" + bytes.length + "\0");
      hash.update(bytes);
    }
  }
}
await visit(client);
const workerBytes = await readFile(worker);
hash.update("worker/index.js\0" + workerBytes.length + "\0");
hash.update(workerBytes);
const version = hash.digest("hex").slice(0, 24);
const path = join(client, "sw.js");
const source = await readFile(path, "utf8");
if (source.split(marker).length !== 2) throw new Error("Missing or repeated PWA build marker");
await writeFile(path, source.replace(marker, version));
console.log("metele. PWA version:", version);
