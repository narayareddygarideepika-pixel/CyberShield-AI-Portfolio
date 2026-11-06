"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, Menu, Search, Settings2, UserRound } from "lucide-react";

import { DashboardUser } from "@/lib/dashboard";

const searchRoutes = [
  ["Job Offer Scanner", "/job-offer-scanner"],
  ["Threat Radar", "/threat-radar"],
  ["Phishing Scanner", "/phishing-scanner"],
  ["Fraud Detector", "/fraud-detector"],
  ["Recruiter Checker", "/recruiter-checker"],
  ["Password Analyzer", "/password-analyzer"],
  ["Privacy Checker", "/privacy-checker"],
  ["AI Security Coach", "/ai-security-coach"],
] as const;

export function DashboardHeader({ user, onMenuClick }: { user: DashboardUser; onMenuClick: () => void }) {
  const [query, setQuery] = useState("");
  const matches = query.trim()
    ? searchRoutes.filter(([label]) => label.toLowerCase().includes(query.trim().toLowerCase()))
    : [];

  return (
    <header className="dashboard-header">
      <button className="icon-button mobile-menu" type="button" onClick={onMenuClick} aria-label="Open navigation">
        <Menu size={20} aria-hidden="true" />
      </button>
      <div className="header-title">
        <p className="eyebrow">PERSONAL SECURITY / OVERVIEW</p>
        <h1>Command Center</h1>
      </div>
      <div className="header-search-wrap">
        <label className="header-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a security tool"
            aria-label="Find a security tool"
            role="combobox"
            aria-autocomplete="list"
            aria-controls="security-tool-results"
            aria-expanded={matches.length > 0}
          />
          <kbd>/</kbd>
        </label>
        {matches.length > 0 && (
          <div className="search-results" id="security-tool-results" role="listbox" aria-label="Security tools">
            {matches.map(([label, href]) => (
              <Link key={href} href={href} role="option" onClick={() => setQuery("")}>{label}</Link>
            ))}
          </div>
        )}
      </div>
      <div className="header-actions">
        <Link className="icon-button" href="/alerts" aria-label="View alerts"><Bell size={18} aria-hidden="true" /></Link>
        <Link className="icon-button header-settings" href="/settings" aria-label="Settings"><Settings2 size={18} aria-hidden="true" /></Link>
        <Link className="header-profile" href="/profile" aria-label={`Profile for ${user.name}`}>
          <span className="avatar-mark">{user.name.trim().charAt(0).toUpperCase()}</span>
          <span className="header-profile-copy"><b>{user.name}</b><small>{user.email}</small></span>
          <UserRound size={15} aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}