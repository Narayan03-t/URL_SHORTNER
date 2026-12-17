import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import esbuild from "esbuild";

const tmpDir = path.resolve(".test-dist");
fs.mkdirSync(tmpDir, { recursive: true });
const outFile = path.join(tmpDir, "frontend.test.mjs");

// Stub router & main queryClient for SSR component testing in Node
const mockRouterPlugin = {
  name: "mock-router-and-main",
  setup(build) {
    build.onResolve({ filter: /^@tanstack\/react-router$/ }, () => ({
      path: "mock-router",
      namespace: "mock",
    }));
    build.onResolve({ filter: /\.\.\/main$/ }, () => ({
      path: "mock-main",
      namespace: "mock",
    }));
    build.onResolve({ filter: /axiosInstance/ }, () => ({
      path: "mock-axios",
      namespace: "mock",
    }));
    build.onLoad({ filter: /^mock-router$/, namespace: "mock" }, () => ({
      contents: `
        import React from "react";
        export const Link = ({ to, activeProps: _a, inactiveProps: _i, children, ...props }) => React.createElement("a", { href: to, ...props }, children);
        export const useNavigate = () => () => {};
      `,
      loader: "js",
    }));
    build.onLoad({ filter: /^mock-main$/, namespace: "mock" }, () => ({
      contents: `
        import { QueryClient } from "@tanstack/react-query";
        export const queryClient = new QueryClient();
      `,
      loader: "js",
    }));
    build.onLoad({ filter: /^mock-axios$/, namespace: "mock" }, () => ({
      contents: `
        export default {
          get: async () => ({ data: {} }),
          post: async () => ({ data: {} }),
          patch: async () => ({ data: {} }),
          delete: async () => ({ data: {} }),
        };
      `,
      loader: "js",
    }));
  },
};

try {
  await esbuild.build({
    entryPoints: [path.resolve("tests/frontend.test.jsx")],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile: outFile,
    external: [
      "node:*",
      "react",
      "react-dom",
      "react-dom/server",
      "@reduxjs/toolkit",
      "react-redux",
      "@tanstack/react-query",
    ],
    plugins: [mockRouterPlugin],
  });

  const result = spawnSync(process.execPath, ["--test", outFile], {
    stdio: "inherit",
  });
  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
