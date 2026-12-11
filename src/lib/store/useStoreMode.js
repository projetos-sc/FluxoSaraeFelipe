import { useEffect, useState } from "react";
import { createCloudStore } from "./cloudStore";

/**
 * Descobre qual formato de armazenamento vale: "legacy" (documento único) ou "cloud" (um documento por item).
 * Lê o marcador direto do servidor. Falha de rede NUNCA vira "legacy": vira "error" (nada é gravado).
 */
export function useStoreMode({ user, db, appId, deps }) {
  const uid = user?.uid || null;
  const [mode, setMode] = useState("checking");

  useEffect(() => {
    setMode("checking");
    if (!uid || !db) return undefined;
    let active = true;
    createCloudStore({ db, appId, deps })
      .readMarker()
      .then((marker) => { if (active) setMode(marker ? "cloud" : "legacy"); })
      .catch((err) => { if (active) setMode(err?.code === "permission-denied" ? "denied" : "error"); });
    return () => { active = false; };
  }, [uid, db, appId, deps]);

  return mode;
}
