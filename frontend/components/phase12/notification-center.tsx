"use client";

import { useState, useSyncExternalStore } from "react";
import { Bell, CircleAlert, LoaderCircle } from "lucide-react";

import { DashboardAlert, formatDate } from "@/lib/dashboard";

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

export function NotificationCenter({ initialAlerts, initialUnreadCount }: { initialAlerts: DashboardAlert[]; initialUnreadCount: number }) {
  const [alerts, setAlerts] = useState(initialAlerts);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const ready = useSyncExternalStore(subscribeToNothing, getHydratedSnapshot, getServerHydratedSnapshot);

  async function setReadState(alert: DashboardAlert, isRead: boolean) {
    setPendingId(alert.id);
    setError("");
    try {
      const response = await fetch(`/api/alerts/${alert.id}/read`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_read: isRead }),
      });
      if (!response.ok) {
        setError("Unable to update this notification right now.");
        return;
      }
      setAlerts((current) => current.map((item) => item.id === alert.id ? { ...item, is_read: isRead } : item));
      setUnreadCount((current) => Math.max(0, current + (isRead ? -1 : 1)));
    } catch {
      setError("Unable to update this notification right now.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark"><Bell size={20} aria-hidden="true" /></div><div><p className="eyebrow">YOUR SECURITY FEED</p><h2>Notifications</h2><p>Alerts created by checks in your account.</p></div><span className="history-count">{unreadCount} unread</span></header>
      <section className="glass-panel history-panel" aria-labelledby="notifications-heading">
        <div className="panel-heading"><div><p className="eyebrow">PRIVATE TO YOUR ACCOUNT</p><h3 id="notifications-heading">Security alerts</h3></div><span className="history-count">{alerts.length} {alerts.length === 1 ? "alert" : "alerts"}</span></div>
        {error && <p className="scanner-error" role="alert">{error}</p>}
        {alerts.length === 0 ? <div className="history-empty"><span><Bell size={21} aria-hidden="true" /></span><h3>No notifications yet</h3><p>High-risk checks will appear here when your account has alerts.</p></div> : (
          <ul className="notification-list">
            {alerts.map((alert) => (
              <li className={`notification-item${alert.is_read ? " notification-item--read" : ""}`} key={alert.id}>
                <span className={`alert-indicator alert-indicator--${alert.risk_level.toLowerCase()}`}><CircleAlert size={16} aria-hidden="true" /></span>
                <div className="notification-copy"><b>{alert.title}</b><p>{alert.message}</p><small>{alert.alert_type} · {formatDate(alert.created_at)} · {alert.risk_level}</small></div>
                <button className="secondary-action" type="button" disabled={!ready || pendingId !== null} onClick={() => setReadState(alert, !alert.is_read)}>{pendingId === alert.id ? <LoaderCircle className="spin" size={14} aria-hidden="true" /> : alert.is_read ? "Mark unread" : "Mark read"}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}