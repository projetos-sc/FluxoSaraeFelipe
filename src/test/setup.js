import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// O jsdom não tem ResizeObserver nem layout. O Recharts (ResponsiveContainer) precisa de um tamanho,
// então o stub informa 800x400 assim que o elemento é observado.
globalThis.ResizeObserver = class {
  constructor(callback) {
    this.callback = callback;
  }
  observe(target) {
    this.callback([{ target, contentRect: { width: 800, height: 400 } }], this);
  }
  unobserve() {}
  disconnect() {}
};

afterEach(cleanup);
