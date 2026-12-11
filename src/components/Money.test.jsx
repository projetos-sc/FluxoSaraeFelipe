import React from "react";
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { Money } from "./ui";

describe("Money", () => {
  it("é marcado como valor ocultável", () => {
    const { container } = render(<Money value={1234.5} />);
    const el = container.querySelector(".money-value");
    expect(el).not.toBeNull();
    expect(el.textContent).toMatch(/1\.234,50/);
  });
});
