
import { useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutDashboard, Activity, SlidersHorizontal, Bot,
  Target, Trophy, Settings as SettingsIcon, Bell, ChevronDown, ArrowUpRight,
  CreditCard, Wallet, CalendarDays, ShieldCheck, BookOpen,
  Sparkles, Menu, X, Plus, TrendingUp, HelpCircle,
  CheckCircle2, AlertCircle, Clock, Lock, Trash2
} from "lucide-react";

import CreditHealth from "./pages/CreditHealth";
import WhatIfSimulator from "./pages/WhatIfSimulator";
import AICreditCoach from "./pages/AICreditCoach";
import PaymentTracker from "./pages/PaymentTracker";
import Learn from "./pages/Learn";
import ImprovementPlan from "./pages/ImprovementPlan";
import CreditHabits from "./pages/CreditHabits";
import Settings from "./pages/Settings";
import GettingStarted from "./components/GettingStarted";
import { WorkspaceProvider, useWorkspace } from "./context/WorkspaceContext";

import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from "recharts";

const navigation = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Credit Health", icon: Activity },
  { name: "What-If Simulator", icon: SlidersHorizontal },
  { name: "Payment Tracker", icon: CalendarDays },
  { name: "Improvement Plan", icon: Target },
  { name: "Credit Habits", icon: Trophy },
  { name: "Learn", icon: BookOpen },
  { name: "AI Coach", page: "AI Credit Coach", icon: Bot },
];

const HASH_TO_PAGE = {
  overview: "Overview",
  health: "Credit Health",
  payments: "Payment Tracker",
  learn: "Learn",
  simulator: "What-If Simulator",
  coach: "AI Credit Coach",
  plan: "Improvement Plan",
  habits: "Credit Habits",
  settings: "Settings"
};

const PAGE_TO_HASH = Object.fromEntries(
  Object.entries(HASH_TO_PAGE).map(([hash, page]) => [page, hash])
);

function getScoreCategory(score) {
  if (!score || score < 300) return { label: "Not entered · Add score", pill: "neutral", heading: "Add your credit score to personalize insights." };
  if (score >= 750) return { label: "Excellent · Strong profile", pill: "green", heading: "You're maintaining strong credit health." };
  if (score >= 700) return { label: "Good · Healthy range", pill: "green", heading: "Your credit health is on a solid track." };
  if (score >= 650) return { label: "Fair · Building momentum", pill: "orange", heading: "Consistent habits can help strengthen your profile." };
  return { label: "Fair · Room to improve", pill: "orange", heading: "You're building your credit health." };
}

function Sidebar({ active, setActive, mobileOpen, setMobileOpen, onTakeTour }) {
  const { profile, user } = useWorkspace();
  const displayName = profile?.fullName || user?.fullName || "CreditWise User";
  const initial = displayName.trim().charAt(0).toUpperCase() || "C";

  return (
    <>
      {mobileOpen && (
        <div className="mobile-overlay" onClick={() => setMobileOpen(false)} />
      )}

      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon"><Activity size={23} /></div>
          <span>credit<span className="brand-light">wise</span></span>
          <button className="mobile-close" onClick={() => setMobileOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="nav-list">
          {navigation.map(({ name, page, icon: Icon }) => (
            <button
              key={name}
              className={`nav-item ${active === (page || name) ? "nav-active" : ""}`}
              onClick={() => {
                setActive(page || name);
                setMobileOpen(false);
              }}
            >
              <Icon size={19} />
              <span>{name}</span>
              {name === "AI Coach" && <span className="ai-dot" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="nav-item cw-tour-link"
            onClick={() => {
              setMobileOpen(false);
              onTakeTour();
            }}
          >
            <HelpCircle size={19} />
            <span>Take a Tour</span>
          </button>

          <button
            type="button"
            className="profile cw-profile-btn"
            onClick={() => {
              setActive("Settings");
              setMobileOpen(false);
            }}
            title="Open Profile & Settings"
          >
            <div className="avatar">{initial}</div>
            <div className="profile-info">
              <strong>{displayName}</strong>
              <span>{user?.isDemo ? (profile?.accountLabel || "Demo account") : "Local account"}</span>
            </div>
            <ChevronDown size={17} />
          </button>

          <button
            className={`nav-item ${active === "Settings" ? "nav-active" : ""}`}
            onClick={() => {
              setActive("Settings");
              setMobileOpen(false);
            }}
          >
            <SettingsIcon size={19} />
            <span>Settings</span>
          </button>
        </div>
      </aside>
    </>
  );
}

function ScoreGauge({ score }) {
  const safeScore = score && score >= 300 ? Math.min(900, score) : 300;
  const percentage = Math.max(0, Math.min(100, ((safeScore - 300) / 600) * 100));
  const circumference = 2 * Math.PI * 74;
  const offset = circumference * (1 - percentage / 100);

  return (
    <div className="gauge-wrap">
      <svg viewBox="0 0 180 180" className="gauge">
        <circle cx="90" cy="90" r="74" fill="none" stroke="#edf1f3" strokeWidth="13" />
        <circle
          cx="90" cy="90" r="74"
          fill="none"
          stroke={score && score >= 300 ? "#15966b" : "#c7d3ce"}
          strokeWidth="13"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={score && score >= 300 ? offset : circumference}
          transform="rotate(-90 90 90)"
          className="gauge-progress"
        />
      </svg>
      <div className="gauge-value">
        <span className="score-number">{score && score >= 300 ? score : "—"}</span>
        <span className="score-caption">OUT OF 900</span>
      </div>
    </div>
  );
}

function Dashboard({ onNavigate }) {
  const {
    profile,
    settings,
    plan,
    activities,
    backendConnected,
    addActivity,
    deleteActivity,
    showToast
  } = useWorkspace();

  const score = Number(profile?.score) || 0;
  const limit = Number(profile?.creditLimit) || 0;
  const [balanceOverride, setBalanceOverride] = useState(null);
  const balance = balanceOverride !== null ? balanceOverride : (Number(profile?.cardBalance) || 0);
  const setBalance = setBalanceOverride;
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [showAddActivity, setShowAddActivity] = useState(false);
  const [newAct, setNewAct] = useState({ title: "", amount: "", type: "info" });

  const sliderMax = Math.max(limit, 10000);
  const simUtilization = limit > 0 ? Math.round((balance / limit) * 100) : 0;
  const actualUtilization = limit > 0 ? Math.round((Number(profile?.cardBalance || 0) / limit) * 100) : 0;

  const paymentPct = profile?.totalPayments > 0
    ? Math.round((Math.min(profile.onTimePayments, profile.totalPayments) / profile.totalPayments) * 100)
    : 0;

  const loans = Array.isArray(profile?.loans) ? profile.loans : [];
  const totalLoanBalance = loans.reduce((s, l) => s + (Number(l.balance) || 0), 0);
  const totalOutstanding = totalLoanBalance + (Number(profile?.cardBalance) || 0);
  const activeAccounts = (Number(profile?.creditCards) || 0) + loans.length;

  const planTasks = Array.isArray(plan?.tasks) ? plan.tasks : [];
  const planDone = planTasks.filter(t => t.completed).length;
  const planPct = planTasks.length > 0 ? Math.round((planDone / planTasks.length) * 100) : 0;

  const scoreHistory = Array.isArray(profile?.scoreHistory) && profile.scoreHistory.length > 0
    ? profile.scoreHistory
    : [{ month: "Now", score }];
  const deltaPoints = scoreHistory.length >= 2
    ? scoreHistory[scoreHistory.length - 1].score - scoreHistory[0].score
    : 0;

  const scoreCategory = getScoreCategory(score);
  const firstName = (profile?.fullName || "there").split(" ")[0];
  const todayFormatted = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  }).toUpperCase();

  const recommendations = useMemo(() => {
    const items = [];
    if (actualUtilization > 30) {
      items.push({
        title: "Reduce credit utilization",
        description: `Your current utilization is ${actualUtilization}%. Consider a manageable repayment plan.`,
        tag: actualUtilization > 50 ? "High priority" : "Important",
        icon: CreditCard,
        target: "What-If Simulator"
      });
    } else {
      items.push({
        title: "Explore repayment scenarios",
        description: `Your utilization is ${actualUtilization}%. Model future card or loan balances in the simulator.`,
        tag: "Healthy range",
        icon: CreditCard,
        target: "What-If Simulator"
      });
    }
    items.push({
      title: "Track EMIs & payment habits",
      description: `Build streaks and keep reminders ready for ${activeAccounts} active account${activeAccounts === 1 ? "" : "s"}.`,
      tag: "Important",
      icon: CalendarDays,
      target: "Credit Habits"
    });
    return items;
  }, [actualUtilization, activeAccounts]);

  const visibleActivities = showAllActivity ? activities : activities.slice(0, 4);

  async function handleAddActivity(e) {
    e.preventDefault();
    if (newAct.title.trim().length < 2) return;
    try {
      await addActivity({
        title: newAct.title.trim(),
        amount: newAct.amount.trim() || "Logged",
        type: newAct.type,
        category: "Manual"
      });
      setNewAct({ title: "", amount: "", type: "info" });
      setShowAddActivity(false);
      showToast("Activity logged.");
    } catch (err) {
      showToast(err.message || "Could not log activity.", "error");
    }
  }

  const showDemoTag = profile?.isDemoData && settings?.privacy?.showDemoBadge !== false;

  return (
    <>
      <div className="welcome-section">
        <div>
          <div className="eyebrow">{todayFormatted}</div>
          <h1>Good morning, {firstName} <span>✦</span></h1>
          <p>Here's an overview of your credit health, active accounts and improvement progress.</p>
        </div>
        <button className="primary-button" onClick={() => onNavigate("What-If Simulator")}>
          <Sparkles size={17} /> Explore your credit
        </button>
      </div>

      <div className="dashboard-grid top-grid">
        <section className="panel score-panel" data-tour-target="overview-score">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">YOUR CREDIT SCORE</span>
              <h2>Credit overview</h2>
            </div>
            <span className="live-tag">
              <span /> {showDemoTag ? "DEMO DATA" : "YOUR PROFILE"}
            </span>
          </div>

          <div className="score-content">
            <ScoreGauge score={score} />
            <div className="score-details">
              <span className={`status-pill ${scoreCategory.pill === "green" ? "cw-status-green" : ""}`}>
                {scoreCategory.label}
              </span>
              <h3>{scoreCategory.heading}</h3>
              <p>
                Total outstanding balance: <strong>₹{totalOutstanding.toLocaleString("en-IN")}</strong>{" "}
                across {activeAccounts} active account{activeAccounts === 1 ? "" : "s"}.
              </p>
              <div className="score-meta">
                <div>
                  <span>Last updated</span>
                  <strong>{profile?.lastUpdated || "—"}</strong>
                </div>
                <div>
                  <span>Improvement plan</span>
                  <strong>{planDone}/{planTasks.length} tasks ({planPct}%)</strong>
                </div>
              </div>
            </div>
          </div>
          <div className="score-note">
            <ShieldCheck size={16} />
            {profile?.isDemoData
              ? "Your score is illustrative sample data, not a verified bureau score."
              : "Self-entered score — CreditWise does not connect to live CIBIL bureaus."}
          </div>
        </section>

        <section className="panel trend-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">SCORE HISTORY</span>
              <h2>Your progress</h2>
            </div>
            <span className="trend-badge">
              <TrendingUp size={14} /> {deltaPoints >= 0 ? `+${deltaPoints}` : deltaPoints} points
            </span>
          </div>
          <div className="trend-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={scoreHistory}>
                <defs>
                  <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#15966b" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#15966b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="#edf1f3" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#87939b", fontSize: 12 }} />
                <YAxis domain={["dataMin - 20", "dataMax + 20"]} hide />
                <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #e8edef" }} />
                <Area type="monotone" dataKey="score" stroke="#15966b" strokeWidth={3} fill="url(#scoreGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-footer">
            <span>{scoreHistory[0]?.month || "Start"}</span>
            <span>{scoreHistory[scoreHistory.length - 1]?.month || "Latest"}</span>
          </div>
          <p className="chart-disclaimer">
            {profile?.isDemoData ? "Illustrative historical data for the demo." : "Based on your recorded score history."}
          </p>
        </section>
      </div>

      <div className="section-heading">
        <div>
          <h2>Your credit health</h2>
          <p>Understand the factors that influence your credit profile.</p>
        </div>
        <button className="text-button" onClick={() => onNavigate("Credit Health")}>
          View details <ArrowUpRight size={15} />
        </button>
      </div>

      <div className="health-grid">
        <HealthCard
          icon={CreditCard}
          title="Credit utilization"
          value={`${actualUtilization}%`}
          subtitle={`₹${Number(profile?.cardBalance || 0).toLocaleString("en-IN")} of ₹${limit.toLocaleString("en-IN")}`}
          percent={Math.min(actualUtilization, 100)}
          color={actualUtilization <= 30 ? "green" : "orange"}
        />
        <HealthCard
          icon={CalendarDays}
          title="Payment history"
          value={`${paymentPct}%`}
          subtitle={`${profile?.onTimePayments || 0} of ${profile?.totalPayments || 0} on time`}
          percent={paymentPct}
          color="green"
        />
        <HealthCard
          icon={Clock}
          title="Improvement plan"
          value={`${planPct}%`}
          subtitle={`${planDone} of ${planTasks.length} tasks done`}
          percent={planPct}
          color="blue"
        />
        <HealthCard
          icon={Wallet}
          title="Credit accounts"
          value={`${activeAccounts} accounts`}
          subtitle={`${profile?.creditCards || 0} cards · ${loans.length} loans`}
          percent={Math.min(100, activeAccounts * 18)}
          color="purple"
        />
      </div>

      <div className="content-grid">
        <section className="panel recommendation-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">PERSONALIZED GUIDANCE</span>
              <h2>Recommended next steps</h2>
            </div>
            <button className="text-button" onClick={() => onNavigate("Improvement Plan")}>
              Full plan <ArrowUpRight size={14} />
            </button>
          </div>

          <div className="recommendation-list">
            {recommendations.map((item, i) => {
              const Icon = item.icon;
              return (
                <button
                  type="button"
                  className="recommendation-item cw-rec-btn"
                  key={item.title}
                  onClick={() => onNavigate(item.target)}
                >
                  <div className={`recommendation-icon rec-${i}`}><Icon size={19} /></div>
                  <div className="recommendation-text">
                    <strong>{item.title}</strong>
                    <p>{item.description}</p>
                    <span className="priority-tag">{item.tag}</span>
                  </div>
                  <ArrowUpRight size={17} className="recommendation-arrow" />
                </button>
              );
            })}
          </div>
        </section>

        <section className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">YOUR FINANCES</span>
              <h2>Recent activity</h2>
            </div>
            <button
              className="icon-button"
              onClick={() => setShowAddActivity(v => !v)}
              title="Log a new activity"
              disabled={!backendConnected}
            >
              {showAddActivity ? <X size={16} /> : <Plus size={18} />}
            </button>
          </div>

          {showAddActivity && (
            <form className="cw-mini-act-form" onSubmit={handleAddActivity}>
              <input
                type="text"
                placeholder="Activity description (e.g., Paid HDFC bill)"
                value={newAct.title}
                onChange={e => setNewAct(a => ({ ...a, title: e.target.value }))}
                maxLength={100}
                required
              />
              <div className="cw-mini-act-row">
                <input
                  type="text"
                  placeholder="Amount/status"
                  value={newAct.amount}
                  onChange={e => setNewAct(a => ({ ...a, amount: e.target.value }))}
                  maxLength={30}
                />
                <select
                  value={newAct.type}
                  onChange={e => setNewAct(a => ({ ...a, type: e.target.value }))}
                >
                  <option value="info">Info</option>
                  <option value="success">Completed</option>
                  <option value="warning">Due / Warning</option>
                </select>
                <button type="submit" className="report-primary-button">Log</button>
              </div>
            </form>
          )}

          <div className="activity-list">
            {visibleActivities.length === 0 ? (
              <p className="cw-muted-small" style={{ padding: "12px 0" }}>No recent activity logged yet.</p>
            ) : (
              visibleActivities.map((item) => (
                <div className="activity-item" key={item.id || item.title}>
                  <div className={`activity-icon ${item.type}`}>
                    {item.type === "warning" ? <AlertCircle size={18} /> : item.type === "success" ? <CheckCircle2 size={18} /> : <Activity size={18} />}
                  </div>
                  <div className="activity-info">
                    <strong>{item.title}</strong>
                    <span>{item.date}{item.isDemo ? " · Demo" : ""}</span>
                  </div>
                  <strong className="activity-amount">{item.amount}</strong>
                  {showAllActivity && item.id && backendConnected && (
                    <button
                      type="button"
                      className="cw-icon-action danger"
                      onClick={() => deleteActivity(item.id)}
                      title="Delete activity"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
          {activities.length > 4 && (
            <button
              className="full-width-button"
              onClick={() => setShowAllActivity(v => !v)}
            >
              {showAllActivity ? "Show fewer" : `View all activity (${activities.length})`} <ArrowUpRight size={15} />
            </button>
          )}
        </section>
      </div>

      <section className="coach-banner">
        <div className="coach-symbol"><Sparkles size={27} /></div>
        <div className="coach-copy">
          <span>YOUR PERSONAL FINANCIAL COMPANION</span>
          <h2>Have a question about your credit?</h2>
          <p>Get guidance from your private AI Credit Coach. It asks questions to understand your situation before recommending actions.</p>
        </div>
        <button className="coach-button" onClick={() => onNavigate("AI Credit Coach")}>
          <Bot size={17} /> Talk to AI Coach <ArrowUpRight size={15} />
        </button>
      </section>

      <section className="panel simulator-preview" id="simulator">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">INTERACTIVE TOOL</span>
            <h2>Try the What-If Simulator</h2>
            <p>Explore how changing your outstanding balance affects credit utilization.</p>
          </div>
          <button className="text-button" onClick={() => onNavigate("What-If Simulator")}>
            Full simulator <ArrowUpRight size={15} />
          </button>
        </div>
        <div className="simulator-content">
          <div className="simulator-control">
            <div className="slider-label">
              <span>Outstanding card balance</span>
              <strong>₹{balance.toLocaleString("en-IN")}</strong>
            </div>
            <input
              type="range"
              min="0"
              max={sliderMax}
              step="1000"
              value={Math.min(balance, sliderMax)}
              onChange={(e) => setBalance(Number(e.target.value))}
            />
            <div className="slider-range"><span>₹0</span><span>₹{sliderMax.toLocaleString("en-IN")}</span></div>
          </div>
          <div className="simulator-result">
            <span>SIMULATED UTILIZATION</span>
            <strong>{simUtilization}%</strong>
            <div className="progress-track"><div style={{ width: `${Math.min(simUtilization, 100)}%` }} /></div>
            <p>{simUtilization > 30 ? "Consider exploring a manageable repayment plan." : "Your simulated utilization is relatively low."}</p>
          </div>
        </div>
        <p className="chart-disclaimer">This simulator calculates utilization only. It does not predict an actual credit score change.</p>
      </section>
    </>
  );
}

function HealthCard({ icon: Icon, title, value, subtitle, percent, color }) {
  return (
    <section className="panel health-card">
      <div className={`health-icon ${color}`}><Icon size={19} /></div>
      <span className="health-title">{title}</span>
      <strong className="health-value">{value}</strong>
      <span className="health-subtitle">{subtitle}</span>
      <div className="mini-progress"><div className={color} style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} /></div>
    </section>
  );
}

function AppShell({ active, setActive, mobileOpen, setMobileOpen }) {
  const {
    user,
    profile,
    settings,
    activities,
    syncError,
    toast,
    backendConnected,
    markAllNotificationsRead,
    loading,
    onboardingCompleted,
    completeOnboarding,
    showToast
  } = useWorkspace();

  const [notifOpen, setNotifOpen] = useState(false);
  const [gettingStartedOpen, setGettingStartedOpen] = useState(false);
  const [gettingStartedKey, setGettingStartedKey] = useState(0);
  const [dismissedForUser, setDismissedForUser] = useState("");
  const notifRef = useRef(null);

  const unreadItems = useMemo(() => activities.filter(a => !a.read), [activities]);
  const showDemoBadge = (user?.isDemo || profile?.isDemoData) && settings?.privacy?.showDemoBadge !== false;
  const initial = (profile?.fullName || user?.fullName || "R").trim().charAt(0).toUpperCase();

  const showGettingStarted = gettingStartedOpen || (
    !loading && !onboardingCompleted && user?.id !== dismissedForUser
  );

  function openGettingStarted() {
    setGettingStartedKey(value => value + 1);
    setGettingStartedOpen(true);
  }

  async function finishGettingStarted() {
    setDismissedForUser(user?.id || "");
    try {
      await completeOnboarding(true);
      setGettingStartedOpen(false);
    } catch (err) {
      showToast(err.message || "Could not save your tour preference.", "error");
      setGettingStartedOpen(false);
    }
  }

  useEffect(() => {
    function handleOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const pageTitle = active === "AI Credit Coach" ? "AI Coach" : active;

  return (
    <div className="app-shell">
      <Sidebar
        active={active}
        setActive={setActive}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        onTakeTour={openGettingStarted}
      />

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setMobileOpen(true)}>
              <Menu size={22} />
            </button>
            <span className="breadcrumb">Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{pageTitle}</strong>
          </div>
          <div className="topbar-right">
            {showDemoBadge && <div className="demo-account"><span /> DEMO ACCOUNT</div>}
            <div className="cw-notif-wrap" ref={notifRef}>
              <button
                className="top-icon"
                title="Notifications"
                onClick={() => setNotifOpen(v => !v)}
              >
                <Bell size={19} />
                {unreadItems.length > 0 && <i />}
              </button>
              {notifOpen && (
                <div className="cw-notif-popover">
                  <div className="cw-notif-head">
                    <strong>Notifications ({unreadItems.length})</strong>
                    {unreadItems.length > 0 && backendConnected && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => markAllNotificationsRead()}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="cw-notif-list">
                    {activities.slice(0, 6).map(item => (
                      <div key={item.id || item.title} className={`cw-notif-item ${!item.read ? "unread" : ""}`}>
                        <strong>{item.title}</strong>
                        <span>{item.date} · {item.amount}</span>
                      </div>
                    ))}
                    {activities.length === 0 && <p className="cw-muted-small">No notifications yet.</p>}
                  </div>
                  <button
                    type="button"
                    className="full-width-button"
                    onClick={() => { setNotifOpen(false); setActive("Settings"); }}
                  >
                    Notification preferences
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              className="top-avatar cw-avatar-btn"
              onClick={() => setActive("Settings")}
              title="Profile & Settings"
            >
              {initial}
            </button>
          </div>
        </header>

        <div className="page-content">
          {syncError && (
            <div className="cw-sync-banner">
              <AlertCircle size={15} />
              <span>{syncError}</span>
            </div>
          )}

          {active === "Overview" ? (
            <Dashboard onNavigate={setActive} />
          ) : active === "Credit Health" ? (
            <CreditHealth />
          ) : active === "Payment Tracker" ? (
            <PaymentTracker />
          ) : active === "Learn" ? (
            <Learn />
          ) : active === "What-If Simulator" ? (
            <WhatIfSimulator />
          ) : active === "AI Credit Coach" ? (
            <AICreditCoach />
          ) : active === "Improvement Plan" ? (
            <ImprovementPlan />
          ) : active === "Credit Habits" ? (
            <CreditHabits />
          ) : (
            <Settings />
          )}

          <footer className="footer">
            <span>© 2026 CreditWise. Built for healthier financial decisions.</span>
            <span><Lock size={12} /> Privacy-first · {user?.isDemo ? "Demo environment" : "Local isolated workspace"}</span>
          </footer>
        </div>
      </main>

      {toast && (
        <div className={`cw-toast ${toast.type || "success"}`} role="status">
          {toast.type === "error" ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{toast.message}</span>
        </div>
      )}
      <GettingStarted
        key={gettingStartedKey}
        open={showGettingStarted}
        onClose={finishGettingStarted}
        onFinish={finishGettingStarted}
        onNavigate={setActive}
      />
    </div>
  );
}

export default function App() {
  const [active, setActiveState] = useState(() => {
    const hash = window.location.hash.replace(/^#/, "").toLowerCase();
    return HASH_TO_PAGE[hash] || "Overview";
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  const setActive = (page) => {
    setActiveState(page);
    const hash = PAGE_TO_HASH[page];
    if (hash) {
      window.location.hash = hash;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace(/^#/, "").toLowerCase();
      if (HASH_TO_PAGE[hash]) {
        setActiveState(HASH_TO_PAGE[hash]);
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <WorkspaceProvider onNavigate={setActive}>
      <AppShell
        active={active}
        setActive={setActive}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
    </WorkspaceProvider>
  );
}
