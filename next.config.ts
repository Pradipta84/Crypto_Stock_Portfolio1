import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enables React strict mode — double-mounts in dev to surface side-effects.
  // Our store's connect() guard handles this correctly.
  reactStrictMode: true,
  allowedDevOrigins: ['192.168.195.1'],
};

export default nextConfig;
