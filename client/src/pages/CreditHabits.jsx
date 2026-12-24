import { useMemo, useState } from "react";
import {
  Trophy, Plus, CheckCircle2, Circle, Flame, Trash2, Edit3,
  BellRing, CalendarDays, Info, ShieldCheck, Check, X, AlertCircle, Award
} from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";

const EMPTY_HABIT = {
  title: "",
  description: "",
  category: "Payments",
  frequency: "weekly",
  reminderDay: "",
  reminderNote: "In-app checklist reminder only"
};

export default function CreditHabits() {
  const {
    profile,
    habits,
    achievements,
    backendConnected,
    addHabit,
    updateHabit,
    toggleHabit,
    deleteHabit,
    showToast
  } = useWorkspace();

  const [showAdd, setShowAdd] = useState(false);
  const [newHabit, setNewHabit] = useState(EMPTY_HABIT);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const stats = useMemo(() => {
    const completedToday = habits.filter(h => h.completedToday).length;
    const bestStreak = habits.reduce((m, h) => Math.max(m, h.streak || 0), 0);
    const totalCompletions = habits.reduce((s, h) => s + (h.totalCompletions || 0), 0);
    const unlockedCount = achievements.filter(a => a.unlocked).length;
    return { completedToday, bestStreak, totalCompletions, unlockedCount };
  }, [habits, achievements]);

  const loans = useMemo(() => Array.isArray(profile.loans) ? profile.loans : [], [profile.loans]);
  const totalEmi = useMemo(
    () => loans.reduce((sum, l) => sum + (Number(l.emi) || 0), 0),
    [loans]
  );

  async function handleAdd(e) {
    e.preventDefault();
    setError("");
    if (newHabit.title.trim().length < 2) {
      setError("Please enter a habit title.");
      return;
    }
    try {
      await addHabit(newHabit);
      setNewHabit(EMPTY_HABIT);
      setShowAdd(false);
      showToast("Habit added to your tracker.");
    } catch (err) {
      setError(err.message || "Could not add habit.");
    }
  }

  async function handleToggle(habit) {
    setError("");
    setBusyId(habit.id);
    try {
      const res = await toggleHabit(habit.id);
      if (res?.completed) {
        showToast(`Checked off: ${habit.title}`);
      }
    } catch (err) {
      setError(err.message || "Could not update habit.");
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(habit) {
    setEditingId(habit.id);
    setEditDraft({
      title: habit.title,
      description: habit.description || "",
      category: habit.category,
      frequency: habit.frequency,
      reminderDay: habit.reminderDay ?? "",
      reminderNote: habit.reminderNote || ""
    });
  }

  async function saveEdit(habitId) {
    setError("");
    if (!editDraft.title || editDraft.title.trim().length < 2) {
      setError("Habit title is required.");
      return;
    }
    setBusyId(habitId);
    try {
      await updateHabit(habitId, editDraft);
      setEditingId(null);
      showToast("Habit updated.");
    } catch (err) {
      setError(err.message || "Could not update habit.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(habitId) {
    setError("");
    setBusyId(habitId);
    try {
      await deleteHabit(habitId);
      showToast("Habit deleted.");
    } catch (err) {
      setError(err.message || "Could not delete habit.");
    } finally {
      setBusyId(null);
    }
  }

  const todayCompletionPct = habits.length > 0
    ? Math.round((stats.completedToday / habits.length) * 100)
    : 0;

  return (
    <div className="cw-module-page">
      <div className="cw-page-header">
        <div>
          <span className="eyebrow">CONSISTENCY &amp; DISCIPLINE</span>
          <h1>Credit Habits</h1>
          <p>
            Track on-time payments, credit utilization checks and EMI schedules.
          </p>
        </div>
        <button
          className="report-primary-button"
          onClick={() => setShowAdd(v => !v)}
          disabled={!backendConnected}
        >
          <Plus size={15} /> Add habit
        </button>
      </div>

      <div className="analyzer-notice">
        <Info size={18} />
        <span>
          Reminders shown here are in-app checklist schedules only. CreditWise does not send SMS, email or push notifications unless an external notification service is configured.
        </span>
      </div>

      {error && (
        <div className="report-error"><AlertCircle size={16} /> {error}</div>
      )}

      <div className="cw-metrics-row">
        <div className="panel cw-stat-card">
          <span>Checked today</span>
          <strong>{stats.completedToday}/{habits.length}</strong>
          <div className="mini-progress"><div className="green" style={{ width: `${todayCompletionPct}%` }} /></div>
          <small>{todayCompletionPct}% of active habits</small>
        </div>
        <div className="panel cw-stat-card">
          <span>Best active streak</span>
          <strong><Flame size={20} color="#d97b29" style={{ verticalAlign: "middle" }} /> {stats.bestStreak}</strong>
          <small>Consecutive scheduled check-ins</small>
        </div>
        <div className="panel cw-stat-card">
          <span>Total check-ins</span>
          <strong>{stats.totalCompletions}</strong>
          <small>Logged in your workspace</small>
        </div>
        <div className="panel cw-stat-card">
          <span>Achievements</span>
          <strong>{stats.unlockedCount}/{achievements.length}</strong>
          <small>Milestones unlocked</small>
        </div>
      </div>

      {showAdd && (
        <form className="panel cw-inline-form" onSubmit={handleAdd}>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">NEW CREDIT HABIT</span>
              <h2>Create a habit to track</h2>
            </div>
            <button type="button" className="report-secondary-button" onClick={() => setShowAdd(false)}>
              <X size={15} /> Close
            </button>
          </div>
          <div className="cw-form-grid">
            <div className="analyzer-input-group cw-col-span-2">
              <label htmlFor="habit-title">Habit title *</label>
              <input
                id="habit-title"
                type="text"
                value={newHabit.title}
                onChange={e => setNewHabit(p => ({ ...p, title: e.target.value }))}
                placeholder="e.g., Pay card balance down below 30% before 15th"
                maxLength={100}
              />
            </div>

            <div className="analyzer-input-group">
              <label htmlFor="habit-category">Category</label>
              <select
                id="habit-category"
                value={newHabit.category}
                onChange={e => setNewHabit(p => ({ ...p, category: e.target.value }))}
              >
                <option value="Payments">Payments</option>
                <option value="Utilization">Utilization</option>
                <option value="Monitoring">Monitoring</option>
                <option value="Loans">Loans</option>
                <option value="Discipline">Discipline</option>
              </select>
            </div>

            <div className="analyzer-input-group">
              <label htmlFor="habit-freq">Frequency</label>
              <select
                id="habit-freq"
                value={newHabit.frequency}
                onChange={e => setNewHabit(p => ({ ...p, frequency: e.target.value }))}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>

            <div className="analyzer-input-group cw-col-span-2">
              <label htmlFor="habit-desc">Description</label>
              <textarea
                id="habit-desc"
                rows={2}
                value={newHabit.description}
                onChange={e => setNewHabit(p => ({ ...p, description: e.target.value }))}
                placeholder="What does completing this habit look like?"
                maxLength={300}
              />
            </div>

            <div className="analyzer-input-group">
              <label htmlFor="habit-day">Monthly reminder day (1–28, optional)</label>
              <input
                id="habit-day"
                type="number"
                min="1"
                max="28"
                value={newHabit.reminderDay}
                onChange={e => setNewHabit(p => ({ ...p, reminderDay: e.target.value }))}
                placeholder="e.g., 24"
              />
            </div>

            <div className="analyzer-input-group">
              <label htmlFor="habit-note">Reminder note</label>
              <input
                id="habit-note"
                type="text"
                value={newHabit.reminderNote}
                onChange={e => setNewHabit(p => ({ ...p, reminderNote: e.target.value }))}
                maxLength={120}
              />
            </div>
          </div>
          <div className="cw-form-actions">
            <span className="cw-muted-small">Reminders stay strictly inside your app checklist.</span>
            <button type="submit" className="report-primary-button"><Check size={15} /> Create habit</button>
          </div>
        </form>
      )}

      <div className="cw-habits-layout">
        <section className="panel cw-habits-list-panel" data-tour-target="habit-list">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">HABIT CHECKLIST</span>
              <h2>Your tracked habits</h2>
            </div>
            <BellRing size={20} color="#16865f" />
          </div>

          <div className="cw-task-list">
            {habits.length === 0 ? (
              <div className="cw-empty-inline">
                <Trophy size={26} />
                <p>No habits yet. Add your first habit to start building a streak.</p>
              </div>
            ) : (
              habits.map(habit => {
                const isEditing = editingId === habit.id;
                return (
                  <article key={habit.id} className={`cw-task-card ${habit.completedToday ? "completed" : ""}`}>
                    <button
                      className="cw-check-button"
                      onClick={() => handleToggle(habit)}
                      disabled={busyId === habit.id || !backendConnected}
                      aria-label={habit.completedToday ? "Unmark today" : "Mark completed today"}
                    >
                      {habit.completedToday ? <CheckCircle2 size={21} color="#15966b" /> : <Circle size={21} color="#9fb0a8" />}
                    </button>

                    <div className="cw-task-body">
                      {isEditing ? (
                        <div className="cw-edit-inline">
                          <input
                            type="text"
                            value={editDraft.title}
                            onChange={e => setEditDraft(d => ({ ...d, title: e.target.value }))}
                          />
                          <textarea
                            rows={2}
                            value={editDraft.description}
                            onChange={e => setEditDraft(d => ({ ...d, description: e.target.value }))}
                          />
                          <div className="cw-edit-row">
                            <select
                              value={editDraft.category}
                              onChange={e => setEditDraft(d => ({ ...d, category: e.target.value }))}
                            >
                              <option value="Payments">Payments</option>
                              <option value="Utilization">Utilization</option>
                              <option value="Monitoring">Monitoring</option>
                              <option value="Loans">Loans</option>
                              <option value="Discipline">Discipline</option>
                            </select>
                            <select
                              value={editDraft.frequency}
                              onChange={e => setEditDraft(d => ({ ...d, frequency: e.target.value }))}
                            >
                              <option value="daily">Daily</option>
                              <option value="weekly">Weekly</option>
                              <option value="monthly">Monthly</option>
                            </select>
                            <input
                              type="number"
                              min="1"
                              max="28"
                              placeholder="Day"
                              style={{ maxWidth: 80 }}
                              value={editDraft.reminderDay}
                              onChange={e => setEditDraft(d => ({ ...d, reminderDay: e.target.value }))}
                            />
                            <button className="report-primary-button" onClick={() => saveEdit(habit.id)}>
                              <Check size={14} /> Save
                            </button>
                            <button className="report-secondary-button" onClick={() => setEditingId(null)}>
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="cw-task-top">
                            <h3>{habit.title}</h3>
                            <div className="cw-task-badges">
                              <span className="cw-pill green">{habit.category}</span>
                              <span className="cw-pill neutral">{habit.frequency}</span>
                              {habit.streak > 0 && (
                                <span className="cw-pill orange">
                                  <Flame size={10} /> {habit.streak} streak
                                </span>
                              )}
                            </div>
                          </div>
                          {habit.description && <p className="cw-task-desc">{habit.description}</p>}
                          <div className="cw-task-meta">
                            <span>{habit.totalCompletions} check-in{habit.totalCompletions === 1 ? "" : "s"}</span>
                            {habit.reminderDay && <span><CalendarDays size={11} style={{ verticalAlign: "middle" }} /> Day {habit.reminderDay} of month</span>}
                            {habit.reminderNote && <span>{habit.reminderNote}</span>}
                          </div>
                        </>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="cw-task-actions">
                        <button
                          className="cw-icon-action"
                          onClick={() => startEdit(habit)}
                          disabled={!backendConnected}
                          title="Edit habit"
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          className="cw-icon-action danger"
                          onClick={() => handleDelete(habit.id)}
                          disabled={busyId === habit.id || !backendConnected}
                          title="Delete habit"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>

        <div className="cw-habits-side">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">EMI TRACKING</span>
                <h2>Upcoming loan EMIs</h2>
              </div>
              <CalendarDays size={20} color="#16865f" />
            </div>
            {loans.length === 0 ? (
              <p className="cw-muted-small" style={{ marginTop: 14 }}>
                No active loans recorded. Add loans in Credit Health to monitor EMI schedules.
              </p>
            ) : (
              <>
                <div className="cw-emi-list">
                  {loans.map((loan, i) => (
                    <div className="cw-emi-row" key={loan.id || `${loan.name}-${i}`}>
                      <div>
                        <strong>{loan.name}</strong>
                        <span>Due day: {loan.dueDay || 5}th · Balance ₹{Number(loan.balance || 0).toLocaleString("en-IN")}</span>
                      </div>
                      <strong className="cw-emi-amt">
                        {loan.emi ? `₹${Number(loan.emi).toLocaleString("en-IN")}/mo` : "Not set"}
                      </strong>
                    </div>
                  ))}
                </div>
                <div className="cw-emi-total">
                  <span>Estimated monthly EMI commitment</span>
                  <strong>₹{totalEmi.toLocaleString("en-IN")}</strong>
                </div>
              </>
            )}
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">ACHIEVEMENTS</span>
                <h2>Your milestones</h2>
              </div>
              <Award size={20} color="#16865f" />
            </div>
            <div className="cw-achievements-list">
              {achievements.map(ach => (
                <div className={`cw-achievement-card ${ach.unlocked ? "unlocked" : ""}`} key={ach.id}>
                  <div className="cw-ach-top">
                    <strong>{ach.title}</strong>
                    <span className={`cw-pill ${ach.unlocked ? "green" : "neutral"}`}>
                      {ach.unlocked ? "Unlocked" : `${ach.progress}%`}
                    </span>
                  </div>
                  <p>{ach.description}</p>
                  <div className="mini-progress">
                    <div className="green" style={{ width: `${ach.progress}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <div className="report-disclaimer">
        <ShieldCheck size={15} />
        Habit tracking is stored in your local workspace when persistence is enabled in Settings. Reminders are checklist prompts inside CreditWise, not external alerts.
      </div>
    </div>
  );
}
