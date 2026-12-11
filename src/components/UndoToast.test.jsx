import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import UndoToast from "./UndoToast";

afterEach(() => vi.useRealTimers());

describe("UndoToast", () => {
  it("1 item: mostra 'Item apagado' e Desfazer chama onUndo", () => {
    const onUndo = vi.fn();
    render(<UndoToast offer={{ id: 1, count: 1 }} onUndo={onUndo} onDismiss={vi.fn()} />);
    expect(screen.getByText("Item apagado")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    expect(onUndo).toHaveBeenCalled();
  });

  it("vários itens: plural", () => {
    render(<UndoToast offer={{ id: 1, count: 3 }} onUndo={vi.fn()} onDismiss={vi.fn()} />);
    expect(screen.getByText("3 itens apagados")).toBeTruthy();
  });

  it("some sozinho depois de 8 segundos", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<UndoToast offer={{ id: 1, count: 1 }} onUndo={vi.fn()} onDismiss={onDismiss} />);
    act(() => { vi.advanceTimersByTime(8100); });
    expect(onDismiss).toHaveBeenCalled();
  });

  it("sem oferta não mostra nada", () => {
    const { container } = render(<UndoToast offer={null} onUndo={vi.fn()} onDismiss={vi.fn()} />);
    expect(container.textContent).toBe("");
  });
});
