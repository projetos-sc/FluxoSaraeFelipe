import { useCallback, useEffect, useRef, useState } from "react";
import { createCloudStore } from "./cloudStore";
import { toDocs, fromDocs } from "./schema";
import { diffDocs, stable } from "./diff";
import { migrateData } from "../../dataConfig";

const DOC_ID = /^(core|list-[A-Za-z]+(-\d+)?|tx-\d{4}-\d{2})$/;
const SAVE_DELAY = 400;
const LOAD_TIMEOUT = 15000;

// Aplica operações (como as de diffDocs) sobre uma cópia dos documentos.
function applyOps(docs, ops) {
  const out = new Map([...docs].map(([id, c]) => [id, { items: { ...(c.items || {}) }, fields: { ...(c.fields || {}) } }]));
  for (const op of ops) {
    const [section, key] = op.path;
    if (!out.has(op.docId)) out.set(op.docId, { items: {}, fields: {} });
    if (op.remove) delete out.get(op.docId)[section][key];
    else out.get(op.docId)[section][key] = op.value;
  }
  return out;
}

const fromServer = (docs) => migrateData(fromDocs(docs));

/**
 * Dados no formato novo (um documento por item/mês). O estado em memória tem o mesmo formato de sempre.
 * Grava só o que mudou e aplica mudanças remotas por documento, sem perder o que ainda não foi gravado.
 */
export function useCloudData({ user, db, appId, enabled = true, deps, onMarkerRemoved }) {
  const [data, setDataState] = useState(null);
  const [status, setStatus] = useState("loading");
  const [syncStatus, setSyncStatus] = useState("connecting");
  const [attempt, setAttempt] = useState(0);

  const genRef = useRef(0);
  const storeRef = useRef(null);
  const serverRef = useRef(new Map()); // o que a nuvem tem (sem o marcador)
  const baseRef = useRef(null); // o mesmo, já "normalizado" como o app o enxerga
  const dataRef = useRef(null);
  const readyRef = useRef(false);
  const timerRef = useRef(null);
  const blockedRef = useRef(false); // o marcador sumiu: outro aparelho voltou ao formato antigo, não se grava mais aqui
  const markerCbRef = useRef(onMarkerRemoved);
  markerCbRef.current = onMarkerRemoved;
  const uid = user?.uid || null;

  const setData = useCallback((updater) => setDataState((prev) => (typeof updater === "function" ? updater(prev) : updater)), []);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    const gen = ++genRef.current;
    clearTimeout(timerRef.current);
    serverRef.current = new Map();
    baseRef.current = null;
    readyRef.current = false;
    blockedRef.current = false;
    setDataState(null);
    setStatus("loading");
    setSyncStatus("connecting");
    if (!enabled || !uid || !db) return undefined;

    const store = createCloudStore({ db, appId, deps });
    storeRef.current = store;
    const live = () => genRef.current === gen;

    const loadTimer = setTimeout(() => {
      if (live() && !readyRef.current) { setStatus("error"); setSyncStatus("error"); }
    }, LOAD_TIMEOUT);

    const unsubscribe = store.subscribe({
      onChanges(changes, info) {
        if (!live()) return;
        const server = new Map(serverRef.current);
        for (const c of changes) {
          if (c.docId === "meta" && c.removed && readyRef.current && !blockedRef.current) {
            blockedRef.current = true;
            clearTimeout(timerRef.current);
            setSyncStatus("error");
            markerCbRef.current?.();
          }
          if (!DOC_ID.test(c.docId)) continue;
          if (c.removed) server.delete(c.docId);
          else server.set(c.docId, c.content);
        }
        serverRef.current = server;
        // Sem o documento "core" não há nada confiável (cache vazio, sem rede): nunca vira dado nem escrita.
        if (!server.has("core")) {
          if (!info.fromCache && !readyRef.current) { clearTimeout(loadTimer); setStatus("error"); setSyncStatus("error"); }
          return;
        }
        const oldBase = baseRef.current;
        const fresh = fromServer(server);
        baseRef.current = toDocs(fresh);
        const firstLoad = !readyRef.current;
        readyRef.current = true;
        setDataState((prev) => {
          let next = fresh;
          if (!firstLoad && prev && oldBase) {
            // O que o usuário mexeu e ainda não foi gravado continua por cima do que veio da nuvem.
            try {
              const pending = diffDocs(oldBase, toDocs(prev));
              if (pending.length) next = fromServer(applyOps(server, pending));
            } catch (e) {
              // Dado local inválido: NUNCA descartar o que o usuário digitou. Fica a tela como está e o erro aparece.
              next = prev;
              setSyncStatus("error");
            }
          }
          return prev && stable(prev) === stable(next) ? prev : next;
        });
        if (firstLoad) { clearTimeout(loadTimer); setStatus("ready"); setSyncStatus("synced"); }
      },
      onError(err) {
        if (!live()) return;
        clearTimeout(loadTimer);
        setStatus(err?.code === "permission-denied" ? "denied" : "error");
        setSyncStatus("error");
      },
    });

    return () => {
      genRef.current += 1;
      clearTimeout(loadTimer);
      clearTimeout(timerRef.current);
      unsubscribe();
    };
  }, [uid, enabled, db, appId, attempt, deps]);

  // Grava só o que mudou, depois de uma pausa nas edições.
  useEffect(() => {
    dataRef.current = data;
    if (!readyRef.current || !data || !baseRef.current || blockedRef.current) return undefined;
    let ops;
    try { ops = diffDocs(baseRef.current, toDocs(data)); } catch (e) { setSyncStatus("error"); return undefined; }
    if (!ops.length) return undefined;
    setSyncStatus("saving");
    const gen = genRef.current;
    timerRef.current = setTimeout(async () => {
      if (genRef.current !== gen || !baseRef.current || blockedRef.current) return;
      let toSend;
      try { toSend = diffDocs(baseRef.current, toDocs(dataRef.current)); } catch (e) { setSyncStatus("error"); return; }
      if (!toSend.length) { setSyncStatus("synced"); return; }
      const before = baseRef.current;
      baseRef.current = applyOps(before, toSend);
      try {
        await storeRef.current.commit(toSend);
        if (genRef.current === gen) setSyncStatus("synced");
      } catch (e) {
        if (genRef.current !== gen) return;
        baseRef.current = before; // a próxima edição tenta de novo tudo o que ficou pendente
        console.error("Falha ao gravar", e);
        setSyncStatus("error");
      }
    }, SAVE_DELAY);
    return () => clearTimeout(timerRef.current);
  }, [data]);

  return { data, setData, status, syncStatus, retry };
}
