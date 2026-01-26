import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", 
        hostname: "cdn11.bigcommerce.com" 
      },
      {
        protocol: 'https',
        hostname: '**.bigcommerce.com',
      },
    ],
  },
};

export default nextConfig;
