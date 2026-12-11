import { Hono } from "hono";
import type { AppEnv } from "../session";

// Mounted at /api/gym behind requireUser: c.get("userId") is always set. Every query must filter by it.
export const gym = new Hono<AppEnv>();
