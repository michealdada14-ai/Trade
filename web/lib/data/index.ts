import "server-only";
import { mockProvider } from "./mock";
import type { DataProvider } from "./types";

/** Phase 7 swaps this for real services. Nothing else in the site needs to change. */
export const data: DataProvider = mockProvider;
