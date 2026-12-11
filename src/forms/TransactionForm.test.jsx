import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import TransactionForm from "./TransactionForm";
import { sampleData } from "../test/fixtures";

function open() {
  const f = { addItem: vi.fn(), updateItem: vi.fn(), showToast: vi.fn(), onClose: vi.fn() };
  const { container } = render(
    <TransactionForm modal={{ type: "transaction", direction: "out" }} data={sampleData()} month="2026-12" defaultProfile="p1" {...f} />
  );
  return { f, container };
}

describe("TransactionForm: data", () => {
  it("data apagada não salva e avisa", () => {
    const { f, container } = open();
    fireEvent.change(container.querySelector('input[type="date"]'), { target: { value: "" } });
    fireEvent.change(container.querySelector("input:not([type])"), { target: { value: "Mercado" } });
    fireEvent.change(container.querySelector('input[type="number"]'), { target: { value: "10" } });
    fireEvent.click(screen.getByText("Salvar"));
    expect(f.addItem).not.toHaveBeenCalled();
    expect(f.showToast).toHaveBeenCalledWith(expect.stringMatching(/data/i));
  });
});
