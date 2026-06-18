import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// https://vite.dev/config/  +  https://vitest.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // Simulate a browser environment so we can render React components in tests.
    environment: "jsdom",
    // Allow describe/it/expect without importing them in every test file.
    globals: true,
    // Runs once before the test suite (registers jest-dom matchers).
    setupFiles: "./src/test/setup.ts",
  },
});
