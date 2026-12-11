import { Hono } from "hono";
import type { AppEnv } from "../session";

// Mounted at /api/salud behind requireUser: c.get("userId") is always set. Every query must filter by it.
export const salud = new Hono<AppEnv>();

// Mounted at /api/ingest/health WITHOUT cookie auth: authenticate with the per-user bearer token (health_tokens).
export const saludIngest = new Hono<AppEnv>();
