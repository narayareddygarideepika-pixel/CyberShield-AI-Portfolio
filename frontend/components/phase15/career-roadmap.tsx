"use client";

import { useEffect, useState } from "react";
import { ArrowRight, BriefcaseBusiness, Clock3, LoaderCircle, Trash2 } from "lucide-react";

type RoadmapStage = {
  title: string;
  duration: string;
  objectives: string[];
  project: string;
  milestones: string[];
};

type Roadmap = {
  id: number;
  target_role: string;
  created_at: string;
  role_summary: string;
  skills_to_build: string[];
  stages: RoadmapStage[];
};

type RoadmapSummary = { id: number; target_role: string; created_at: string };
type FormResponse = Roadmap | { message?: string };

const ROLE_OPTIONS = [
  "Security analyst",
  "Software developer",
  "Data analyst",
  "Product designer",
  "Technical support specialist",
  "Cloud engineer",
  "Project manager",
  "Other role",
];

export function CareerRoadmap() {
  const [selectedRole, setSelectedRole] = useState("");
  const [customRole, setCustomRole] = useState("");
  const [currentSkills, setCurrentSkills] = useState("");
  const [hoursPerWeek, setHoursPerWeek] = useState(5);
  const [savedRoadmaps, setSavedRoadmaps] = useState<RoadmapSummary[]>([]);
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [pending, setPending] = useState(false);
  const [listPending, setListPending] = useState(true);
  const [error, setError] = useState("");
  const targetRole = selectedRole === "Other role" ? customRole.trim() : selectedRole;

  useEffect(() => {
    let active = true;
    fetch("/api/career-roadmaps", { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json().catch(() => null) as RoadmapSummary[] | { message?: string } | null;
        if (!response.ok || !Array.isArray(body)) throw new Error((body && "message" in body && body.message) || "Unable to load saved roadmaps.");
        if (active) setSavedRoadmaps(body);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load saved roadmaps.");
      })
      .finally(() => { if (active) setListPending(false); });
    return () => { active = false; };
  }, []);

  async function generateRoadmap(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!targetRole) return;
    setPending(true);
    setError("");
    setRoadmap(null);
    try {
      const response = await fetch("/api/career-roadmaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target_role: targetRole, current_skills: currentSkills, hours_per_week: hoursPerWeek }),
        cache: "no-store",
      });
      const body = await response.json().catch(() => null) as FormResponse | null;
      if (!response.ok || !body || "message" in body) {
        setError((body && "message" in body && body.message) || "Unable to generate a roadmap.");
        return;
      }
      const saved = body as Roadmap;
      setRoadmap(saved);
      setSavedRoadmaps((current) => [
        { id: saved.id, target_role: saved.target_role, created_at: saved.created_at },
        ...current.filter((item) => item.id !== saved.id),
      ]);
    } catch {
      setError("Unable to reach the career roadmap service.");
    } finally {
      setPending(false);
    }
  }

  async function openRoadmap(id: number) {
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/career-roadmaps/${id}`, { cache: "no-store" });
      const body = await response.json().catch(() => null) as FormResponse | null;
      if (!response.ok || !body || "message" in body) {
        setError((body && "message" in body && body.message) || "Unable to open this roadmap.");
        return;
      }
      setRoadmap(body as Roadmap);
      setSelectedRole(ROLE_OPTIONS.includes((body as Roadmap).target_role) ? (body as Roadmap).target_role : "Other role");
      if (!ROLE_OPTIONS.includes((body as Roadmap).target_role)) setCustomRole((body as Roadmap).target_role);
    } catch {
      setError("Unable to open this roadmap.");
    } finally {
      setPending(false);
    }
  }

  async function deleteRoadmap(id: number) {
    const response = await fetch(`/api/career-roadmaps/${id}`, { method: "DELETE" });
    if (!response.ok) {
      setError("Unable to delete this roadmap.");
      return;
    }
    setSavedRoadmaps((current) => current.filter((item) => item.id !== id));
    if (roadmap?.id === id) setRoadmap(null);
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading">
        <div className="scanner-heading-mark"><BriefcaseBusiness size={20} aria-hidden="true" /></div>
        <div>
          <p className="eyebrow">AI CAREER PLANNING</p>
          <h2>Career Roadmap</h2>
          <p>Generate staged learning goals, practical projects, and measurable milestones for a target role.</p>
        </div>
      </header>

      <section className="glass-panel scanner-form-panel roadmap-form-panel" aria-labelledby="roadmap-form-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">PERSONALIZED TO YOUR TIME AND SKILLS</p>
            <h3 id="roadmap-form-heading">Choose a target role</h3>
          </div>
          <span className="scanner-private"><BriefcaseBusiness size={12} aria-hidden="true" />SAVED TO YOUR ACCOUNT</span>
        </div>
        <form className="career-form" onSubmit={generateRoadmap}>
          <div className="roadmap-input-grid">
            <label className="scanner-field"><span>Target job role</span>
              <select value={selectedRole} onChange={(event) => setSelectedRole(event.target.value)} disabled={pending} required>
                <option value="" disabled>Select a role</option>
                {ROLE_OPTIONS.map((role) => <option key={role} value={role}>{role}</option>)}
              </select>
            </label>
            {selectedRole === "Other role" && <label className="scanner-field"><span>Custom role</span><input value={customRole} onChange={(event) => setCustomRole(event.target.value)} maxLength={160} required disabled={pending} placeholder="Enter a target role" /></label>}
            <label className="scanner-field"><span>Hours available each week</span>
              <select value={hoursPerWeek} onChange={(event) => setHoursPerWeek(Number(event.target.value))} disabled={pending}>
                {[3, 5, 8, 10, 15, 20].map((hours) => <option key={hours} value={hours}>{hours} hours</option>)}
              </select>
            </label>
          </div>
          <label className="scanner-field"><span>Current skills and experience <small>OPTIONAL</small></span>
            <textarea value={currentSkills} onChange={(event) => setCurrentSkills(event.target.value)} rows={4} maxLength={2000} disabled={pending} placeholder="Describe skills or relevant experience to tailor the stages." />
          </label>
          <button className="analyze-button roadmap-generate-button" type="submit" disabled={!targetRole || pending}>
            {pending ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <BriefcaseBusiness size={16} aria-hidden="true" />}
            {pending ? "Generating with AI..." : "Generate and save roadmap"}
            {!pending && <ArrowRight size={15} aria-hidden="true" />}
          </button>
        </form>
        {error && <p className="scanner-error" role="alert">{error}</p>}
        <p className="roadmap-provider-note"><Clock3 size={14} aria-hidden="true" />Your target role and optional skills go to the server-configured AI provider. The skills text is not stored; only the generated roadmap and role are saved to your account.</p>
      </section>

      <div className="roadmap-content-grid">
        <section className="glass-panel history-panel saved-roadmaps-panel" aria-labelledby="saved-roadmaps-heading">
          <div className="panel-heading"><div><p className="eyebrow">PRIVATE TO YOUR ACCOUNT</p><h3 id="saved-roadmaps-heading">Saved roadmaps</h3></div><span className="history-count">{savedRoadmaps.length}</span></div>
          {listPending ? <p className="scanner-intro">Loading saved roadmaps...</p> : savedRoadmaps.length ? <ul>{savedRoadmaps.map((item) => <li key={item.id}><button type="button" onClick={() => openRoadmap(item.id)} disabled={pending} className={roadmap?.id === item.id ? "roadmap-list-button roadmap-list-button--active" : "roadmap-list-button"}><span>{item.target_role}</span><small>{new Date(item.created_at).toLocaleDateString()}</small></button><button type="button" className="icon-button roadmap-delete-button" onClick={() => deleteRoadmap(item.id)} disabled={pending} aria-label={`Delete roadmap for ${item.target_role}`}><Trash2 size={14} aria-hidden="true" /></button></li>)}</ul> : <p className="scanner-intro">Your generated roadmaps will be saved here.</p>}
        </section>

        <section className="roadmap-display" aria-live="polite">
          {!roadmap ? <div className="glass-panel roadmap-empty-panel"><p className="eyebrow">LEARNING PLAN</p><h3>Your roadmap will appear here</h3><p>Choose a role and share optional skill context to generate a staged plan.</p></div> : <>
            <div className="glass-panel roadmap-summary-panel"><p className="eyebrow">ROADMAP · {roadmap.target_role.toUpperCase()}</p><h3>{roadmap.target_role}</h3><p>{roadmap.role_summary}</p><div className="roadmap-skill-list">{roadmap.skills_to_build.map((skill) => <span key={skill}>{skill}</span>)}</div></div>
            <div className="roadmap-stages">{roadmap.stages.map((stage, index) => <article className="glass-panel roadmap-stage" key={`${stage.title}-${index}`}><div className="roadmap-stage-heading"><span>{String(index + 1).padStart(2, "0")}</span><div><h3>{stage.title}</h3><small>{stage.duration}</small></div></div><div><h4>Skills and objectives</h4><ul>{stage.objectives.map((objective) => <li key={objective}>{objective}</li>)}</ul></div><div><h4>Project</h4><p>{stage.project}</p></div><div><h4>Milestones</h4><ul>{stage.milestones.map((milestone) => <li key={milestone}>{milestone}</li>)}</ul></div></article>)}</div>
          </>}
        </section>
      </div>
    </main>
  );
}