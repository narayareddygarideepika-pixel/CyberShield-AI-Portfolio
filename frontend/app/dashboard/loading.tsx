export default function DashboardLoading() {
  return (
    <main className="dashboard-content" aria-label="Loading your security overview" aria-busy="true">
      <div className="skeleton-line skeleton-line--wide" />
      <div className="skeleton-line skeleton-line--short" />
      <div className="stats-grid skeleton-stats">{[1, 2, 3, 4].map((item) => <div className="skeleton-block" key={item} />)}</div>
      <div className="skeleton-block skeleton-core" />
    </main>
  );
}