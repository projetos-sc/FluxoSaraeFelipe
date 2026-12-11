import { describe, it, expect, vi } from "vitest";
import { isPermissionDenied, signInWithGoogle, signOutUser } from "./auth";

const auth = { id: "auth" };
const provider = { id: "provider" };

function deps(popupImpl) {
  return {
    auth,
    provider,
    popup: vi.fn(popupImpl),
    redirect: vi.fn(async () => {}),
  };
}

describe("signInWithGoogle", () => {
  it("devolve signed-in quando o popup funciona", async () => {
    const d = deps(async () => ({}));
    await expect(signInWithGoogle(d)).resolves.toBe("signed-in");
    expect(d.popup).toHaveBeenCalledWith(auth, provider);
    expect(d.redirect).not.toHaveBeenCalled();
  });

  it.each(["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"])(
    "usa redirecionamento quando o popup falha com %s",
    async (code) => {
      const d = deps(async () => { throw { code }; });
      await expect(signInWithGoogle(d)).resolves.toBe("redirecting");
      expect(d.redirect).toHaveBeenCalledTimes(1);
      expect(d.redirect).toHaveBeenCalledWith(auth, provider);
    }
  );

  it.each(["auth/popup-closed-by-user", "auth/cancelled-popup-request"])(
    "devolve cancelled para %s, sem redirecionar",
    async (code) => {
      const d = deps(async () => { throw { code }; });
      await expect(signInWithGoogle(d)).resolves.toBe("cancelled");
      expect(d.redirect).not.toHaveBeenCalled();
    }
  );

  it("relança outros erros", async () => {
    const err = { code: "auth/network-request-failed" };
    const d = deps(async () => { throw err; });
    await expect(signInWithGoogle(d)).rejects.toBe(err);
    expect(d.redirect).not.toHaveBeenCalled();
  });
});

describe("isPermissionDenied", () => {
  it("reconhece os dois códigos", () => {
    expect(isPermissionDenied({ code: "permission-denied" })).toBe(true);
    expect(isPermissionDenied({ code: "firestore/permission-denied" })).toBe(true);
  });
  it.each([[{ code: "unavailable" }], [null], [undefined], ["texto"]])("é falso para %j", (v) => {
    expect(isPermissionDenied(v)).toBe(false);
  });
});

describe("signOutUser", () => {
  it("chama signOut com o auth", async () => {
    const signOut = vi.fn(async () => {});
    await signOutUser({ auth, signOut });
    expect(signOut).toHaveBeenCalledWith(auth);
  });
});
