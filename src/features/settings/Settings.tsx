import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import pennyPinchLogo from "../../assets/pennypinch-logo.png";
import { operatingClient, type OperatingError, type OperatingSnapshot, type OperatingResult } from "../../lib/operatingSettings";
import type { OperatingPreferences, PreferenceLanguage } from "../../lib/preferences";

type PreferenceStatus = "loading" | "loaded" | "saving" | "saved" | "error" | "session_only";
type ReadState = "loading" | "ready" | "error";
type ReadFailure = OperatingError | "invalid_response" | "request_failed" | "unavailable";
type OperatingField = keyof OperatingPreferences;

const copy = {
  tr: {
    window: "Pencere",
    data: "Veri ve gizlilik",
    advancedTitle: "Gelişmiş",
    aboutTitle: "PennyPinch hakkında",
    aboutEngine: "PennyPinch, bağlam sıkıştırması için Apache-2.0 lisanslı Headroom motorunu kullanır. Headroom katkıcılarına teşekkür ederiz.",
    closeTray: "Tepside çalışmayı sürdür",
    closeTrayHelp: "Pencereyi kapatınca PennyPinch tepside çalışır.",
    confirmExit: "Pencereyi kapatınca uygulamadan çıkmadan önce onay ister.",
    retentionTitle: "Yerel ölçüm saklama süresi",
    retentionHelp: "İstek ölçümlerini bu cihazda kaç gün saklayacağını seç.",
    retrievalTitle: "Özgün araç çıktıları",
    retrievalHelp: "Motor, sıkıştırdığı bazı çıktıları geri getirmek için cihazdaki önbelleğe yazar.",
    retrievalLimit: "Varsayılan geri getirme süresi 2 saattir. Bu süre, ölçüm saklama ayarından ayrıdır.",
    days: "gün",
    retentionWarning: "Daha kısa süre kaydedildiğinde sonraki ölçüm okuması eski kayıtları kalıcı olarak temizleyebilir. Süreyi uzatmak silinen kayıtları geri getirmez.",
    retentionConfirm: "Bu kalıcı temizleme uyarısını anladım",
    toolsTitle: "Korunacak araç adları",
    toolsHelp: "Araç çıktısı, asistanın dosya okuma veya komut çalıştırma gibi işlemlerden aldığı sonuçtur. Tam çıktısını görmek istediğin araçları, istemcideki adıyla her satıra bir tane yaz. PennyPinch, üzerinden geçen ve adı eşleşen çıktıları sıkıştırmadan iletir.",
    toolsApply: "Listeyi kaydettikten sonra motoru elle başlattığında koruma devreye girer. Bu seçim, söz konusu çıktılardaki tasarrufu azaltabilir.",
    toolsPlaceholder: "exec_command\nread_file",
    toolsInvalid: "En fazla 32 benzersiz araç adı gir. Adlar 1–96 ASCII harf, rakam, nokta, alt çizgi, iki nokta, eğik çizgi veya tire içerebilir.",
    advanced: "Araç çıktısı koruması",
    save: { close_to_tray: "Pencere ayarını kaydet", retention_days: "Saklama süresini kaydet", protected_tools: "Araç listesini kaydet" },
    changed: "Kaydedilmemiş değişiklikler var.",
    startupTitle: "Windows başlangıcı",
    startupHelp: "Oturum açınca PennyPinch penceresi açılır. Motoru sen başlatırsın; Windows’un başlangıç tercihleri geçerlidir.",
    startupRegistered: "Başlangıç kaydı etkin.",
    startupDisabled: "Başlangıç kaydı kapalı.",
    startupConflict: "Başlangıç kaydı beklenenden farklı; değiştirilmedi.",
    startupUnavailable: "Windows başlangıç kaydı bu ortamda kullanılamıyor.",
    startupEnable: "Windows başlangıcında aç",
    startupDisable: "Windows başlangıcından kaldır",
    startupPending: "Windows ayarı güncelleniyor…",
    startupReadLoading: "Windows başlangıç durumu okunuyor…",
    refresh: "Durumu yeniden oku",
    runtimeTitle: "Çalışan motor ayarları",
    runtimeLoading: "Motor ayarları okunuyor…",
    runtimeVerified: "Motor başlatılırken bu ayarlar doğrulandı.",
    runtimeInactive: "Motor çalışmıyor; etkin ayarlar doğrulanamıyor.",
    runtimeUnknown: "Etkin motor ayarları bilinmiyor.",
    runtimeMismatch: "Korunan araç listesi kaydedilen tercihten farklı. Değişiklik sonraki elle Başlat'ta uygulanır.",
    runtimeMatch: "Korunan araç listesi kaydedilen tercihle eşleşiyor.",
    statsOn: "Yerel istatistikler açık",
    beaconOff: "Anonim kullanım paylaşımı kapalı",
    pinned: "Coding/cache profili ve CCR 7200 saniye",
    toolsApplied: "Motorda doğrulanan araç listesi",
    noTools: "Ek araç koruması yok",
    startupErrors: {
      validation_failed: "Windows başlangıç isteği doğrulanamadı.",
      environment_blocked: "Windows başlangıç kaydı bu ortamda kullanılamıyor.",
      busy: "Windows başlangıç ayarı meşgul. Biraz sonra yeniden dene.",
      config_conflict: "Windows başlangıç kaydı değişti. Yeniden oku ve tekrar dene.",
    },
    readErrors: {
      validation_failed: "Ayar okuma isteği doğrulanamadı.",
      environment_blocked: "Ayar kaynağı bu ortamda kullanılamıyor.",
      busy: "Ayar kaynağı meşgul. Yeniden dene.",
      config_conflict: "Ayar kaynağı değişti. Yeniden oku.",
      invalid_response: "Ayar yanıtı doğrulanamadı.",
      request_failed: "Ayarlar okunamadı.",
      unavailable: "Masaüstü ayarları kullanılamıyor.",
    },
  },
  en: {
    window: "Window",
    data: "Data and privacy",
    advancedTitle: "Advanced",
    aboutTitle: "About PennyPinch",
    aboutEngine: "PennyPinch uses the Apache-2.0 licensed Headroom engine for context compression. Thanks to the Headroom contributors.",
    closeTray: "Keep running in the tray",
    closeTrayHelp: "PennyPinch stays in the tray when you close the window.",
    confirmExit: "PennyPinch asks before it exits when you close the window.",
    retentionTitle: "Local measurement retention",
    retentionHelp: "Choose how many days to keep request measurements on this device.",
    retrievalTitle: "Original tool output",
    retrievalHelp: "The engine writes some compressed tool outputs to a local cache for later retrieval.",
    retrievalLimit: "The default retrieval window is 2 hours. Measurement retention is a separate setting.",
    days: "days",
    retentionWarning: "After saving a shorter period, a later measurement read may permanently remove older records. Extending retention cannot restore deleted records.",
    retentionConfirm: "I understand this permanent cleanup warning",
    toolsTitle: "Tool names to protect",
    toolsHelp: "Tool output is what your assistant receives from actions like reading a file or running a command. Enter one exact tool name per line for outputs you want to keep in full. PennyPinch forwards matching output on its route without compression.",
    toolsApply: "Save the list. Protection takes effect the next time you start the engine manually and may reduce savings on the selected outputs.",
    toolsPlaceholder: "exec_command\nread_file",
    toolsInvalid: "Enter up to 32 unique tool names. Names may contain 1–96 ASCII letters, digits, periods, underscores, colons, slashes, or hyphens.",
    advanced: "Tool output protection",
    save: { close_to_tray: "Save window setting", retention_days: "Save retention period", protected_tools: "Save tool list" },
    changed: "You have unsaved changes.",
    startupTitle: "Windows startup",
    startupHelp: "Opens PennyPinch when you sign in. Start the engine when you need it. Windows startup preferences still apply.",
    startupRegistered: "Startup entry is enabled.",
    startupDisabled: "Startup entry is off.",
    startupConflict: "The startup entry differs from the expected value; it was not changed.",
    startupUnavailable: "Windows startup registration is unavailable in this environment.",
    startupEnable: "Open at Windows startup",
    startupDisable: "Remove from Windows startup",
    startupPending: "Updating Windows setting…",
    startupReadLoading: "Reading Windows startup status…",
    refresh: "Refresh status",
    runtimeTitle: "Running engine settings",
    runtimeLoading: "Reading engine settings…",
    runtimeVerified: "These settings were verified when the engine started.",
    runtimeInactive: "The engine is not running; active settings cannot be verified.",
    runtimeUnknown: "Active engine settings are unknown.",
    runtimeMismatch: "The protected tool list differs from the saved preference. It applies on the next manual start.",
    runtimeMatch: "The protected tool list matches the saved preference.",
    statsOn: "Local statistics enabled",
    beaconOff: "Anonymous usage sharing disabled",
    pinned: "Coding/cache profile and CCR 7200 seconds",
    toolsApplied: "Tool list verified on the engine",
    noTools: "No additional tools protected",
    startupErrors: {
      validation_failed: "The Windows startup request could not be validated.",
      environment_blocked: "Windows startup registration is unavailable in this environment.",
      busy: "The Windows startup setting is busy. Try again shortly.",
      config_conflict: "The Windows startup entry changed. Refresh and try again.",
    },
    readErrors: {
      validation_failed: "The settings read request could not be validated.",
      environment_blocked: "The settings source is unavailable in this environment.",
      busy: "The settings source is busy. Try again.",
      config_conflict: "The settings source changed. Refresh it.",
      invalid_response: "The settings response could not be validated.",
      request_failed: "Settings could not be read.",
      unavailable: "Desktop settings are unavailable.",
    },
  },
} as const;

type Copy = (typeof copy)["en"];

function parseToolNames(input: string): { value: string[] | null; error: boolean } {
  if (input.length > 4096) return { value: null, error: true };
  const names = input.split(/[\n,]/).map(name => name.trim()).filter(Boolean);
  if (names.some(name => !/^[a-zA-Z0-9_.:/-]{1,96}$/.test(name))) return { value: null, error: true };
  const unique = [...new Set(names)].sort();
  return unique.length > 32 ? { value: null, error: true } : { value: unique, error: false };
}

function sameTools(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((tool, index) => tool === right[index]);
}

function readFailureOf(result: OperatingResult): ReadFailure | null {
  if (result.kind === "error") return result.code;
  if (result.kind === "unavailable") return "unavailable";
  if (result.kind === "invalid_response" || result.kind === "request_failed") return result.kind;
  return result.kind === "snapshot" ? null : "request_failed";
}

export function Settings({ language, preferences, status, onSave, feedback, onBusyChange, data, updates, advanced }: {
  language: PreferenceLanguage;
  preferences: OperatingPreferences;
  status: PreferenceStatus;
  onSave: (value: OperatingPreferences, field: OperatingField) => Promise<void>;
  feedback: (field: OperatingField) => ReactNode;
  onBusyChange: (busy: boolean) => void;
  data: ReactNode;
  updates: ReactNode;
  advanced: ReactNode;
}) {
  const text = copy[language] as Copy;
  const native = operatingClient.available();
  const savedToolsKey = preferences.protected_tools.join("\n");
  const [closeToTray, setCloseToTray] = useState(preferences.close_to_tray);
  const [retentionDays, setRetentionDays] = useState(preferences.retention_days);
  const [toolText, setToolText] = useState(savedToolsKey);
  const [retentionConfirmed, setRetentionConfirmed] = useState(false);
  const [savePending, setSavePending] = useState(false);
  const [startupPending, setStartupPending] = useState(false);
  const [snapshot, setSnapshot] = useState<OperatingSnapshot | null>(null);
  const [readState, setReadState] = useState<ReadState>(native ? "loading" : "error");
  const [readFailure, setReadFailure] = useState<ReadFailure | null>(native ? null : "unavailable");
  const [startupFailure, setStartupFailure] = useState<OperatingError | null>(null);
  const readSequence = useRef(0);
  const mutationLock = useRef(false);
  const mounted = useRef(false);
  const refreshRef = useRef<() => void>(() => {});
  const parsedTools = useMemo(() => parseToolNames(toolText), [toolText]);
  const toolsDirty = !parsedTools.value || !sameTools(parsedTools.value, preferences.protected_tools);
  const preferenceReady = status === "loaded" || status === "saved";
  const retentionShortened = retentionDays < preferences.retention_days;
  const editDisabled = !preferenceReady || savePending || startupPending;
  const canSave = native && !editDisabled && !mutationLock.current;
  const autostart = readState === "ready" && snapshot ? snapshot.autostart : null;
  const runtime = readState === "ready" && snapshot ? snapshot.runtime : null;
  const canSetStartup = native && autostart !== null && autostart.status !== "conflict"
    && autostart.status !== "unavailable" && !savePending && !startupPending
    && status !== "loading" && status !== "saving"
    && !mutationLock.current;

  useEffect(() => setCloseToTray(preferences.close_to_tray), [preferences.close_to_tray]);
  useEffect(() => {
    setRetentionDays(preferences.retention_days);
    setRetentionConfirmed(false);
  }, [preferences.retention_days]);
  useEffect(() => setToolText(savedToolsKey), [savedToolsKey]);

  useEffect(() => {
    mounted.current = true;
    if (!native) return () => { mounted.current = false; };
    let active = true;
    let inFlight = false;
    const refresh = async () => {
      if (!active || inFlight || mutationLock.current) return;
      inFlight = true;
      const sequence = ++readSequence.current;
      setReadState(current => current === "ready" ? "ready" : "loading");
      const result = await operatingClient.read();
      if (active && mounted.current && sequence === readSequence.current) {
        if (result.kind === "snapshot") {
          setSnapshot(result.snapshot);
          setReadFailure(null);
          setReadState("ready");
        } else {
          setSnapshot(null);
          setReadFailure(readFailureOf(result));
          setReadState("error");
        }
      }
      inFlight = false;
    };
    refreshRef.current = () => { void refresh(); };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 5000);
    return () => {
      active = false;
      mounted.current = false;
      readSequence.current += 1;
      window.clearInterval(timer);
      refreshRef.current = () => {};
      if (mutationLock.current) onBusyChange(false);
    };
  }, [native, onBusyChange]);

  async function savePreference<K extends OperatingField>(field: K, value: OperatingPreferences[K]) {
    if (!canSave || mutationLock.current) return;
    mutationLock.current = true;
    setSavePending(true);
    onBusyChange(true);
    try {
      await onSave({ ...preferences, [field]: value }, field);
    } catch {
      // Parent reports the fixed persistence status and owns the saved value.
    } finally {
      mutationLock.current = false;
      if (mounted.current) {
        setSavePending(false);
        refreshRef.current();
      }
      onBusyChange(false);
    }
  }

  function saveControls<K extends OperatingField>(field: K, value: OperatingPreferences[K] | null, dirty: boolean, confirmed = true) {
    return <>
      {dirty && <div className="operating-settings__save-row">
        <span className="operating-settings__status">{text.changed}</span>
        <button className="button button-primary" type="button" disabled={!canSave || !confirmed || value === null}
          onClick={() => { if (value !== null) void savePreference(field, value); }}>
          {text.save[field]}
        </button>
      </div>}
      {field !== "protected_tools" && (!dirty || status !== "saved") && feedback(field)}
    </>;
  }

  function refreshFromUser() {
    setStartupFailure(null);
    refreshRef.current();
  }

  async function toggleAutostart() {
    const current = snapshot?.autostart;
    if (!canSetStartup || !current || mutationLock.current) return;
    mutationLock.current = true;
    readSequence.current += 1;
    setStartupPending(true);
    setStartupFailure(null);
    onBusyChange(true);
    try {
      const result = await operatingClient.setAutostart(current.status !== "registered", current.fingerprint);
      if (!mounted.current) return;
      if (result.kind === "snapshot") {
        setSnapshot(result.snapshot);
        setReadFailure(null);
        setReadState("ready");
      } else {
        setStartupFailure(result.kind === "error" ? result.code : null);
        setSnapshot(null);
        setReadFailure(readFailureOf(result) ?? "request_failed");
        setReadState("error");
      }
    } finally {
      mutationLock.current = false;
      if (mounted.current) {
        setStartupPending(false);
        refreshRef.current();
      }
      onBusyChange(false);
    }
  }

  const toolMismatch = runtime?.status === "verified"
    ? !sameTools(runtime.protected_tools ?? [], preferences.protected_tools)
    : false;
  const retryStartup = readFailure !== null || autostart?.status === "conflict" || autostart?.status === "unavailable";
  const startupLine = !autostart ? readState === "loading" ? text.startupReadLoading : text.startupUnavailable
    : autostart.status === "registered" ? text.startupRegistered
      : autostart.status === "disabled" ? text.startupDisabled
        : autostart.status === "conflict" ? text.startupConflict : text.startupUnavailable;

  return <>
    <section className="settings-group" aria-labelledby="window-settings-title">
      <h2 id="window-settings-title">{text.window}</h2>
      <div className="operating-settings__section">
        <label className="operating-settings__toggle">
          <span><strong>{text.closeTray}</strong>
            <small id="tray-setting-help">{closeToTray ? text.closeTrayHelp : text.confirmExit}</small></span>
          <input type="checkbox" aria-label={text.closeTray} aria-describedby="tray-setting-help"
            checked={closeToTray} disabled={editDisabled} onChange={event => setCloseToTray(event.target.checked)} />
        </label>
        {saveControls("close_to_tray", closeToTray, closeToTray !== preferences.close_to_tray)}
      </div>
      <div className="operating-settings__section operating-settings__section--status">
        <div className="operating-settings__section-heading"><h3>{text.startupTitle}</h3>
          {retryStartup && <button className="text-button" type="button" disabled={startupPending} onClick={refreshFromUser}>{text.refresh}</button>}
        </div>
        <p className="operating-settings__help">{text.startupHelp}</p>
        <div className="operating-settings__status-line" role="status" aria-live="polite">
          {startupPending ? text.startupPending : readFailure ? text.readErrors[readFailure] : startupFailure ? text.startupErrors[startupFailure] : startupLine}
        </div>
        <button className="button" type="button" disabled={!canSetStartup || startupPending}
          onClick={() => void toggleAutostart()}>
          {startupPending ? text.startupPending : autostart?.status === "registered" ? text.startupDisable : text.startupEnable}
        </button>
      </div>
    </section>

    <section className="settings-group" aria-labelledby="data-settings-title">
      <h2 id="data-settings-title">{text.data}</h2>
      {data}
      <div className="operating-settings__section">
        <label className="operating-settings__retention" htmlFor="operating-retention">
          <span><strong>{text.retentionTitle}</strong><small id="retention-setting-help">{text.retentionHelp}</small></span>
          <select id="operating-retention" aria-label={text.retentionTitle} aria-describedby="retention-setting-help"
            value={retentionDays} disabled={editDisabled}
            onChange={event => { setRetentionDays(Number(event.target.value) as OperatingPreferences["retention_days"]); setRetentionConfirmed(false); }}>
            {[7, 30, 90].map(days => <option key={days} value={days}>{days} {text.days}</option>)}
          </select>
        </label>
        {retentionShortened && <div className="operating-settings__warning">
          <p>{text.retentionWarning}</p>
          <label><input type="checkbox" checked={retentionConfirmed} disabled={editDisabled}
            onChange={event => setRetentionConfirmed(event.target.checked)} />{text.retentionConfirm}</label>
        </div>}
        {saveControls("retention_days", retentionDays, retentionDays !== preferences.retention_days, !retentionShortened || retentionConfirmed)}
      </div>
      <div className="operating-settings__section">
        <h3>{text.retrievalTitle}</h3>
        <p className="operating-settings__help">{text.retrievalHelp}</p>
        <p className="operating-settings__help">{text.retrievalLimit}</p>
      </div>
    </section>

    {updates}
    <section className="settings-group" aria-labelledby="advanced-settings-title">
      <h2 id="advanced-settings-title">{text.advancedTitle}</h2>
      {advanced}
      <details className="operating-settings__advanced">
        <summary>{text.advanced}</summary>
        <div className="operating-settings__advanced-body">
          <div className="operating-settings__tools">
            <label htmlFor="protected-tools"><strong>{text.toolsTitle}</strong></label>
            <p id="protected-tools-help" className="operating-settings__help">{text.toolsHelp}</p>
            <p id="protected-tools-apply" className="operating-settings__help">{text.toolsApply}</p>
            <textarea id="protected-tools" rows={4} maxLength={4096} value={toolText} disabled={editDisabled}
              placeholder={text.toolsPlaceholder} aria-invalid={parsedTools.error}
              aria-describedby="protected-tools-help protected-tools-apply"
              onChange={event => setToolText(event.target.value)} />
          </div>
          {parsedTools.error && <p className="operating-settings__field-error" role="alert">{text.toolsInvalid}</p>}
          {saveControls("protected_tools", parsedTools.value, toolsDirty)}
        </div>
      </details>
      {(!toolsDirty || status !== "saved") && feedback("protected_tools")}

      {toolMismatch && <p className="operating-settings__warning-note" role="status">{text.runtimeMismatch}</p>}
      <details className="operating-settings__advanced">
        <summary>{text.runtimeTitle}</summary>
        <div className="operating-settings__advanced-body">
          <p className="operating-settings__status-line" role="status" aria-live="polite">
            {readState === "loading" ? text.runtimeLoading
              : readFailure ? text.readErrors[readFailure]
                : runtime?.status === "verified" ? text.runtimeVerified
                  : runtime?.status === "inactive" ? text.runtimeInactive : text.runtimeUnknown}
          </p>
          {runtime?.status === "verified" && <>
            <p className="operating-settings__pins">{text.statsOn} · {text.beaconOff} · {text.pinned}</p>
            <p className="operating-settings__tools-applied">{text.toolsApplied}: {runtime.protected_tools?.length ? runtime.protected_tools.join(", ") : text.noTools}</p>
            {!toolMismatch && <p className="operating-settings__help">{text.runtimeMatch}</p>}
          </>}
          {readFailure && <button className="text-button" type="button" disabled={startupPending} onClick={refreshFromUser}>{text.refresh}</button>}
        </div>
      </details>
    </section>
    <section className="settings-group operating-settings__about" aria-labelledby="about-settings-title">
      <img src={pennyPinchLogo} width={88} height={88} loading="lazy" alt="" />
      <div>
        <h2 id="about-settings-title">{text.aboutTitle}</h2>
        <p className="operating-settings__help">{text.aboutEngine}</p>
      </div>
    </section>
  </>;
}
