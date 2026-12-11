import { Hono } from "hono";
import type { AppEnv } from "../session";

// Mounted at /api/progreso behind requireUser: c.get("userId") is always set. Every query must filter by it.
export const progreso = new Hono<AppEnv>();
