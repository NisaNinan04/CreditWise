import { useMemo, useState } from "react";
import {
  Target, RefreshCw, Plus, CheckCircle2, Circle, Trash2, Edit3,
  Info, ShieldCheck, Calendar, Flag, Sparkles, X, Check, AlertCircle
} from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";

const EMPTY_TASK = {
  title: "",
  description: "",
  why: "",
  priority: "Medium",
  timeframe: "This Week",
  category: "Custom",
  targetDate: ""
};

export default function ImprovementPlan() {
  const {
    profile,
    plan,
    backendConnected,
    generatePlan,
    addPlanTask,
    updatePlanTask,
    deletePlanTask,
    showToast,
    navigate
  } = useWorkspace();

  const [filter, setFilter] = useState("All");
  const [refreshing, setRefreshing] = useState(false);
  const [preserveCustom, setPreserveCustom] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTask, setNewTask] = useState(EMPTY_TASK);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const tasks = useMemo(() => Array.isArray(plan?.tasks) ? plan.tasks : [], [plan]);
  const milestones = useMemo(() => Array.isArray(plan?.milestones) ? plan.milestones : [], [plan]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const highOpen = tasks.filter(t => !t.completed && t.priority === "High").length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, highOpen, percent };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    if (filter === "All") return tasks;
    if (filter === "Completed") return tasks.filter(t => t.completed);
    if (filter === "Active") return tasks.filter(t => !t.completed);
    return tasks.filter(t => t.priority === filter);
  }, [tasks, filter]);

  async function handleRefreshPlan() {
    setError("");
    setRefreshing(true);
    try {
      await generatePlan({ preserveCustom });
      showToast("Improvement plan updated from your latest profile.");
    } catch (err) {
      setError(err.message || "Could not refresh improvement plan.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleAddTask(e) {
    e.preventDefault();
    setError("");
    if (newTask.title.trim().length < 3) {
      setError("Please enter a task title of at least 3 characters.");
      return;
    }
    try {
      await addPlanTask(newTask);
      setNewTask(EMPTY_TASK);
      setShowAddForm(false);
      showToast("Task added to your plan.");
    } catch (err) {
      setError(err.message || "Could not add task.");
    }
  }

  async function handleToggle(task) {
    setError("");
    setBusyId(task.id);
    try {
      await updatePlanTask(task.id, { completed: !task.completed });
    } catch (err) {
      setError(err.message || "Could not update task status.");
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(task) {
    setEditingId(task.id);
    setEditDraft({
      title: task.title,
      description: task.description || "",
      priority: task.priority,
      timeframe: task.timeframe
    });
  }

  async function saveEdit(taskId) {
    setError("");
    if (!editDraft.title || editDraft.title.trim().length < 3) {
      setError("Task title must be at least 3 characters.");
      return;
    }
    setBusyId(taskId);
    try {
      await updatePlanTask(taskId, editDraft);
      setEditingId(null);
      showToast("Task updated.");
    } catch (err) {
      setError(err.message || "Could not save task changes.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(taskId) {
    setError("");
    setBusyId(taskId);
    try {
      await deletePlanTask(taskId);
      showToast("Task removed.");
    } catch (err) {
      setError(err.message || "Could not delete task.");
    } finally {
      setBusyId(null);
    }
  }

  const utilNow = profile.creditLimit > 0
    ? Math.round((profile.cardBalance / profile.creditLimit) * 100)
    : 0;

  return (
    <div className="cw-module-page">
      <div className="cw-page-header">
        <div>
          <span className="eyebrow">PERSONALIZED ROADMAP</span>
          <h1>Improvement Plan</h1>
          <p>
            Actionable steps tailored to your current credit profile, prioritized by impact and timeframe.
          </p>
        </div>
        <div className="cw-header-actions">
          <button
            className="report-secondary-button"
            onClick={() => setShowAddForm(v => !v)}
            disabled={!backendConnected}
          >
            <Plus size={15} /> Add custom task
          </button>
          <button
            className="report-primary-button"
            onClick={handleRefreshPlan}
            disabled={refreshing || !backendConnected}
          >
            <RefreshCw size={15} className={refreshing ? "report-spin" : ""} />
            {refreshing ? "Refreshing…" : "Refresh from profile"}
          </button>
        </div>
      </div>

      <div className="analyzer-notice">
        <Info size={18} />
        <span>
          Plan generated from your current entered metrics ({utilNow}% utilization,{" "}
          {profile.totalPayments > 0 ? `${Math.round((profile.onTimePayments / profile.totalPayments) * 100)}%` : "0%"} on-time rate,{" "}
          {profile.loans?.length || 0} active loan{profile.loans?.length === 1 ? "" : "s"}).{" "}
          {profile.isDemoData ? "Currently using demo profile data — update your real numbers in Credit Health." : "Synced with your profile."}
        </span>
      </div>

      {error && (
        <div className="report-error"><AlertCircle size={16} /> {error}</div>
      )}

      <div className="cw-metrics-row">
        <div className="panel cw-stat-card">
          <span>Completion progress</span>
          <strong>{stats.percent}%</strong>
          <div className="mini-progress"><div className="green" style={{ width: `${stats.percent}%` }} /></div>
          <small>{stats.completed} of {stats.total} tasks completed</small>
        </div>
        <div className="panel cw-stat-card">
          <span>High priority remaining</span>
          <strong>{stats.highOpen}</strong>
          <small>Focus on these items first</small>
        </div>
        <div className="panel cw-stat-card">
          <span>Milestones tracked</span>
          <strong>{milestones.length}</strong>
          <small>Weekly &amp; monthly checkpoints</small>
        </div>
        <div className="panel cw-stat-card">
          <span>Utilization snapshot</span>
          <strong>{plan?.basedOn?.utilization ?? utilNow}%</strong>
          <small>Target goal: {plan?.basedOn?.targetUtilization ?? 30}%</small>
        </div>
      </div>

      {showAddForm && (
        <form className="panel cw-inline-form" onSubmit={handleAddTask}>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">CUSTOM ACTION</span>
              <h2>Add your own improvement task</h2>
            </div>
            <button type="button" className="report-secondary-button" onClick={() => setShowAddForm(false)}>
              <X size={15} /> Close
            </button>
          </div>

          <div className="cw-form-grid">
            <div className="analyzer-input-group cw-col-span-2">
              <label htmlFor="task-title">Task title *</label>
              <input
                id="task-title"
                type="text"
                value={newTask.title}
                onChange={e => setNewTask(p => ({ ...p, title: e.target.value }))}
                placeholder="e.g., Pay down ₹15,000 on HDFC credit card before statement date"
                maxLength={120}
              />
            </div>

            <div className="analyzer-input-group">
              <label htmlFor="task-priority">Priority</label>
              <select
                id="task-priority"
                value={newTask.priority}
                onChange={e => setNewTask(p => ({ ...p, priority: e.target.value }))}
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div className="analyzer-input-group">
              <label htmlFor="task-timeframe">Timeframe</label>
              <select
                id="task-timeframe"
                value={newTask.timeframe}
                onChange={e => setNewTask(p => ({ ...p, timeframe: e.target.value }))}
              >
                <option value="This Week">This Week</option>
                <option value="Month 1">Month 1</option>
                <option value="Month 2–3">Month 2–3</option>
                <option value="Ongoing">Ongoing</option>
              </select>
            </div>

            <div className="analyzer-input-group cw-col-span-2">
              <label htmlFor="task-desc">Action steps</label>
              <textarea
                id="task-desc"
                rows={2}
                value={newTask.description}
                onChange={e => setNewTask(p => ({ ...p, description: e.target.value }))}
                placeholder="Describe how you plan to complete this task..."
                maxLength={400}
              />
            </div>

            <div className="analyzer-input-group">
              <label htmlFor="task-why">Why this matters</label>
              <input
                id="task-why"
                type="text"
                value={newTask.why}
                onChange={e => setNewTask(p => ({ ...p, why: e.target.value }))}
                placeholder="e.g., Lowers utilization under 50%"
                maxLength={300}
              />
            </div>

            <div className="analyzer-input-group">
              <label htmlFor="task-date">Target date</label>
              <input
                id="task-date"
                type="date"
                value={newTask.targetDate}
                onChange={e => setNewTask(p => ({ ...p, targetDate: e.target.value }))}
              />
            </div>
          </div>

          <div className="cw-form-actions">
            <label className="cw-checkbox-inline">
              <input
                type="checkbox"
                checked={preserveCustom}
                onChange={e => setPreserveCustom(e.target.checked)}
              />
              Keep custom tasks when refreshing from profile
            </label>
            <button type="submit" className="report-primary-button">
              <Check size={15} /> Save task
            </button>
          </div>
        </form>
      )}

      {milestones.length > 0 && (
        <section className="panel cw-milestones-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">WEEKLY &amp; MONTHLY CHECKPOINTS</span>
              <h2>Your milestones</h2>
            </div>
            <Calendar size={21} color="#16865f" />
          </div>
          <div className="cw-milestone-grid">
            {milestones.map(ms => (
              <div className="cw-milestone-card" key={ms.id}>
                <div className="cw-milestone-top">
                  <span className={`cw-pill ${ms.period === "Weekly" ? "blue" : "green"}`}>{ms.period}</span>
                  <span className="cw-milestone-target">{ms.targetMetric}</span>
                </div>
                <p>{ms.label}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="panel cw-task-section">
        <div className="panel-heading cw-task-header">
          <div>
            <span className="eyebrow">ACTION CHECKLIST</span>
            <h2>Recommended tasks</h2>
          </div>
          <div className="cw-filter-row">
            {["All", "Active", "High", "Medium", "Low", "Completed"].map(tab => (
              <button
                key={tab}
                className={`cw-filter-chip ${filter === tab ? "active" : ""}`}
                onClick={() => setFilter(tab)}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="cw-task-list" data-tour-target="improvement-tasks">
          {filteredTasks.length === 0 ? (
            <div className="cw-empty-inline">
              <Target size={26} />
              <p>No tasks match the "{filter}" filter. Try adding a task or refreshing your plan from your profile.</p>
              <button className="report-secondary-button" onClick={() => navigate("Credit Health")}>
                Update Credit Health inputs
              </button>
            </div>
          ) : (
            filteredTasks.map(task => {
              const isEditing = editingId === task.id;
              return (
                <article
                  key={task.id}
                  className={`cw-task-card ${task.completed ? "completed" : ""}`}
                >
                  <button
                    className="cw-check-button"
                    onClick={() => handleToggle(task)}
                    disabled={busyId === task.id || !backendConnected}
                    aria-label={task.completed ? "Mark incomplete" : "Mark completed"}
                  >
                    {task.completed ? <CheckCircle2 size={21} color="#15966b" /> : <Circle size={21} color="#9fb0a8" />}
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
                            value={editDraft.priority}
                            onChange={e => setEditDraft(d => ({ ...d, priority: e.target.value }))}
                          >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                          </select>
                          <select
                            value={editDraft.timeframe}
                            onChange={e => setEditDraft(d => ({ ...d, timeframe: e.target.value }))}
                          >
                            <option value="This Week">This Week</option>
                            <option value="Month 1">Month 1</option>
                            <option value="Month 2–3">Month 2–3</option>
                            <option value="Ongoing">Ongoing</option>
                          </select>
                          <button className="report-primary-button" onClick={() => saveEdit(task.id)}>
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
                          <h3>{task.title}</h3>
                          <div className="cw-task-badges">
                            <span className={`cw-pill ${task.priority === "High" ? "red" : task.priority === "Medium" ? "orange" : "green"}`}>
                              <Flag size={10} /> {task.priority}
                            </span>
                            <span className="cw-pill neutral">{task.timeframe}</span>
                            {task.source === "custom" && <span className="cw-pill blue">Custom</span>}
                          </div>
                        </div>
                        {task.description && <p className="cw-task-desc">{task.description}</p>}
                        {task.why && (
                          <div className="cw-task-why">
                            <Sparkles size={13} />
                            <span><strong>Why recommended:</strong> {task.why}</span>
                          </div>
                        )}
                        <div className="cw-task-meta">
                          <span>Category: {task.category}</span>
                          {task.targetDate && <span>Target: {task.targetDate}</span>}
                          {task.completedAt && <span>Completed on {task.completedAt.slice(0, 10)}</span>}
                        </div>
                      </>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="cw-task-actions">
                      <button
                        className="cw-icon-action"
                        onClick={() => startEdit(task)}
                        disabled={!backendConnected}
                        title="Edit task"
                      >
                        <Edit3 size={15} />
                      </button>
                      <button
                        className="cw-icon-action danger"
                        onClick={() => handleDelete(task.id)}
                        disabled={busyId === task.id || !backendConnected}
                        title="Delete task"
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

      <div className="report-disclaimer">
        <ShieldCheck size={15} />
        {plan?.disclaimer || "Educational improvement plan based on your entered profile. Credit score changes depend on lender reporting and bureau models, and cannot be guaranteed."}
      </div>
    </div>
  );
}
