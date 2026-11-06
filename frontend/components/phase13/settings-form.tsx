"use client";

import { useState, useSyncExternalStore } from "react";
import { LoaderCircle, Save, Settings2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { AccountPreferences, DEFAULT_ACCOUNT_PREFERENCES } from "@/lib/preferences";

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

export function SettingsForm({ initialPreferences }: { initialPreferences?: AccountPreferences }) {
  const router = useRouter();
  const [preferences, setPreferences] = useState({ ...DEFAULT_ACCOUNT_PREFERENCES, ...initialPreferences });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const ready = useSyncExternalStore(subscribeToNothing, getHydratedSnapshot, getServerHydratedSnapshot);

  async function savePreferences() {
    setPending(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch("/api/settings/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preferences),
      });
      const body = await response.json().catch(() => null) as AccountPreferences | { message?: string } | null;
      if (!response.ok || !body || "message" in body) {
        setError((body && "message" in body && body.message) || "Unable to save preferences.");
        return;
      }
      setPreferences(body as AccountPreferences);
      setStatus("Preferences saved.");
      router.refresh();
    } catch {
      setError("Unable to save preferences.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark"><Settings2 size={20} aria-hidden="true" /></div><div><p className="eyebrow">ACCOUNT PREFERENCES</p><h2>Settings</h2><p>Choose how your security workspace opens and displays alerts.</p></div></header>
      <section className="glass-panel account-panel settings-panel" aria-labelledby="settings-heading">
        <div className="panel-heading"><div><p className="eyebrow">PERSISTED TO YOUR ACCOUNT</p><h3 id="settings-heading">Workspace behavior</h3></div></div>
        <div className="settings-fields">
          <label className="scanner-field"><span>After sign in</span><select value={preferences.default_dashboard} disabled={!ready || pending} onChange={(event)=>setPreferences((current)=>({...current,default_dashboard:event.target.value as AccountPreferences["default_dashboard"]}))}><option value="command_center">Command Center</option><option value="security_center">Security Center</option></select></label>
          <label className="settings-toggle"><input type="checkbox" checked={preferences.compact_mode} disabled={!ready || pending} onChange={(event)=>setPreferences((current)=>({...current,compact_mode:event.target.checked}))} /><span><b>Compact layout</b><small>Reduce header and page spacing in the workspace.</small></span></label>
          <label className="settings-toggle"><input type="checkbox" checked={preferences.show_dashboard_alerts} disabled={!ready || pending} onChange={(event)=>setPreferences((current)=>({...current,show_dashboard_alerts:event.target.checked}))} /><span><b>Show alerts on dashboard</b><small>Turning this off hides the dashboard panel only; notifications remain stored and available.</small></span></label>
        </div>
        <p className="settings-note">Email notifications are unavailable because this project has no email delivery service. In-app alerts remain available under Notifications.</p>
        {error && <p className="scanner-error" role="alert">{error}</p>}
        {status && <p className="form-success" role="status">{status}</p>}
        <button className="analyze-button" type="button" disabled={!ready || pending} onClick={savePreferences}>{pending ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}{pending ? "Saving..." : "Save preferences"}</button>
      </section>
    </main>
  );
}