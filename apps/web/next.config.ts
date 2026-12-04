import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@obmen/shared"],
  output: "standalone",
};

export default config;
