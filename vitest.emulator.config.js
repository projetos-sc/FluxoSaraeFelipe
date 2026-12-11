import { defineConfig } from "vitest/config";

// Testes contra o emulador do Firestore: npm run test:emulator (precisa de Java; o emulador sobe sozinho).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.emu.test.js", "ferramentas/**/*.emu.test.js"],
    testTimeout: 120000,
    hookTimeout: 120000,
    fileParallelism: false,
  },
});
