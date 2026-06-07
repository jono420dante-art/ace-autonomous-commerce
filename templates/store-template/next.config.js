/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_STORE_NAME: "DEFAULT_NICHE",
    NEXT_PUBLIC_PRODUCT: "DEFAULT_PRODUCT",
    NEXT_PUBLIC_STORE_ID: "{{STORE_ID}}",
  },
};

export default nextConfig;
