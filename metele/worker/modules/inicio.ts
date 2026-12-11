import { Hono } from "hono";
import type { AppEnv } from "../session";

// Mounted at /api/inicio behind requireUser: c.get("userId") is always set. Every query must filter by it.
export const inicio = new Hono<AppEnv>();
