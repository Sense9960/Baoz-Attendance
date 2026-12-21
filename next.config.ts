import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A stray package-lock.json in the home folder made Next.js pick the wrong workspace root.
  outputFileTracingRoot: __dirname,
};

export default nextConfig;
