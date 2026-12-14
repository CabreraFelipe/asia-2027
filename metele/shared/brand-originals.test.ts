import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const approved = {
  "metele_app_icon.svg": "89db0ac1b6776d244734134151215ca2e808a9d8",
  "metele_isotipo_claro.svg": "e668bcc1b39ad8c2959593b187cb7e5ea33bbde2",
  "metele_isotipo_oscuro.svg": "a95e7caf423cfa57e15dee3cfbbaf73be9420360",
  "metele_wordmark_claro.svg": "71d3e9e538d69e20411326f6a2e2c4dff2a027c4",
  "metele_wordmark_oscuro.svg": "0d9639bf29872929779034a1ff6629e1f258fe80"
};
it("preserves every approved SVG byte-for-byte", () => {
  for (const [name, expected] of Object.entries(approved)) {
    const bytes = readFileSync(new URL("../public/brand/" + name, import.meta.url));
    const actual = createHash("sha1").update("blob " + bytes.length + "\0").update(bytes).digest("hex");
    expect(actual, name).toBe(expected);
  }
});
