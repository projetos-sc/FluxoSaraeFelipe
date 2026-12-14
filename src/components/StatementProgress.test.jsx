import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import StatementProgress from "./StatementProgress";

const sum = (totalCents, paidCents) => ({
  totalCents, paidCents, legacyPaid: false, payments: [{ id: "a" }],
  remainingCents: Math.max(0, totalCents - paidCents), overpaidCents: Math.max(0, paidCents - totalCents),
});
const bar = () => screen.getByRole("progressbar", { name: "Fatura paga" });

describe("StatementProgress", () => {
  it("40% pago: barra, Pago e Falta", () => {
    render(<StatementProgress summary={sum(100000, 40000)} testId="t" />);
    expect(bar().getAttribute("aria-valuenow")).toBe("40");
    const line = screen.getByTestId("t").textContent;
    expect(line).toMatch(/Pago.*400,00/);
    expect(line).toMatch(/Falta.*600,00/);
  });
  it("tudo pago: 100% e Quitada, sem Falta", () => {
    render(<StatementProgress summary={sum(100000, 100000)} testId="t" />);
    expect(bar().getAttribute("aria-valuenow")).toBe("100");
    const line = screen.getByTestId("t").textContent;
    expect(line).toMatch(/Quitada/);
    expect(line).not.toMatch(/Falta/);
  });
  it("pago a mais: barra limitada a 100% e aviso do excedente", () => {
    render(<StatementProgress summary={sum(100000, 110000)} testId="t" />);
    expect(bar().getAttribute("aria-valuenow")).toBe("100");
    const line = screen.getByTestId("t").textContent;
    expect(line).toMatch(/Pago a mais.*100,00/);
    expect(line).not.toMatch(/Falta/);
  });
  it("mês sem compras mas com pagamentos: 100% e pago a mais, sem dividir por zero", () => {
    render(<StatementProgress summary={sum(0, 40000)} testId="t" />);
    expect(bar().getAttribute("aria-valuenow")).toBe("100");
    expect(screen.getByTestId("t").textContent).toMatch(/Pago a mais.*400,00/);
  });
  it("arredonda para o inteiro mais próximo (1/3 = 33%)", () => {
    render(<StatementProgress summary={sum(30000, 10000)} testId="t" />);
    expect(bar().getAttribute("aria-valuenow")).toBe("33");
  });
});
