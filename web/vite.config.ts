import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteStaticCopy } from "vite-plugin-static-copy";

export default defineConfig({
  base: process.env.VITE_BASE ?? "/",
  plugins: [
    react(),
    viteStaticCopy({
      targets: [
        {
          src: "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
          dest: "ort",
          rename: { stripBase: true },
        },
        {
          src: "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
          dest: "ort",
          rename: { stripBase: true },
        },
      ],
    }),
    {
      name: "drop-bundled-ort-wasm",
      generateBundle(_options, bundle) {
        for (const fileName of Object.keys(bundle)) {
          if (fileName.includes("ort-wasm-simd-threaded") && fileName.endsWith(".wasm")) {
            delete bundle[fileName];
          }
        }
      },
    },
  ],
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
  },
});
