import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { LayoutDashboard, Receipt, CreditCard, TrendingUp, Settings, Plus, ChevronLeft, ChevronRight, ArrowUpCircle, ArrowDownCircle, Check, Wallet, Sun, Moon } from "lucide-react";
import SettingsTab from "./SettingsCenter";
import MonthNav from "./components/MonthNav";
import ModalRouter from "./forms/ModalRouter";
import Dashboard from "./screens/Dashboard";
import TransactionsTab from "./screens/TransactionsTab";
import CardsTab from "./screens/CardsTab";
import InvestmentsTab from "./screens/InvestmentsTab";
import { BORDER, BORDER_SOFT, CARD_BLUE, COUPLE, EXPENSE, INCOME, INK, MUTED, PANEL_TINT, PAPER, PAPER_TINT, SURFACE, THEMES, profileColor } from "./theme";
import { ProfileBadge } from "./components/ui";
import { currentMonthStr, addMonths, todayStr } from "./lib/dates";
import { runDailyBackup } from "./lib/dailyBackup";
import { shouldRemindExport, markReminded } from "./lib/exportReminder";
import { fmtMonthLabel } from "./lib/format";
import { withCardStatements, toggleStatementPaid } from "./lib/cards";
import { DEFAULT_STATE, migrateData } from "./dataConfig";
import { onAuthStateChanged } from 'firebase/auth';
import { doc, setDoc, onSnapshot, getDoc } from 'firebase/firestore';
import { LOCAL_GOOD_BACKUP_KEY, LOCAL_PREVIOUS_BACKUP_KEY, clearLocalBackups, clonePersistedData, hasMeaningfulUserData, readLocalBackup, writeLocalBackup } from "./lib/localBackup";
import { auth, db, appId, LEGACY_APP_IDS } from "./lib/firebase";
import { loadTheme, saveTheme } from "./lib/prefs";
import { signOutUser } from "./lib/auth";
import LoadErrorScreen from "./screens/LoadErrorScreen";
import LoginScreen from "./screens/LoginScreen";


const FONT_LINK_ID = "fluxo-casal-fonts";

const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

function GlobalFAB({ setModal, isDesktop, isOtherProfile = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const fabRef = useRef(null);
  useEffect(() => {
    const handleClickOutside = (e) => { if (fabRef.current && !fabRef.current.contains(e.target)) setIsOpen(false); };
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);
  const actions = [
    { icon: ArrowUpCircle, label: "Nova Receita", color: INCOME, onClick: () => setModal({ type: "transaction", direction: "in" }) },
    { icon: ArrowDownCircle, label: "Nova Despesa", color: EXPENSE, onClick: () => setModal({ type: "transaction", direction: "out" }) },
    ...(!isOtherProfile ? [{ icon: CreditCard, label: "Compra Cartão", color: CARD_BLUE, onClick: () => setModal({ type: "cardPurchase" }) }] : []),
  ];
  return (
    <div ref={fabRef} className={`fixed ${isDesktop ? 'bottom-8 right-8 absolute' : 'bottom-20 right-4 lg:bottom-8 lg:right-8'} z-40 flex flex-col items-end gap-3`}>
      {isOpen && (
        <div className="flex flex-col gap-2.5 items-end mb-1 animate-in slide-in-from-bottom-3 fade-in duration-200">
          {actions.map((a, i) => (
             <button key={i} onClick={() => { a.onClick(); setIsOpen(false); }} className="flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border cursor-pointer hover:scale-105 active:scale-95 transition-all" style={{ backgroundColor: SURFACE, borderColor: BORDER }}>
               <span className="text-sm font-bold" style={{ color: INK }}>{a.label}</span>
               <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm" style={{ backgroundColor: a.color }}><a.icon size={18} /></div>
             </button>
          ))}
        </div>
      )}
      <button onClick={() => setIsOpen(!isOpen)} className="w-14 h-14 rounded-full flex items-center justify-center shadow-[0_8px_24px_rgba(107,63,202,0.4)] hover:shadow-[0_12px_32px_rgba(107,63,202,0.6)] transition-all duration-300 cursor-pointer active:scale-90" style={{ background: "var(--c-couple-grad)", color: "#fff", transform: isOpen ? 'rotate(45deg)' : 'none' }} title="Adicionar Novo"><Plus size={28} strokeWidth={2.5} /></button>
    </div>
  );
}

export default function App() {
  const [data, setData] = useState(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [moreOpen, setMoreOpen] = useState(false);
  const [settingsContext, setSettingsContext] = useState("dashboard");
  const [profileFilter, setProfileFilter] = useState("all");
  const [month, setMonth] = useState(currentMonthStr());
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  const [syncStatus, setSyncStatus] = useState("connecting");
  const [user, setUser] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const prevUidRef = useRef(null);
  const lastBackupDayRef = useRef(null);
  const remindCheckedRef = useRef(false);
  const [showExportReminder, setShowExportReminder] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [theme, setTheme] = useState("light");
  const [isDesktop, setIsDesktop] = useState(false);
  const containerRef = useRef(null);
  const skipNextSave = useRef(true);
  const saveTimer = useRef(null);
  const hasHydratedFromServer = useRef(false);
  const lastPersistedDataRef = useRef(null);


  useEffect(() => { loadTheme().then((t) => { setTheme(t); }); }, []);

  useEffect(() => {
    const el = containerRef.current; if (!el) return;
    const update = (w) => setIsDesktop(w >= 768);
    update(el.getBoundingClientRect().width);
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver((entries) => { for (const e of entries) update(e.contentRect.width); });
      observer.observe(el);
      return () => observer.disconnect();
    }
  }, [ready]);

  useEffect(() => {
    if (!document.getElementById(FONT_LINK_ID)) {
      const link = document.createElement("link"); link.id = FONT_LINK_ID; link.rel = "stylesheet";
      link.href = "https://fonts.googleapis.com/css2?family=Source+Serif+4:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap";
      document.head.appendChild(link);
    }
  }, []);

  const toggleTheme = useCallback(() => { setTheme((prev) => { const next = prev === "light" ? "dark" : "light"; saveTheme(next); return next; }); }, []);

  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      // Sessão anônima antiga (app antes do login Google) não vale: encerra e pede o Google.
      const next = u && !u.isAnonymous ? u : null;
      if (u && u.isAnonymous) signOutUser().catch(() => {});
      // Saiu ou trocou de conta neste aparelho: as cópias locais da conta anterior não ficam.
      if (prevUidRef.current && prevUidRef.current !== (next ? next.uid : null)) clearLocalBackups();
      prevUidRef.current = next ? next.uid : null;
      setUser(next);
      setAccessDenied(false); setAuthChecked(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    // A cada troca de conta (ou saída) a tela começa limpa: nada da conta anterior fica.
    hasHydratedFromServer.current = false;
    lastPersistedDataRef.current = null;
    skipNextSave.current = true;
    setData(null);
    setReady(false);
    setLoadError(false);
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

      // Cópia diária (melhor esforço): uma por dia, do começo do dia; nunca atrapalha o app.
      const today = todayStr();
      if (lastBackupDayRef.current !== today) {
        lastBackupDayRef.current = today;
        runDailyBackup({ db, appId, data: hydratedData, today }).catch((e) => {
          console.warn("Backup diário não concluído:", e);
          lastBackupDayRef.current = null;
        });
      }
    };

    // Sem resposta do servidor em 15 s: mostra erro em vez de ficar carregando para sempre.
    loadTimer = setTimeout(() => {
      if (active && !hasHydratedFromServer.current) { setSyncStatus("error"); setLoadError(true); setReady(true); }
    }, 15000);

    const unsubscribe = onSnapshot(docRef, (snapshot) => {
      if (!active) return;
      // Sem rede, o SDK entrega um "vazio" vindo do cache. Isso NÃO é a nuvem: nunca pode virar escrita.
      if (!snapshot.exists() && snapshot.metadata?.fromCache) return;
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
  }, [user]);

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
  }, [data, ready, user]);

  useEffect(() => {
    if (!ready || !data || remindCheckedRef.current) return;
    remindCheckedRef.current = true;
    if (shouldRemindExport()) { markReminded(); setShowExportReminder(true); }
  }, [ready, data]);

  const showToast = useCallback((msg) => { setToast(msg); setTimeout(() => setToast(null), 2500); }, []);
  const addItem = useCallback((key, item) => { setData((prev) => ({ ...prev, [key]: [...(prev[key] || []), { id: uid(), ...item }] })); }, []);
  const updateItem = useCallback((key, id, patch) => { setData((prev) => ({ ...prev, [key]: (prev[key] || []).map((it) => (it.id === id ? { ...it, ...patch } : it)) })); }, []);
  const removeItem = useCallback((key, id) => { setData((prev) => ({ ...prev, [key]: (prev[key] || []).filter((it) => it.id !== id) })); }, []);

  // Faturas de cartão são derivadas a cada mudança; as telas leem viewData, Ajustes e formulários leem data.
  const viewData = useMemo(() => (data && data.profiles ? withCardStatements(data) : data), [data]);
  const togglePaidStatement = useCallback((cardId, m) => setData((prev) => toggleStatementPaid(prev, cardId, m)), []);

  if (!authChecked) {
    return <div className="min-h-[520px] h-screen" style={{ backgroundColor: PAPER }} />;
  }
  if (!user || accessDenied) {
    return <LoginScreen deniedEmail={accessDenied ? user?.email : null} onSignOut={signOutUser} />;
  }

  if (loadError) {
    return <LoadErrorScreen onRetry={() => window.location.reload()} onSignOut={signOutUser} />;
  }

  if (!ready || !data || !data.profiles) {
    return (
      <div className="min-h-[520px] h-screen flex flex-col items-center justify-center w-full" style={{ backgroundColor: PAPER }}>
        <div className="flex flex-col items-center gap-5">
           <div className="w-12 h-12 rounded-full border-4 border-t-transparent animate-spin shadow-md" style={{ borderColor: `${COUPLE}33`, borderTopColor: COUPLE }} />
           <p style={{ color: MUTED, fontFamily: "'Inter', sans-serif" }} className="text-sm font-semibold animate-pulse tracking-wide">Carregando Nuvem Firebase...</p>
        </div>
      </div>
    );
  }


  const profileName = (key) => (data.profiles || []).find((p) => p.key === key)?.name || key;
  const isOtherProfile = profileFilter === "p3";

  const NAV = [
    { key: "dashboard", label: "Início", icon: LayoutDashboard },
    { key: "transactions", label: "Lançamentos", icon: Receipt },
    { key: "cards", label: "Cartões", icon: CreditCard },
  ];
  const PRIMARY_NAV = [
    ...NAV,
    { key: "investments", label: "Investimentos", icon: TrendingUp },
  ];
  const PROFILE_NAV = isOtherProfile ? NAV.filter((n) => ["dashboard", "transactions"].includes(n.key)) : PRIMARY_NAV;
  const activeMeta = tab === "settings"
    ? { key: "settings", label: "Ajustes", icon: Settings }
    : PROFILE_NAV.find((n) => n.key === tab) || PRIMARY_NAV.find((n) => n.key === tab);

  const accentStyle = {};
  if (profileFilter !== "all") {
    const idx = (data.profiles || []).findIndex((p) => p.key === profileFilter);
    if (idx === 0) {
      accentStyle["--c-couple"] = "var(--c-felipe)";
      accentStyle["--c-couple-grad"] = theme === "dark" ? "linear-gradient(135deg, #3B82F6, #1E40AF)" : "linear-gradient(135deg, #2563EB, #93C5FD)";
    } else if (idx === 1) {
      accentStyle["--c-couple"] = "var(--c-sara)";
      accentStyle["--c-couple-grad"] = theme === "dark" ? "linear-gradient(135deg, #EC4899, #7C3AED)" : "linear-gradient(135deg, #9333EA, #F472B6)";
    } else if (data.profiles[idx]?.key === "p3") {
      accentStyle["--c-couple"] = "var(--c-other)";
      accentStyle["--c-couple-grad"] = theme === "dark" ? "linear-gradient(135deg, #B71C1C, #EF5350)" : "linear-gradient(135deg, #B71C1C, #EF5350)";
    }
  } else {
    accentStyle["--c-couple-grad"] = theme === "dark" ? "linear-gradient(135deg, #4C8DFF, #D64CF0)" : "linear-gradient(135deg, #1D5FE0, #9B1FC7)";
  }

  const content = (
    <div className="w-full max-w-7xl mx-auto animate-in fade-in duration-300">
      {tab === "dashboard" && <Dashboard data={viewData} month={month} profileFilter={profileFilter} profileName={profileName} setTab={setTab} setModal={setModal} setData={setData} showToast={showToast} />}
      {tab === "transactions" && <TransactionsTab data={viewData} month={month} profileFilter={profileFilter} profileName={profileName} setModal={setModal} removeItem={removeItem} addItem={addItem} updateItem={updateItem} showToast={showToast} togglePaidStatement={togglePaidStatement} />}

      {tab === "cards" && <CardsTab data={viewData} month={month} profileFilter={profileFilter} profileName={profileName} setModal={setModal} removeItem={removeItem} paidStatements={data.paidStatements || {}} togglePaidStatement={togglePaidStatement} showToast={showToast} setData={setData} />}
      {tab === "investments" && <InvestmentsTab data={viewData} profileFilter={profileFilter} profileName={profileName} setModal={setModal} removeItem={removeItem} updateItem={updateItem} showToast={showToast} setData={setData} />}
      {tab === "settings" && <SettingsTab data={data} setData={setData} showToast={showToast} skipNextSave={skipNextSave} setModal={setModal} db={db} appId={appId} contextTab={settingsContext} profileFilter={profileFilter} migrateData={migrateData} user={user} onSignOut={signOutUser} />}
    </div>
  );

  const monthNavVisible = ["dashboard", "transactions", "cards"].includes(tab);
  const monthNav = <MonthNav month={month} onChange={setMonth} />;

  const profileChips = (vertical) => (
    <div className={vertical ? "flex flex-col gap-2" : "flex items-center gap-2 overflow-x-auto pb-1 hide-scrollbar"}>
      <button onClick={() => setProfileFilter("all")} className={`px-4 py-2 rounded-full text-xs font-bold border shrink-0 cursor-pointer shadow-sm transition-all hover:opacity-90 ${vertical ? "text-left" : ""}`} style={profileFilter === "all" ? { background: accentStyle["--c-couple-grad"] || "var(--c-couple-grad)", color: "#fff", borderColor: "transparent" } : { borderColor: BORDER_SOFT, color: INK, backgroundColor: SURFACE }}>Casal (Visão Geral)</button>
      {(data.profiles || []).map((p, idx) => {
        const color = profileColor(data, p.key);
        const isActive = profileFilter === p.key;
        const activeGrad = idx === 0
          ? (theme === "dark" ? "linear-gradient(135deg, #3B82F6, #1E40AF)" : "linear-gradient(135deg, #2563EB, #93C5FD)")
          : idx === 1
            ? (theme === "dark" ? "linear-gradient(135deg, #EC4899, #7C3AED)" : "linear-gradient(135deg, #9333EA, #F472B6)")
            : (theme === "dark" ? "linear-gradient(135deg, #B71C1C, #EF5350)" : "linear-gradient(135deg, #B71C1C, #EF5350)");
        return <button key={p.key} onClick={() => { setProfileFilter(p.key); if (p.key === "p3" && !["dashboard", "transactions"].includes(tab)) setTab("dashboard"); }} className={`px-4 py-2 rounded-full text-xs font-bold border shrink-0 cursor-pointer shadow-sm transition-all hover:opacity-90 ${vertical ? "text-left" : ""}`} style={isActive ? { background: activeGrad, color: "#fff", borderColor: color } : { borderColor: BORDER_SOFT, color: INK, backgroundColor: SURFACE }}>{p.name}</button>;
      })}
    </div>
  );

  const themeToggleBtn = <button onClick={toggleTheme} className="w-10 h-10 rounded-full flex items-center justify-center border shrink-0 bg-transparent cursor-pointer hover:bg-black/5 transition-all shadow-sm" style={{ borderColor: BORDER_SOFT, color: MUTED, backgroundColor: SURFACE }} title={theme === "light" ? "Modo escuro" : "Modo claro"}>{theme === "light" ? <Moon size={18} /> : <Sun size={18} />}</button>;
  const settingsContextLabel = settingsContext === "transactions" ? "Lançamentos" : settingsContext === "cards" ? "Cartões" : settingsContext === "investments" ? "Investimentos" : "Visão Geral";
  const settingsBtn = <button onClick={() => { setSettingsContext(tab === "settings" ? settingsContext : tab); setTab("settings"); setMoreOpen(false); }} className="w-10 h-10 rounded-full flex items-center justify-center border shrink-0 cursor-pointer hover:bg-black/5 transition-all shadow-sm" style={{ borderColor: BORDER_SOFT, color: accentStyle["--c-couple"] || COUPLE, backgroundColor: SURFACE }} title={"Ajustes de " + settingsContextLabel}><Settings size={18} /></button>

  const desktopView = (
      <div className="w-full h-full min-h-screen flex mx-auto transition-colors duration-300" style={{ ...THEMES[theme], ...accentStyle, backgroundColor: PAPER_TINT, color: INK, fontFamily: "'Inter', sans-serif" }}>
        <div className="shrink-0 flex flex-col justify-between p-6 z-10 w-72 lg:w-80 border-r shadow-sm" style={{ borderColor: BORDER, backgroundColor: PANEL_TINT }}>
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-md text-white" style={{ background: accentStyle["--c-couple-grad"] || "var(--c-couple-grad)" }}><Wallet size={22} /></div>
              <h1 style={{ fontFamily: "'Source Serif 4', serif", background: accentStyle["--c-couple-grad"] || "var(--c-couple-grad)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text", color: "transparent", display: "inline-block" }} className="text-2xl font-black leading-none">Fluxo do Casal</h1>
            </div>
            <p className="text-xs mb-6 font-medium px-1 flex items-center gap-1.5" style={{ color: MUTED }}>
              {syncStatus === "connecting" ? "☁️ Conectando..." : syncStatus === "saving" ? "⏳ Sincronizando..." : syncStatus === "error" ? "⚠️ Erro de conexão" : "☁️ Nuvem Sincronizada"}
            </p>
            <div className="flex items-center -space-x-2 mb-6 px-1">{(data.profiles || []).map((p) => <ProfileBadge key={p.key} name={p.name} color={profileColor(data, p.key)} size="md" />)}</div>
            <div className="mb-6">{profileChips(true)}</div>
            <div className="my-6 border-t" style={{ borderColor: BORDER }} />
            <div className="flex flex-col gap-2">
              {PROFILE_NAV.map((n) => (
                <button key={n.key} onClick={() => { setSettingsContext(n.key); setTab(n.key); }} className="flex items-center gap-3.5 px-4 py-3.5 rounded-2xl text-sm font-bold text-left cursor-pointer transition-all duration-200" style={tab === n.key ? { background: accentStyle["--c-couple-grad"] || "var(--c-couple-grad)", color: "#fff", boxShadow: "0 4px 16px rgba(107, 63, 202, 0.3)" } : { color: MUTED }}>
                  <n.icon size={20} />{n.label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-8 flex justify-between items-center px-1 pt-4 border-t" style={{ borderColor: BORDER }}><span className="text-xs font-semibold" style={{ color: MUTED }}>Ferramentas</span><div className="flex items-center gap-2">{themeToggleBtn}{settingsBtn}</div></div>
        </div>
        <div className="flex-1 min-w-0 flex flex-col relative max-h-screen overflow-hidden">
          <div className="flex items-center justify-between px-8 lg:px-12 pt-8 pb-6 shrink-0 border-b bg-white/40 backdrop-blur-md z-20" style={{ borderColor: BORDER, backgroundColor: `${PANEL_TINT}99` }}>
            <div><h2 style={{ fontFamily: "'Source Serif 4', serif", color: accentStyle["--c-couple"] || COUPLE }} className="text-2xl font-black">{activeMeta?.label}</h2><p className="text-xs font-medium mt-0.5" style={{ color: MUTED }}>{isOtherProfile ? "Painel financeiro independente" : "Painel financeiro colaborativo do casal"}</p></div>
            {monthNavVisible && monthNav}
          </div>
          <div className="flex-1 overflow-y-auto px-8 lg:px-12 py-8 pb-32">{content}</div>
          <GlobalFAB setModal={setModal} isDesktop={true} isOtherProfile={isOtherProfile} />
        </div>
      </div>
  );

  const mobileNav = isOtherProfile ? NAV.filter((n) => ["dashboard", "transactions"].includes(n.key)) : PRIMARY_NAV;

  const mobileView = (
    <div className="w-full min-h-screen flex flex-col relative transition-colors duration-300" style={{ ...THEMES[theme], ...accentStyle, backgroundColor: PAPER_TINT, color: INK, fontFamily: "'Inter', sans-serif" }}>
      <div className="sticky top-0 z-30 shadow-sm backdrop-blur-xl" style={{ backgroundColor: `${PANEL_TINT}F5`, borderBottom: `1px solid ${BORDER}` }}>
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center shadow-sm text-white" style={{ background: accentStyle["--c-couple-grad"] || "var(--c-couple-grad)" }}><Wallet size={16} /></div>
              <h1 style={{ fontFamily: "'Source Serif 4', serif", background: accentStyle["--c-couple-grad"] || "var(--c-couple-grad)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text", color: "transparent", display: "inline-block" }} className="text-xl font-black leading-none">Fluxo do Casal</h1>
            </div>
            <p className="text-[11px] mt-1.5 font-medium flex items-center gap-1" style={{ color: MUTED }}>
              {syncStatus === "connecting" ? "☁️ Conectando..." : syncStatus === "saving" ? "⏳ Sincronizando..." : syncStatus === "error" ? "⚠️ Erro na Nuvem" : "☁️ Nuvem Sincronizada"}
            </p>
          </div>
          <div className="flex items-center gap-2">{themeToggleBtn}{settingsBtn}<div className="flex items-center -space-x-1.5 ml-1">{(data.profiles || []).map((p) => <ProfileBadge key={p.key} name={p.name} color={profileColor(data, p.key)} />)}</div></div>
        </div>
        <div className="px-5 pb-3 flex items-center gap-2">{profileChips(false)}</div>
        {monthNavVisible && <div className="px-5 pb-3 flex justify-end">{monthNav}</div>}
      </div>
      <div className="flex-1 px-4 sm:px-8 lg:px-12 py-6 pb-32 w-full max-w-7xl mx-auto">{content}</div>
      <GlobalFAB setModal={setModal} isDesktop={false} isOtherProfile={isOtherProfile} />
      <div className="fixed bottom-0 left-0 right-0 z-30 flex justify-center pointer-events-none">
        <div className="w-full pointer-events-auto border-t pb-safe shadow-[0_-6px_24px_rgba(0,0,0,0.08)] backdrop-blur-xl" style={{ borderColor: BORDER, backgroundColor: PANEL_TINT }}>
          <div className={isOtherProfile ? "grid grid-cols-2 max-w-md mx-auto" : "grid grid-cols-4 max-w-xl mx-auto"}>
            {mobileNav.map((n) => <NavBtn key={n.key} n={n} active={tab === n.key} onClick={() => setTab(n.key)} accentColor={accentStyle["--c-couple"] || COUPLE} />)}
          </div>
        </div>
      </div>
    </div>
  );
  return (
    <div ref={containerRef} className="w-full relative bg-black/5">
      {isDesktop ? desktopView : mobileView}
      {showExportReminder && (
        <div role="status" className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md px-4 py-3 rounded-2xl text-sm shadow-xl border flex flex-col gap-2" style={{ backgroundColor: SURFACE, borderColor: BORDER, color: INK }}>
          <span className="font-semibold">Faz mais de 7 dias que você não exporta um backup.</span>
          <div className="flex gap-2 justify-end">
            <button className="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer" style={{ border: `1px solid ${BORDER_SOFT}`, color: MUTED }} onClick={() => setShowExportReminder(false)}>Depois</button>
            <button className="px-3 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer" style={{ background: "var(--c-couple-grad)" }} onClick={() => { setShowExportReminder(false); setTab("settings"); }}>Exportar agora</button>
          </div>
        </div>
      )}
      {toast && <div className="fixed bottom-24 lg:bottom-12 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-2xl text-sm font-bold text-white shadow-2xl animate-in slide-in-from-bottom-4 flex items-center gap-2.5" style={{ backgroundColor: INK, border: `1px solid ${BORDER_SOFT}` }}><Check size={18} style={{ color: INCOME }} />{toast}</div>}
      {modal && <ModalRouter modal={modal} onClose={() => setModal(null)} data={data} setData={setData} addItem={addItem} updateItem={updateItem} removeItem={removeItem} month={month} profileFilter={profileFilter} showToast={showToast} />}
    </div>
  );
}

function NavBtn({ n, active, onClick, accentColor }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center justify-center gap-1 py-3 cursor-pointer transition-colors" style={{ color: active ? accentColor : MUTED, borderTop: active ? `3px solid ${accentColor}` : "3px solid transparent" }}>
      <n.icon size={22} strokeWidth={active ? 2.5 : 2} /><span className="text-[10px] font-bold tracking-wide">{n.label}</span>
    </button>
  );
}

