import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Recharts (ResponsiveContainer) precisa de ResizeObserver, que o jsdom não tem.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(cleanup);
