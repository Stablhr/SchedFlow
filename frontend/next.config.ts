import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The old account area lived at /dashboard (with ?tab=); keep bookmarks working.
  async redirects() {
    return [{source: "/dashboard", destination: "/account", permanent: false}];
  },
};

export default nextConfig;
