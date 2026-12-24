import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@obmen/shared"],
  output: "standalone",
  // Фақат синов: янги илованинг браузердаги нусхаси (main'га ўтмайди).
  rewrites: async () => ({ beforeFiles: [], afterFiles: [], fallback: [{ source: "/ilova", destination: "/ilova/index.html" }, { source: "/ilova/:path*", destination: "/ilova/index.html" }] }),
};

export default config;
