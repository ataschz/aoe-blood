import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
export default defineConfig({
  // When it was built, for the workshop panel.
  define: {
    __VERSION__: JSON.stringify(
      new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC",
    ),
  },
  plugins: [viteSingleFile()],
  build: { target: "es2022" },
});
