/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // Allow Server Actions to be triggered from the gateway origin (localhost:8080)
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:8080"],
    },
  },
};

export default nextConfig;
