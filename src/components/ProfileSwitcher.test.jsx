import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ProfileSwitcher from "./ProfileSwitcher";
import { sampleData } from "../test/fixtures";

const setup = (value = "all", extra = {}) => {
  const onChange = vi.fn();
  render(<ProfileSwitcher data={sampleData()} value={value} onChange={onChange} {...extra} />);
  return onChange;
};

describe("ProfileSwitcher", () => {
  it("mostra Juntos e os perfis cadastrados, todos à vista", () => {
    setup();
    const names = screen.getAllByRole("radio").map((r) => r.getAttribute("aria-label"));
    expect(names).toEqual(["Juntos", "Felipe", "Sara", "Outros"]);
    expect(screen.getByRole("radiogroup", { name: "Perfil" })).toBeTruthy();
  });
  it("marca só o perfil ativo", () => {
    setup("p2");
    expect(screen.getAllByRole("radio").map((r) => r.getAttribute("aria-checked"))).toEqual(["false", "false", "true", "false"]);
  });
  it("troca ao clicar, com a chave certa", () => {
    const onChange = setup("all");
    fireEvent.click(screen.getByRole("radio", { name: "Sara" }));
    expect(onChange).toHaveBeenLastCalledWith("p2");
    fireEvent.click(screen.getByRole("radio", { name: "Juntos" }));
    expect(onChange).toHaveBeenLastCalledWith("all");
  });
  it("usa o nome renomeado do perfil", () => {
    const data = sampleData(); data.profiles = data.profiles.map((p) => (p.key === "p1" ? { ...p, name: "Felipe Souza" } : p));
    render(<ProfileSwitcher data={data} value="all" onChange={() => {}} />);
    expect(screen.getByRole("radio", { name: "Felipe Souza" })).toBeTruthy();
  });
  it("é uma faixa só: o ativo mostra o nome e os outros viram círculos com a inicial", () => {
    setup("p2");
    const r = screen.getAllByRole("radio");
    expect(r.map((b) => b.textContent)).toEqual(["J", "F", "Sara", "O"]);
    expect(r.map((b) => b.getAttribute("title"))).toEqual(["Juntos", "Felipe", "Sara", "Outros"]);
  });
  it("com Juntos ativo, o nome dele aparece e os perfis são só inicial", () => {
    setup("all");
    expect(screen.getAllByRole("radio").map((b) => b.textContent)).toEqual(["Juntos", "F", "S", "O"]);
  });
});
