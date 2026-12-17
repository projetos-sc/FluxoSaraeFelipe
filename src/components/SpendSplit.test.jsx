import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import SpendSplit from "./SpendSplit";

const rows = [
  { key: "p1", name: "Felipe", color: "#1D5FE0", value: 600 },
  { key: "p2", name: "Sara", color: "#9B1FC7", value: 400 },
];

describe("SpendSplit (despesas por pessoa)", () => {
  it("mostra o título, o nome, o valor e a porcentagem de cada um", () => {
    render(<SpendSplit rows={rows} />);
    expect(screen.getByText("Despesas por pessoa")).toBeTruthy();
    const felipe = screen.getByTestId("spend-split-p1");
    expect(felipe.textContent).toMatch(/Felipe/);
    expect(felipe.textContent).toMatch(/600,00/);
    expect(felipe.textContent).toMatch(/60%/);
    const sara = screen.getByTestId("spend-split-p2");
    expect(sara.textContent).toMatch(/Sara/);
    expect(sara.textContent).toMatch(/400,00/);
    expect(sara.textContent).toMatch(/40%/);
  });

  it("a barra tem um trecho por pessoa, na cor dela e com a largura da porcentagem", () => {
    render(<SpendSplit rows={rows} />);
    const bar = screen.getByRole("img");
    expect(bar.getAttribute("aria-label")).toBe("Felipe 60%, Sara 40%");
    const segs = bar.querySelectorAll("[data-seg]");
    expect([...segs].map((s) => s.getAttribute("data-seg"))).toEqual(["p1", "p2"]);
    expect(segs[0].style.width).toBe("60%");
    expect(segs[0].style.backgroundColor).toBeTruthy();
    expect(segs[1].style.width).toBe("40%");
  });

  it("os valores em reais ficam marcados para o botão de ocultar valores", () => {
    render(<SpendSplit rows={rows} />);
    const amounts = document.querySelectorAll(".money-value");
    expect(amounts.length).toBeGreaterThanOrEqual(2);
  });

  it("só uma pessoa com despesa: ela fica com 100% e o trecho da outra some da barra", () => {
    render(<SpendSplit rows={[{ ...rows[0] }, { ...rows[1], value: 0 }]} />);
    expect(screen.getByTestId("spend-split-p1").textContent).toMatch(/100%/);
    expect(screen.getByTestId("spend-split-p2").textContent).toMatch(/0%/);
    expect(screen.getByRole("img").querySelectorAll("[data-seg]")).toHaveLength(1);
  });

  it("sem nenhuma despesa não mostra o cartão", () => {
    const { container } = render(<SpendSplit rows={rows.map((r) => ({ ...r, value: 0 }))} />);
    expect(container.firstChild).toBeNull();
  });
});
