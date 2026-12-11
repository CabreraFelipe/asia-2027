import { Hono } from "hono";
import type { AppEnv } from "../session";

// Mounted at /api/dieta behind requireUser: c.get("userId") is always set. Every query must filter by it.
export const dieta = new Hono<AppEnv>();
