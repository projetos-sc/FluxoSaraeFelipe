import { useEffect, useRef, useState } from "react";
import { doc, setDoc, onSnapshot, getDoc, getDocFromServer } from "firebase/firestore";
import { DEFAULT_STATE, migrateData } from "../../dataConfig";
import { LOCAL_GOOD_BACKUP_KEY, LOCAL_PREVIOUS_BACKUP_KEY, clonePersistedData, hasMeaningfulUserData, readLocalBackup, writeLocalBackup } from "../localBackup";
import { db, appId, LEGACY_APP_IDS } from "../firebase";

/**
 * Formato antigo: um único documento (finances/shared_state) com o estado inteiro.
 * É o comportamento de sempre, movido do App sem mudanças; só roda quando "enabled".
 */
export function useLegacyData({ user: userProp, enabled = true, showToast }) {
  const user = enabled ? userProp : null;
  const uid = user?.uid || null;
  const [data, setData] = useState(null);
  const [ready, setReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState("connecting");
  const [loadError, setLoadError] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const skipNextSave = useRef(true);
  const saveTimer = useRef(null);
  const hasHydratedFromServer = useRef(false);
  const lastPersistedDataRef = useRef(null);

  useEffect(() => {
    // A cada troca de conta (ou saída) a tela começa limpa: nada da conta anterior fica.
    hasHydratedFromServer.current = false;
    lastPersistedDataRef.current = null;
    skipNextSave.current = true;
    setData(null);
    setReady(false);
    setLoadError(false);
    setAccessDenied(false);
    if (!user || !db) return;
    let active = true;
    let loadTimer = null;
    const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'finances', 'shared_state');
    const backupRef = doc(db, 'artifacts', appId, 'public', 'data', 'finances', 'shared_state_backup_weekly');

    const hydrate = async (snapshot) => {
      if (!active) return;
      hasHydratedFromServer.current = false;
      skipNextSave.current = true;

      let hydratedData;

      if (snapshot.exists()) {
        const serverData = snapshot.data();
        const profiles = Array.isArray(serverData.profiles) && serverData.profiles.length
          ? (serverData.profiles.some((p) => p.key === "p3")
            ? serverData.profiles
            : [...serverData.profiles, { key: "p3", name: "Outros" }])
          : DEFAULT_STATE.profiles;
        const initialBalances = { ...DEFAULT_STATE.initialBalances, ...(serverData.initialBalances || {}) };
        hydratedData = migrateData({ ...serverData, profiles, initialBalances });

        // Proteção de recuperação: se a nuvem estiver vazia, procurar a última cópia segura.
        let recoveredFromLegacyCloud = false;

        if (!hasMeaningfulUserData(hydratedData)) {
          try {
            const cloudBackup = await getDoc(backupRef);
            if (!active) return;
            if (cloudBackup.exists()) {
              const candidate = migrateData(cloudBackup.data());
              if (hasMeaningfulUserData(candidate)) hydratedData = candidate;
            }
          } catch (e) {
            console.warn("Não foi possível consultar o backup da nuvem:", e);
          }
        }

        // Compatibilidade com as versões anteriores do aplicativo.
        // O projeto usava IDs de documento diferentes no mesmo Firebase.
        // Nunca substitui dados válidos da produção. Só consulta os legados quando a produção está vazia.
        if (!hasMeaningfulUserData(hydratedData)) {
          for (const legacyAppId of LEGACY_APP_IDS) {
            try {
              const legacyRef = doc(db, "artifacts", legacyAppId, "public", "data", "finances", "shared_state");
              const legacySnap = await getDoc(legacyRef);
              if (!active) return;

              if (legacySnap.exists()) {
                const candidate = migrateData(legacySnap.data());
                if (hasMeaningfulUserData(candidate)) {
                  hydratedData = candidate;
                  recoveredFromLegacyCloud = true;
                  console.info("Dados recuperados do Firestore legado:", legacyAppId);
                  break;
                }
              }

              if (!hasMeaningfulUserData(hydratedData)) {
                const legacyBackupRef = doc(db, "artifacts", legacyAppId, "public", "data", "finances", "shared_state_backup_weekly");
                const legacyBackupSnap = await getDoc(legacyBackupRef);
                if (!active) return;
                if (legacyBackupSnap.exists()) {
                  const backupCandidate = migrateData(legacyBackupSnap.data());
                  if (hasMeaningfulUserData(backupCandidate)) {
                    hydratedData = backupCandidate;
                    recoveredFromLegacyCloud = true;
                    console.info("Dados recuperados do backup Firestore legado:", legacyAppId);
                    break;
                  }
                }
              }
            } catch (e) {
              console.warn("Não foi possível consultar a origem legada:", legacyAppId, e);
            }
          }
        }

        if (!hasMeaningfulUserData(hydratedData)) {
          const localBackup = readLocalBackup(LOCAL_PREVIOUS_BACKUP_KEY) || readLocalBackup(LOCAL_GOOD_BACKUP_KEY);
          if (localBackup) hydratedData = migrateData(localBackup);
        }

        // Só recupera a nuvem automaticamente quando existe uma cópia realmente útil.
        // Dados legados/localizados só são promovidos para a produção quando a produção estava vazia.
        if (hasMeaningfulUserData(hydratedData) && (!hasMeaningfulUserData(migrateData({ ...serverData, profiles, initialBalances })) || recoveredFromLegacyCloud)) {
          if (!active) return;
          await setDoc(docRef, hydratedData);
          if (!active) return;
        }
      } else {
        const localBackup = readLocalBackup(LOCAL_PREVIOUS_BACKUP_KEY) || readLocalBackup(LOCAL_GOOD_BACKUP_KEY);
        if (localBackup) {
          hydratedData = migrateData(localBackup);
          if (!active) return;
          await setDoc(docRef, hydratedData);
          if (!active) return;
        } else {
          hydratedData = migrateData(DEFAULT_STATE);
          // Documento novo: somente aqui o estado padrão pode ser criado.
          if (!active) return;
          await setDoc(docRef, hydratedData);
          if (!active) return;
        }
      }

      if (!active) return;
      clearTimeout(loadTimer);
      lastPersistedDataRef.current = clonePersistedData(hydratedData);
      writeLocalBackup(LOCAL_GOOD_BACKUP_KEY, hydratedData);
      setData(hydratedData);
      setReady(true);
      hasHydratedFromServer.current = true;
      setSyncStatus("synced");
    };

    // Sem resposta do servidor em 15 s: mostra erro em vez de ficar carregando para sempre.
    loadTimer = setTimeout(() => {
      if (active && !hasHydratedFromServer.current) { setSyncStatus("error"); setLoadError(true); setReady(true); }
    }, 15000);

    // includeMetadataChanges: sem isso o SDK NÃO avisa de novo quando o servidor confirma os mesmos dados
    // que já estavam no cache, e o app ficaria esperando para sempre (erro de carregamento depois de 15 s).
    let lastRaw = null;
    const unsubscribe = onSnapshot(docRef, { includeMetadataChanges: true }, (snapshot) => {
      if (!active) return;
      // Um snapshot vindo do cache (vazio ou possivelmente velho) NÃO é a nuvem: nunca vira dado nem escrita.
      if (snapshot.metadata?.fromCache) return;
      // Evento só de metadados (mesmos dados já carregados): nada a fazer.
      const raw = snapshot.exists() ? JSON.stringify(snapshot.data()) : "";
      if (hasHydratedFromServer.current && raw === lastRaw) return;
      lastRaw = raw;
      hydrate(snapshot).catch((err) => {
        if (!active) return;
        console.error("Hydration error", err);
        setSyncStatus("error");
        setLoadError(true);
        setReady(true);
      });
    }, (err) => {
      if (!active) return;
      console.error("Sync error", err);
      if (err?.code === "permission-denied") setAccessDenied(true);
      else setLoadError(true);
      setSyncStatus("error");
      setReady(true);
    });

    return () => { active = false; clearTimeout(loadTimer); unsubscribe(); };
  }, [uid]);

  useEffect(() => {
    if (!ready || !data || !user || !db || !hasHydratedFromServer.current) return;
    if (skipNextSave.current) { skipNextSave.current = false; return; }

    const pendingData = clonePersistedData(data);
    const previousData = lastPersistedDataRef.current;

    // Uma queda de um estado com dados para um estado totalmente vazio sem ação explícita
    // é tratada como provável sobrescrita acidental e não é enviada à nuvem.
    if (previousData && hasMeaningfulUserData(previousData) && !hasMeaningfulUserData(pendingData)) {
      writeLocalBackup(LOCAL_PREVIOUS_BACKUP_KEY, previousData);
      setData(clonePersistedData(previousData));
      setSyncStatus("error");
      showToast("Alteração bloqueada para proteger seus dados.");
      return;
    }

    setSyncStatus("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'finances', 'shared_state');
        const backupRef = doc(db, 'artifacts', appId, 'public', 'data', 'finances', 'shared_state_backup_weekly');

        // Outro aparelho pode ter migrado para o formato novo depois que este abriu. Gravar aqui criaria
        // edições invisíveis (e a volta ao formato antigo as sobrescreveria). Confere o marcador no servidor
        // antes de gravar; sem conseguir conferir, não grava.
        try {
          const marker = await getDocFromServer(doc(db, 'artifacts', appId, 'public', 'data', 'v2', 'meta'));
          if (marker.exists()) {
            setSyncStatus("error");
            showToast("Seus dados foram migrados para o formato novo. Recarregando…");
            setTimeout(() => window.location.reload(), 2500);
            return;
          }
        } catch (markerError) {
          console.warn("Não foi possível conferir o formato de armazenamento; nada foi gravado:", markerError);
          setSyncStatus("error");
          return;
        }

        if (previousData && hasMeaningfulUserData(previousData)) {
          writeLocalBackup(LOCAL_PREVIOUS_BACKUP_KEY, previousData);
          try {
            // Backup fica uma versão atrás do estado principal, permitindo recuperação.
            await setDoc(backupRef, clonePersistedData(previousData));
          } catch (backupError) {
            console.warn("Backup da nuvem falhou; salvamento principal continuará:", backupError);
          }
        }

        await setDoc(docRef, pendingData);
        lastPersistedDataRef.current = clonePersistedData(pendingData);
        writeLocalBackup(LOCAL_GOOD_BACKUP_KEY, pendingData);

        // Mantém também a cópia em nuvem atualizada após cada salvamento bem-sucedido.
        // Assim, mesmo o primeiro lançamento/ativo cadastrado já possui uma segunda cópia recuperável.
        try {
          await setDoc(backupRef, clonePersistedData(pendingData));
        } catch (backupError) {
          console.warn("Não foi possível atualizar o backup atual da nuvem:", backupError);
        }

        setSyncStatus("synced");
      } catch(e) {
        console.error("Save err", e);
        setSyncStatus("error");
      }
    }, 1000);
    return () => clearTimeout(saveTimer.current);
  }, [data, ready, uid]);


  return { data, setData, ready, syncStatus, loadError, accessDenied, skipNextSave };
}
