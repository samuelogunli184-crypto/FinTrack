import {
  FiArrowUpRight,
  FiAlertCircle,
  FiCheckCircle,
  FiLock,
} from "react-icons/fi";

function FinancialInsights() {
  const insights = [
    {
      icon: <FiArrowUpRight />,
      title: "Your savings rate improved",
      description:
        "You saved 18% more this month compared to September.",
      type: "positive",
    },
    {
      icon: <FiAlertCircle />,
      title: "Transport spending increased",
      description:
        "You've spent 24% more on transportation this month.",
      type: "warning",
    },
    {
      icon: <FiCheckCircle />,
      title: "You're within your budget",
      description:
        "Your current spending is below your monthly average.",
      type: "success",
    },
  ];

  return (
    <section className="dashboard-panel insights-panel">
      <div className="panel-header">
        <div>
          <p className="panel-label">FINANCIAL INTELLIGENCE</p>
          <h2>FinTrack Insights</h2>
        </div>

        <div className="ai-badge">
          <span></span>
          AI
        </div>
      </div>

      <div className="insights-list">
        {insights.map((insight) => (
          <div
            className={`insight-item ${insight.type}`}
            key={insight.title}
          >
            <div className="insight-icon">
              {insight.icon}
            </div>

            <div className="insight-content">
              <strong>{insight.title}</strong>
              <p>{insight.description}</p>
            </div>
          </div>
        ))}
      </div>

      <button className="view-insights">
        View full financial analysis
        <FiArrowUpRight />
      </button>

      <div className="premium-note">
        <FiLock />
        <span>Advanced AI insights available on FinTrack Pro</span>
      </div>
    </section>
  );
}

export default FinancialInsights;