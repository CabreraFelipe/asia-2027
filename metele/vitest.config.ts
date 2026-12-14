import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => {
  const migrations = await readD1Migrations("./drizzle");
  return {
    test: {
      projects: [
        {
          plugins: [
            cloudflareTest({
              wrangler: { configPath: "./wrangler.jsonc" },
              remoteBindings: false, // the AI binding is remote-only: tests pass a fake AI (test/coach.test.ts)
              miniflare: { bindings: { TEST_MIGRATIONS: migrations, DEV_LOGIN: "true", ALLOWED_EMAILS: "" } },
            }),
          ],
          test: { name: "worker", include: ["test/**/*.test.ts"], setupFiles: ["./test/apply-migrations.ts"] },
        },
        { test: { name: "shared", environment: "node", include: ["shared/**/*.test.ts"] } },
      ],
    },
  };
});
