import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Card } from "./ui";

describe("Card", () => {
  it("repassa onClick e title para a div", () => {
    const onClick = vi.fn();
    render(<Card onClick={onClick} title="Abrir">conteúdo</Card>);
    fireEvent.click(screen.getByTitle("Abrir"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("com onClick vira botão focável e responde ao Enter", () => {
    const onClick = vi.fn();
    render(<Card onClick={onClick}>conteúdo</Card>);
    const el = screen.getByRole("button");
    expect(el.getAttribute("tabindex")).toBe("0");
    fireEvent.keyDown(el, { key: "Enter" });
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("sem onClick não vira botão", () => {
    render(<Card>conteúdo</Card>);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
