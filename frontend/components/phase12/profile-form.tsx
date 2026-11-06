"use client";

import { FormEvent, useState, useSyncExternalStore } from "react";
import { LoaderCircle, Save } from "lucide-react";
import { useRouter } from "next/navigation";

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const ready = useSyncExternalStore(subscribeToNothing, getHydratedSnapshot, getServerHydratedSnapshot);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const nextName = String(form.get("name") || "").trim();
    if (!nextName) {
      setError("Enter a name for your profile.");
      return;
    }
    setPending(true);
    setError("");
    setStatusMessage("");
    try {
      const response = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nextName }),
      });
      const body = await response.json().catch(() => null) as { name?: string; message?: string } | null;
      if (!response.ok || !body?.name) {
        setError(body?.message || "Unable to update your profile.");
        return;
      }
      const nameField = formElement.elements.namedItem("name");
      if (nameField instanceof HTMLInputElement) nameField.value = body.name;
      setStatusMessage("Profile updated.");
      router.refresh();
    } catch {
      setError("Unable to update your profile.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark"><Save size={20} aria-hidden="true" /></div><div><p className="eyebrow">YOUR ACCOUNT</p><h2>Profile</h2><p>Update the name shown in your account.</p></div></header>
      <section className="glass-panel account-panel" aria-labelledby="profile-heading">
        <div className="panel-heading"><div><p className="eyebrow">PERSONAL DETAILS</p><h3 id="profile-heading">Account profile</h3></div><span className="history-count">Account</span></div>
        <form className="account-form" method="post" onSubmit={saveProfile}>
          <label className="scanner-field"><span>Name</span><input name="name" type="text" defaultValue={name} minLength={1} maxLength={150} autoComplete="name" required /></label>
          <label className="scanner-field"><span>Email address</span><input type="email" value={email} readOnly aria-readonly="true" /></label>
          {error && <p className="scanner-error" role="alert">{error}</p>}
          {statusMessage && <p className="form-success" role="status">{statusMessage}</p>}
          <button className="analyze-button" type="submit" disabled={!ready || pending}>{pending ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}{pending ? "Saving..." : "Save profile"}</button>
        </form>
      </section>
    </main>
  );
}