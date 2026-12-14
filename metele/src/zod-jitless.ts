import { config } from "zod";

// The CSP forbids eval: skip zod's Function() probe instead of tripping it on every page.
config({ jitless: true });
