import { useState } from "react";
import {
  Settings as SettingsIcon, User, Bell, ShieldCheck, Trash2,
  Download, RotateCcw, MessageSquareOff, LogIn, LogOut, UserPlus,
  Check, AlertCircle, Database
} from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";

export default function Settings() {
  const {
    user,
    profile,
    settings,
    backendConnected,
    updateProfile,
    updateSettings,
    exportData,
    resetDemoWorkspace,
    wipeAllData,
    triggerClearChat,
    register,
    login,
    logout,
    showToast
  } = useWorkspace();

  const [profileDraft, setProfileDraft] = useState(null);
  const [settingsDraft, setSettingsDraft] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [error, setError] = useState("");
  const [confirmWipe, setConfirmWipe] = useState(false);

  // Optional local account auth state
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ fullName: "", email: "", password: "" });
  const [authBusy, setAuthBusy] = useState(false);

  const profileForm = profileDraft || {
    fullName: profile.fullName || "",
    email: profile.email || "",
    accountLabel: profile.accountLabel || "",
    score: profile.score || 0
  };
  const settingsForm = settingsDraft || settings;

  const setProfileForm = (updater) => {
    setProfileDraft(prev => {
      const base = prev || {
        fullName: profile.fullName || "",
        email: profile.email || "",
        accountLabel: profile.accountLabel || "",
        score: profile.score || 0
      };
      return typeof updater === "function" ? updater(base) : updater;
    });
  };
  const setSettingsForm = (updater) => {
    setSettingsDraft(prev => {
      const base = prev || settings;
      return typeof updater === "function" ? updater(base) : updater;
    });
  };

  async function handleSaveProfile(e) {
    e.preventDefault();
    setError("");
    if (!profileForm.fullName.trim()) {
      setError("Full name cannot be empty.");
      return;
    }
    const numericScore = Number(profileForm.score) || 0;
    if (numericScore !== 0 && (numericScore < 300 || numericScore > 900)) {
      setError("Credit score must be 0 (unknown) or between 300 and 900.");
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({
        fullName: profileForm.fullName.trim(),
        email: profileForm.email.trim(),
        accountLabel: profileForm.accountLabel.trim() || "Personal account",
        score: numericScore,
        activityLabel: "Profile details updated"
      });
      showToast("Profile updated.");
      setProfileDraft(null);
    } catch (err) {
      setError(err.message || "Failed to save profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveSettings(nextSettings) {
    setError("");
    setSavingSettings(true);
    try {
      await updateSettings(nextSettings);
      showToast("Preferences saved.");
      setSettingsDraft(null);
    } catch (err) {
      setError(err.message || "Failed to save settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  function toggleSetting(section, key) {
    const updated = {
      ...settingsForm,
      [section]: {
        ...settingsForm[section],
        [key]: !settingsForm[section][key]
      }
    };
    setSettingsForm(updated);
    if (backendConnected) {
      handleSaveSettings(updated);
    }
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setError("");
    setAuthBusy(true);
    try {
      if (authMode === "register") {
        await register(authForm);
      } else {
        await login({ email: authForm.email, password: authForm.password });
      }
      setAuthForm({ fullName: "", email: "", password: "" });
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleExport() {
    setError("");
    try {
      await exportData();
    } catch (err) {
      setError(err.message || "Could not export workspace data.");
    }
  }

  async function handleResetDemo() {
    setError("");
    try {
      await resetDemoWorkspace();
    } catch (err) {
      setError(err.message || "Could not restore demo workspace.");
    }
  }

  async function handleWipe() {
    setError("");
    try {
      await wipeAllData();
      setConfirmWipe(false);
    } catch (err) {
      setError(err.message || "Could not clear workspace data.");
    }
  }

  return (
    <div className="cw-module-page">
      <div className="cw-page-header">
        <div>
          <span className="eyebrow">WORKSPACE PREFERENCES</span>
          <h1>Settings &amp; Profile</h1>
          <p>
            Manage your profile details, notification preferences, privacy controls and local account isolation.
          </p>
        </div>
        <div className="analyzer-heading-icon">
          <SettingsIcon size={24} />
        </div>
      </div>

      {error && (
        <div className="report-error"><AlertCircle size={16} /> {error}</div>
      )}

      <div className="cw-settings-grid">
        {/* PROFILE */}
        <form className="panel cw-settings-card" onSubmit={handleSaveProfile}>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">USER PROFILE</span>
              <h2>Personal information</h2>
            </div>
            <User size={20} color="#16865f" />
          </div>

          <div className="analyzer-input-group">
            <label htmlFor="prof-name">Full name</label>
            <input
              id="prof-name"
              type="text"
              value={profileForm.fullName}
              onChange={e => setProfileForm(p => ({ ...p, fullName: e.target.value }))}
              maxLength={80}
            />
          </div>

          <div className="analyzer-input-group">
            <label htmlFor="prof-email">Email (optional)</label>
            <input
              id="prof-email"
              type="email"
              value={profileForm.email}
              onChange={e => setProfileForm(p => ({ ...p, email: e.target.value }))}
              maxLength={120}
            />
          </div>

          <div className="analyzer-input-group">
            <label htmlFor="prof-label">Account label</label>
            <input
              id="prof-label"
              type="text"
              value={profileForm.accountLabel}
              onChange={e => setProfileForm(p => ({ ...p, accountLabel: e.target.value }))}
              maxLength={40}
            />
          </div>

          <div className="analyzer-input-group">
            <label htmlFor="prof-score">Self-entered CIBIL score (0 if unknown, or 300–900)</label>
            <input
              id="prof-score"
              type="number"
              min="0"
              max="900"
              value={profileForm.score}
              onChange={e => setProfileForm(p => ({ ...p, score: e.target.value }))}
            />
          </div>

          <button type="submit" className="report-primary-button" disabled={savingProfile || !backendConnected}>
            <Check size={15} /> {savingProfile ? "Saving…" : "Save profile"}
          </button>
        </form>

        {/* GOALS & NOTIFICATIONS */}
        <section className="panel cw-settings-card">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">IN-APP PREFERENCES</span>
              <h2>Goals &amp; notifications</h2>
            </div>
            <Bell size={20} color="#16865f" />
          </div>

          <div className="cw-form-grid-compact">
            <div className="analyzer-input-group">
              <label htmlFor="goal-score">Target score</label>
              <input
                id="goal-score"
                type="number"
                min="300"
                max="900"
                value={settingsForm.account?.targetScore ?? 750}
                onChange={e => setSettingsForm(s => ({
                  ...s,
                  account: { ...s.account, targetScore: Number(e.target.value) }
                }))}
              />
            </div>
            <div className="analyzer-input-group">
              <label htmlFor="goal-util">Target utilization (%)</label>
              <input
                id="goal-util"
                type="number"
                min="5"
                max="50"
                value={settingsForm.account?.utilizationGoal ?? 30}
                onChange={e => setSettingsForm(s => ({
                  ...s,
                  account: { ...s.account, utilizationGoal: Number(e.target.value) }
                }))}
              />
            </div>
          </div>

          <button
            type="button"
            className="report-secondary-button"
            disabled={savingSettings || !backendConnected}
            onClick={() => handleSaveSettings(settingsForm)}
          >
            <Check size={14} /> Update goals
          </button>

          <div className="cw-toggle-list">
            {[
              ["paymentReminders", "Payment checklist reminders", "Show upcoming due reminders inside the app."],
              ["utilizationAlerts", "Utilization threshold alerts", "Highlight when utilization exceeds your goal."],
              ["milestoneAlerts", "Achievement toast notifications", "Celebrate newly unlocked habit milestones."]
            ].map(([key, title, desc]) => (
              <label className="cw-toggle-row" key={key}>
                <div>
                  <strong>{title}</strong>
                  <span>{desc}</span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(settingsForm.notifications?.[key])}
                  onChange={() => toggleSetting("notifications", key)}
                  disabled={!backendConnected}
                />
              </label>
            ))}
          </div>
          <p className="cw-muted-small">Note: Notifications are strictly in-app; no external SMS or emails are sent.</p>
        </section>

        {/* PRIVACY CONTROLS */}
        <section className="panel cw-settings-card">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">DATA PROTECTION</span>
              <h2>Privacy settings</h2>
            </div>
            <ShieldCheck size={20} color="#16865f" />
          </div>

          <div className="cw-toggle-list">
            <label className="cw-toggle-row">
              <div>
                <strong>Save workspace changes locally on backend</strong>
                <span>When turned off, new edits stay in memory only and are not written to disk.</span>
              </div>
              <input
                type="checkbox"
                checked={settingsForm.privacy?.persistData !== false}
                onChange={() => toggleSetting("privacy", "persistData")}
                disabled={!backendConnected}
              />
            </label>

            <label className="cw-toggle-row">
              <div>
                <strong>Anonymize personal details on export</strong>
                <span>Replaces your name and email with [REDACTED] in exported JSON files.</span>
              </div>
              <input
                type="checkbox"
                checked={settingsForm.privacy?.anonymizeExport !== false}
                onChange={() => toggleSetting("privacy", "anonymizeExport")}
                disabled={!backendConnected}
              />
            </label>

            <label className="cw-toggle-row">
              <div>
                <strong>Display demo data indicator badge</strong>
                <span>Clearly labels illustrative figures in the dashboard and top bar.</span>
              </div>
              <input
                type="checkbox"
                checked={settingsForm.privacy?.showDemoBadge !== false}
                onChange={() => toggleSetting("privacy", "showDemoBadge")}
                disabled={!backendConnected}
              />
            </label>
          </div>

          <div className="cw-privacy-note">
            <ShieldCheck size={16} />
            <p>
              AI Coach conversations stay in memory while you navigate the app and are cleared after a refresh or sign-out. Messages are sent to the configured Ollama service only as chat context.
            </p>
          </div>
        </section>

        {/* DATA MANAGEMENT & CHAT */}
        <section className="panel cw-settings-card">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">DATA MANAGEMENT</span>
              <h2>Controls &amp; cleanup</h2>
            </div>
            <Database size={20} color="#16865f" />
          </div>

          <div className="cw-action-stack">
            <button type="button" className="report-secondary-button cw-full-btn" onClick={triggerClearChat}>
              <MessageSquareOff size={15} /> Clear AI Credit Coach chat
            </button>

            <button
              type="button"
              className="report-secondary-button cw-full-btn"
              onClick={handleExport}
              disabled={!backendConnected}
            >
              <Download size={15} /> Export workspace data (JSON)
            </button>

            {user.isDemo && (
              <button
                type="button"
                className="report-secondary-button cw-full-btn"
                onClick={handleResetDemo}
                disabled={!backendConnected}
              >
                <RotateCcw size={15} /> Reset to illustrative demo data
              </button>
            )}

            {!confirmWipe ? (
              <button
                type="button"
                className="cw-danger-button cw-full-btn"
                onClick={() => setConfirmWipe(true)}
                disabled={!backendConnected}
              >
                <Trash2 size={15} /> Clear all workspace data
              </button>
            ) : (
              <div className="cw-confirm-box">
                <p>This permanently clears your profile metrics, plan tasks, habits and activities for this workspace.</p>
                <div className="cw-confirm-actions">
                  <button type="button" className="cw-danger-solid" onClick={handleWipe}>
                    Confirm clear
                  </button>
                  <button type="button" className="report-secondary-button" onClick={() => setConfirmWipe(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* OPTIONAL LOCAL ACCOUNT ISOLATION */}
      <section className="panel cw-account-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">OPTIONAL ACCOUNT ISOLATION</span>
            <h2>{user.isDemo ? "Sign in or create a private local account" : `Signed in as ${user.fullName}`}</h2>
            <p>
              {user.isDemo
                ? "You're currently exploring the default Demo Workspace. Create a local account if you want your own isolated workspace stored separately on this server."
                : `Your data is isolated under ${user.email}. Signing out returns to the demo workspace.`}
            </p>
          </div>
          {!user.isDemo && (
            <button type="button" className="report-secondary-button" onClick={logout}>
              <LogOut size={15} /> Sign out
            </button>
          )}
        </div>

        {user.isDemo && (
          <form className="cw-auth-form" onSubmit={handleAuthSubmit}>
            <div className="cw-filter-row" style={{ marginBottom: 14 }}>
              <button
                type="button"
                className={`cw-filter-chip ${authMode === "login" ? "active" : ""}`}
                onClick={() => setAuthMode("login")}
              >
                <LogIn size={13} /> Sign in
              </button>
              <button
                type="button"
                className={`cw-filter-chip ${authMode === "register" ? "active" : ""}`}
                onClick={() => setAuthMode("register")}
              >
                <UserPlus size={13} /> Create local account
              </button>
            </div>

            <div className="cw-auth-fields">
              {authMode === "register" && (
                <div className="analyzer-input-group">
                  <label htmlFor="auth-name">Full name</label>
                  <input
                    id="auth-name"
                    type="text"
                    value={authForm.fullName}
                    onChange={e => setAuthForm(f => ({ ...f, fullName: e.target.value }))}
                    required
                  />
                </div>
              )}
              <div className="analyzer-input-group">
                <label htmlFor="auth-email">Email</label>
                <input
                  id="auth-email"
                  type="email"
                  value={authForm.email}
                  onChange={e => setAuthForm(f => ({ ...f, email: e.target.value }))}
                  required
                />
              </div>
              <div className="analyzer-input-group">
                <label htmlFor="auth-pass">Password (min 8 chars)</label>
                <input
                  id="auth-pass"
                  type="password"
                  value={authForm.password}
                  onChange={e => setAuthForm(f => ({ ...f, password: e.target.value }))}
                  minLength={8}
                  required
                />
              </div>
              <button type="submit" className="report-primary-button" disabled={authBusy || !backendConnected}>
                {authBusy ? "Processing…" : authMode === "register" ? "Create account" : "Sign in"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
