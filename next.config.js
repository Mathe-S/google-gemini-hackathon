/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";

/** @type {import("next").NextConfig} */
const config = {
  webpack: (config, { isServer }) => {
    // Configure fallbacks for Node.js modules that don't exist in browser environment
    // This prevents warnings when bundling libraries like face-api.js and node-fetch
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false, // face-api.js tries to import fs for Node.js file system operations
        encoding: false, // node-fetch's optional dependency for text encoding
      };
    }
    return config;
  },
};

export default config;
