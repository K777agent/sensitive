import type { NextConfig } from "next";

// 정적 내보내기 (SPEC 7.1). cacheComponents / partialPrefetching 은
// output: 'export' 와 함께 쓸 수 없어 끈다 (Next.js static-exports 문서).
const nextConfig: NextConfig = {
  output: "export",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
