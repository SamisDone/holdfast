import type { NextConfig } from "next";

const config: NextConfig = {
  // Otherwise Next may pick a parent folder that also has a lockfile.
  turbopack: { root: import.meta.dirname },
  // Docker Desktop does not pass file change events into the container.
  watchOptions: { pollIntervalMs: 1000 },
};

export default config;
