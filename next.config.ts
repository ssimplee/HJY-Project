import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Staff scans upload 1-2 photos per item. They are resized to <= 1280px in the browser first,
    // so a few MB is plenty (default is 1 MB).
    serverActions: { bodySizeLimit: "8mb" },
  },
};

export default nextConfig;
