const express = require("express");
const {
  DEMO_USER_ID,
  makeId,
  todayISO,
  getWorkspace,
  setWorkspace,
  buildWorkspaceSnapshot,
  decorateHabits,
  computeAchievements,
  registerUser,
  loginUser,
  logoutToken,
  resolveSessionToken,
  resetWorkspace,
  wipeWorkspaceData
} = require("../storage");
const { generateImprovementPlan } = require("../planGenerator");

const router = express.Router();

function extractBearerToken(req) {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

function resolveUser(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    req.userId = DEMO_USER_ID;
    req.authToken = null;
    return next();
  }
  const userId = resolveSessionToken(token);
  if (!userId) {
    return res.status(401).json({ error: "Your session has expired. Please sign in again." });
  }
  req.userId = userId;
  req.authToken = token;
  return next();
}

function pushActivity(ws, { title, amount = "Updated", type = "info", category = "General" }) {
  ws.activities = [
    {
      id: makeId("act"),
      title: String(title).slice(0, 120),
      date: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
      amount: String(amount).slice(0, 40),
      type: ["warning", "info", "success"].includes(type) ? type : "info",
      category: String(category).slice(0, 40),
      isDemo: false,
      read: false
    },
    ...(Array.isArray(ws.activities) ? ws.activities : [])
  ].slice(0, 40);
}

function sanitizeNumber(value, { min = 0, max = 1e10, fallback = 0 } = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidISODate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

// --- OPTIONAL LOCAL AUTH ROUTES ---
router.get("/auth/me", resolveUser, (req, res) => {
  const snap = buildWorkspaceSnapshot(req.userId);
  res.json({ user: snap.user });
});

router.post("/auth/register", (req, res) => {
  const { fullName, email, password } = req.body || {};
  if (!fullName || typeof fullName !== "string" || fullName.trim().length < 2) {
    return res.status(400).json({ error: "Please enter a valid full name (at least 2 characters)." });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }
  if (!password || typeof password !== "string" || password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters long." });
  }
  try {
    const result = registerUser({ fullName, email, password });
    res.status(201).json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || "Could not create account." });
  }
});

router.post("/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  if (!isValidEmail(email) || typeof password !== "string" || password.length === 0) {
    return res.status(400).json({ error: "Please enter your email and password." });
  }
  try {
    const result = loginUser({ email, password });
    res.json(result);
  } catch (err) {
    res.status(err.status || 401).json({ error: err.message || "Sign-in failed." });
  }
});

router.post("/auth/logout", (req, res) => {
  const token = extractBearerToken(req);
  logoutToken(token);
  res.json({ ok: true });
});

// --- WORKSPACE BOOTSTRAP ---
router.get("/workspace", resolveUser, (req, res) => {
  res.json(buildWorkspaceSnapshot(req.userId));
});

router.patch("/workspace/onboarding", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  ws.onboardingCompleted = req.body?.completed === true;
  setWorkspace(req.userId, ws);
  res.json({ onboardingCompleted: ws.onboardingCompleted });
});

// --- PROFILE & CREDIT METRICS ---
router.get("/profile", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  res.json({ profile: ws.profile });
});

router.put("/profile", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const body = req.body || {};

  const totalPayments = body.totalPayments !== undefined
    ? Math.round(sanitizeNumber(body.totalPayments, { min: 0, max: 1000, fallback: ws.profile.totalPayments }))
    : ws.profile.totalPayments;

  const onTimePayments = body.onTimePayments !== undefined
    ? Math.min(totalPayments, Math.round(sanitizeNumber(body.onTimePayments, { min: 0, max: 1000, fallback: ws.profile.onTimePayments })))
    : Math.min(totalPayments, ws.profile.onTimePayments);

  const loans = Array.isArray(body.loans)
    ? body.loans.slice(0, 20).map(loan => ({
        id: typeof loan.id === "string" && loan.id.trim() ? loan.id.trim().slice(0, 40) : makeId("loan"),
        name: String(loan.name || "Loan").trim().slice(0, 60) || "Loan",
        balance: sanitizeNumber(loan.balance, { min: 0, max: 1e9, fallback: 0 }),
        emi: sanitizeNumber(loan.emi, { min: 0, max: 1e8, fallback: 0 }),
        dueDay: Math.round(sanitizeNumber(loan.dueDay, { min: 1, max: 28, fallback: 5 }))
      }))
    : ws.profile.loans;

  const scoreHistory = Array.isArray(body.scoreHistory)
    ? body.scoreHistory.slice(0, 12).map(pt => ({
        month: String(pt.month || "").trim().slice(0, 10),
        score: Math.round(sanitizeNumber(pt.score, { min: 0, max: 900, fallback: 0 }))
      })).filter(pt => pt.month)
    : ws.profile.scoreHistory;

  const newScore = body.score !== undefined
    ? (Number(body.score) === 0 ? 0 : Math.round(sanitizeNumber(body.score, { min: 300, max: 900, fallback: ws.profile.score })))
    : ws.profile.score;

  const updatedProfile = {
    ...ws.profile,
    fullName: typeof body.fullName === "string" && body.fullName.trim()
      ? body.fullName.trim().slice(0, 80)
      : ws.profile.fullName,
    email: typeof body.email === "string"
      ? body.email.trim().slice(0, 120)
      : ws.profile.email,
    accountLabel: typeof body.accountLabel === "string" && body.accountLabel.trim()
      ? body.accountLabel.trim().slice(0, 40)
      : ws.profile.accountLabel,
    score: newScore,
    lastUpdated: todayISO(),
    isDemoData: typeof body.isDemoData === "boolean" ? body.isDemoData : false,
    cardBalance: body.cardBalance !== undefined
      ? sanitizeNumber(body.cardBalance, { min: 0, max: 1e9, fallback: ws.profile.cardBalance })
      : ws.profile.cardBalance,
    creditLimit: body.creditLimit !== undefined
      ? sanitizeNumber(body.creditLimit, { min: 0, max: 1e9, fallback: ws.profile.creditLimit })
      : ws.profile.creditLimit,
    totalPayments,
    onTimePayments,
    creditCards: body.creditCards !== undefined
      ? Math.round(sanitizeNumber(body.creditCards, { min: 0, max: 50, fallback: ws.profile.creditCards }))
      : ws.profile.creditCards,
    creditAge: body.creditAge !== undefined
      ? Number(sanitizeNumber(body.creditAge, { min: 0, max: 80, fallback: ws.profile.creditAge }).toFixed(1))
      : ws.profile.creditAge,
    recentEnquiries: body.recentEnquiries !== undefined
      ? Math.round(sanitizeNumber(body.recentEnquiries, { min: 0, max: 50, fallback: ws.profile.recentEnquiries }))
      : ws.profile.recentEnquiries,
    loans,
    scoreHistory
  };

  ws.profile = updatedProfile;

  const util = updatedProfile.creditLimit > 0
    ? Math.round((updatedProfile.cardBalance / updatedProfile.creditLimit) * 100)
    : 0;

  pushActivity(ws, {
    title: body.activityLabel || "Credit profile updated",
    amount: updatedProfile.creditLimit > 0 ? `${util}% util` : "Saved",
    type: "info",
    category: "Profile"
  });

  setWorkspace(req.userId, ws);
  res.json({ profile: ws.profile, activities: ws.activities, achievements: computeAchievements(ws) });
});

router.post("/profile/reset-demo", resolveUser, (req, res) => {
  resetWorkspace(req.userId, { toDemo: true });
  res.json(buildWorkspaceSnapshot(req.userId));
});

// --- SETTINGS & PRIVACY ---
router.get("/settings", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  res.json({ settings: ws.settings });
});

router.put("/settings", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const body = req.body || {};

  const nextSettings = {
    notifications: {
      paymentReminders: typeof body.notifications?.paymentReminders === "boolean"
        ? body.notifications.paymentReminders
        : ws.settings.notifications.paymentReminders,
      utilizationAlerts: typeof body.notifications?.utilizationAlerts === "boolean"
        ? body.notifications.utilizationAlerts
        : ws.settings.notifications.utilizationAlerts,
      milestoneAlerts: typeof body.notifications?.milestoneAlerts === "boolean"
        ? body.notifications.milestoneAlerts
        : ws.settings.notifications.milestoneAlerts
    },
    privacy: {
      persistData: typeof body.privacy?.persistData === "boolean"
        ? body.privacy.persistData
        : ws.settings.privacy.persistData,
      anonymizeExport: typeof body.privacy?.anonymizeExport === "boolean"
        ? body.privacy.anonymizeExport
        : ws.settings.privacy.anonymizeExport,
      showDemoBadge: typeof body.privacy?.showDemoBadge === "boolean"
        ? body.privacy.showDemoBadge
        : ws.settings.privacy.showDemoBadge
    },
    account: {
      currency: "INR",
      targetScore: Math.round(sanitizeNumber(body.account?.targetScore, { min: 300, max: 900, fallback: ws.settings.account.targetScore })),
      utilizationGoal: Math.round(sanitizeNumber(body.account?.utilizationGoal, { min: 5, max: 50, fallback: ws.settings.account.utilizationGoal }))
    }
  };

  ws.settings = nextSettings;
  pushActivity(ws, {
    title: "Preferences & privacy updated",
    amount: "Saved",
    type: "success",
    category: "Settings"
  });
  setWorkspace(req.userId, ws, { forcePersist: nextSettings.privacy.persistData === false });
  res.json({ settings: ws.settings, activities: ws.activities });
});

router.get("/export", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const anonymize = ws.settings?.privacy?.anonymizeExport !== false;
  const exportPayload = {
    exportedAt: new Date().toISOString(),
    app: "CreditWise",
    note: "Educational credit health export. AI Coach chat history is not stored.",
    profile: anonymize
      ? { ...ws.profile, fullName: "[REDACTED]", email: "[REDACTED]" }
      : ws.profile,
    settings: ws.settings,
    plan: ws.plan,
    habits: decorateHabits(ws.habits),
    achievements: computeAchievements(ws),
    activities: ws.activities
  };
  res.json(exportPayload);
});

router.delete("/workspace/data", resolveUser, (req, res) => {
  wipeWorkspaceData(req.userId);
  res.json(buildWorkspaceSnapshot(req.userId));
});

// --- ACTIVITIES & NOTIFICATIONS ---
router.get("/activities", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  res.json({ activities: ws.activities });
});

router.post("/activities", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const { title, amount, type, category } = req.body || {};
  if (!title || typeof title !== "string" || title.trim().length < 2) {
    return res.status(400).json({ error: "Please provide an activity title." });
  }
  pushActivity(ws, {
    title: title.trim(),
    amount: amount || "Logged",
    type: type || "info",
    category: category || "Manual"
  });
  setWorkspace(req.userId, ws);
  res.status(201).json({ activities: ws.activities });
});

router.delete("/activities/:id", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const before = ws.activities.length;
  ws.activities = ws.activities.filter(a => a.id !== req.params.id);
  if (ws.activities.length === before) {
    return res.status(404).json({ error: "Activity not found." });
  }
  setWorkspace(req.userId, ws);
  res.json({ activities: ws.activities });
});

router.post("/notifications/read-all", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  ws.activities = ws.activities.map(a => ({ ...a, read: true }));
  setWorkspace(req.userId, ws);
  res.json({ activities: ws.activities });
});

// --- IMPROVEMENT PLAN ---
router.get("/plan", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  res.json({ plan: ws.plan });
});

router.post("/plan/generate", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const preserveCustom = Boolean(req.body?.preserveCustom);
  const customTasks = preserveCustom
    ? (ws.plan?.tasks || []).filter(t => t.source === "custom")
    : [];

  const generated = generateImprovementPlan(ws.profile, ws.settings);
  generated.tasks = [...generated.tasks, ...customTasks];
  ws.plan = generated;

  pushActivity(ws, {
    title: "Improvement plan refreshed",
    amount: `${generated.tasks.length} tasks`,
    type: "success",
    category: "Plan"
  });
  setWorkspace(req.userId, ws);
  res.json({ plan: ws.plan, activities: ws.activities, achievements: computeAchievements(ws) });
});

router.post("/plan/tasks", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const { title, description, why, priority, timeframe, category, targetDate } = req.body || {};
  if (!title || typeof title !== "string" || title.trim().length < 3) {
    return res.status(400).json({ error: "Please enter a task title (at least 3 characters)." });
  }

  const task = {
    id: makeId("task"),
    title: title.trim().slice(0, 120),
    description: typeof description === "string" ? description.trim().slice(0, 400) : "",
    why: typeof why === "string" && why.trim()
      ? why.trim().slice(0, 300)
      : "Added manually to support your personal credit goals.",
    priority: ["High", "Medium", "Low"].includes(priority) ? priority : "Medium",
    timeframe: ["This Week", "Month 1", "Month 2–3", "Ongoing"].includes(timeframe) ? timeframe : "This Week",
    category: typeof category === "string" && category.trim() ? category.trim().slice(0, 30) : "Custom",
    impact: "Personal goal",
    completed: false,
    completedAt: null,
    source: "custom",
    targetDate: typeof targetDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(targetDate) ? targetDate : todayISO()
  };

  ws.plan = ws.plan || { generatedAt: new Date().toISOString(), basedOn: {}, milestones: [], tasks: [] };
  ws.plan.tasks = [task, ...(ws.plan.tasks || [])];

  pushActivity(ws, {
    title: `Added plan task: ${task.title}`,
    amount: task.priority,
    type: "info",
    category: "Plan"
  });
  setWorkspace(req.userId, ws);
  res.status(201).json({ task, plan: ws.plan, activities: ws.activities });
});

router.patch("/plan/tasks/:taskId", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const tasks = ws.plan?.tasks || [];
  const idx = tasks.findIndex(t => t.id === req.params.taskId);
  if (idx === -1) {
    return res.status(404).json({ error: "Task not found." });
  }

  const current = tasks[idx];
  const body = req.body || {};
  const nextCompleted = typeof body.completed === "boolean" ? body.completed : current.completed;

  tasks[idx] = {
    ...current,
    title: typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 120) : current.title,
    description: typeof body.description === "string" ? body.description.trim().slice(0, 400) : current.description,
    why: typeof body.why === "string" ? body.why.trim().slice(0, 300) : current.why,
    priority: ["High", "Medium", "Low"].includes(body.priority) ? body.priority : current.priority,
    timeframe: ["This Week", "Month 1", "Month 2–3", "Ongoing"].includes(body.timeframe) ? body.timeframe : current.timeframe,
    completed: nextCompleted,
    completedAt: nextCompleted && !current.completed ? new Date().toISOString() : (nextCompleted ? current.completedAt : null)
  };

  if (nextCompleted && !current.completed) {
    pushActivity(ws, {
      title: `Completed: ${tasks[idx].title}`,
      amount: "Done",
      type: "success",
      category: "Plan"
    });
  }

  setWorkspace(req.userId, ws);
  res.json({
    task: tasks[idx],
    plan: ws.plan,
    activities: ws.activities,
    achievements: computeAchievements(ws)
  });
});

router.delete("/plan/tasks/:taskId", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const before = (ws.plan?.tasks || []).length;
  ws.plan.tasks = (ws.plan?.tasks || []).filter(t => t.id !== req.params.taskId);
  if (ws.plan.tasks.length === before) {
    return res.status(404).json({ error: "Task not found." });
  }
  setWorkspace(req.userId, ws);
  res.json({ plan: ws.plan, achievements: computeAchievements(ws) });
});

// --- CREDIT HABITS ---
router.get("/habits", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  res.json({
    habits: decorateHabits(ws.habits),
    achievements: computeAchievements(ws)
  });
});

router.post("/habits", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const { title, description, category, frequency, reminderDay, reminderNote } = req.body || {};
  if (!title || typeof title !== "string" || title.trim().length < 2) {
    return res.status(400).json({ error: "Please enter a habit title." });
  }

  const habit = {
    id: makeId("habit"),
    title: title.trim().slice(0, 100),
    description: typeof description === "string" ? description.trim().slice(0, 300) : "",
    category: typeof category === "string" && category.trim() ? category.trim().slice(0, 30) : "General",
    frequency: ["daily", "weekly", "monthly"].includes(frequency) ? frequency : "weekly",
    reminderDay: reminderDay !== null && reminderDay !== undefined && reminderDay !== ""
      ? Math.round(sanitizeNumber(reminderDay, { min: 1, max: 28, fallback: 1 }))
      : null,
    reminderNote: typeof reminderNote === "string" ? reminderNote.trim().slice(0, 120) : "In-app checklist reminder only",
    completedDates: [],
    createdAt: todayISO()
  };

  ws.habits = [habit, ...(ws.habits || [])];
  pushActivity(ws, {
    title: `New habit added: ${habit.title}`,
    amount: habit.frequency,
    type: "info",
    category: "Habits"
  });
  setWorkspace(req.userId, ws);
  res.status(201).json({
    habit: decorateHabits([habit])[0],
    habits: decorateHabits(ws.habits),
    achievements: computeAchievements(ws),
    activities: ws.activities
  });
});

router.patch("/habits/:habitId", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const idx = (ws.habits || []).findIndex(h => h.id === req.params.habitId);
  if (idx === -1) {
    return res.status(404).json({ error: "Habit not found." });
  }
  const current = ws.habits[idx];
  const body = req.body || {};

  ws.habits[idx] = {
    ...current,
    title: typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 100) : current.title,
    description: typeof body.description === "string" ? body.description.trim().slice(0, 300) : current.description,
    category: typeof body.category === "string" && body.category.trim() ? body.category.trim().slice(0, 30) : current.category,
    frequency: ["daily", "weekly", "monthly"].includes(body.frequency) ? body.frequency : current.frequency,
    reminderDay: body.reminderDay === null || body.reminderDay === ""
      ? null
      : (body.reminderDay !== undefined
          ? Math.round(sanitizeNumber(body.reminderDay, { min: 1, max: 28, fallback: 1 }))
          : current.reminderDay),
    reminderNote: typeof body.reminderNote === "string" ? body.reminderNote.trim().slice(0, 120) : current.reminderNote
  };

  setWorkspace(req.userId, ws);
  res.json({
    habit: decorateHabits([ws.habits[idx]])[0],
    habits: decorateHabits(ws.habits),
    achievements: computeAchievements(ws)
  });
});

router.post("/habits/:habitId/toggle", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const idx = (ws.habits || []).findIndex(h => h.id === req.params.habitId);
  if (idx === -1) {
    return res.status(404).json({ error: "Habit not found." });
  }
  const targetDate = typeof req.body?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.body.date)
    ? req.body.date
    : todayISO();

  const beforeAch = computeAchievements(ws).filter(a => a.unlocked).map(a => a.id);
  const dates = Array.isArray(ws.habits[idx].completedDates) ? [...ws.habits[idx].completedDates] : [];
  const existingIdx = dates.indexOf(targetDate);
  let completed = false;
  if (existingIdx >= 0) {
    dates.splice(existingIdx, 1);
  } else {
    dates.push(targetDate);
    completed = true;
    pushActivity(ws, {
      title: `Habit checked: ${ws.habits[idx].title}`,
      amount: "Completed",
      type: "success",
      category: "Habits"
    });
  }
  ws.habits[idx].completedDates = dates;
  const afterAchievements = computeAchievements(ws);
  const newlyUnlocked = afterAchievements.filter(a => a.unlocked && !beforeAch.includes(a.id));

  setWorkspace(req.userId, ws);
  res.json({
    completed,
    habits: decorateHabits(ws.habits),
    achievements: afterAchievements,
    newlyUnlocked,
    activities: ws.activities
  });
});

router.delete("/habits/:habitId", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const before = (ws.habits || []).length;
  ws.habits = (ws.habits || []).filter(h => h.id !== req.params.habitId);
  if (ws.habits.length === before) {
    return res.status(404).json({ error: "Habit not found." });
  }
  setWorkspace(req.userId, ws);
  res.json({
    habits: decorateHabits(ws.habits),
    achievements: computeAchievements(ws)
  });
});

// --- PAYMENT TRACKER ---
router.get("/payments", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  res.json({ payments: ws.payments || [] });
});

router.post("/payments", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const body = req.body || {};
  if (!String(body.name || "").trim()) return res.status(400).json({ error: "Enter a payment name." });
  if (!isValidISODate(body.dueDate)) {
    return res.status(400).json({ error: "Enter a valid due date." });
  }
  const payment = {
    id: makeId("pay"),
    name: String(body.name).trim().slice(0, 80),
    type: ["Credit Card", "Personal Loan", "Education Loan", "Other"].includes(body.type) ? body.type : "Other",
    amount: sanitizeNumber(body.amount, { min: 0, max: 1e9, fallback: 0 }),
    dueDate: body.dueDate,
    status: ["Upcoming", "Paid", "Overdue"].includes(body.status) ? body.status : "Upcoming",
    history: []
  };
  ws.payments = [...(ws.payments || []), payment];
  pushActivity(ws, { title: "Payment added", amount: `₹${payment.amount.toLocaleString("en-IN")}`, type: "info", category: "Payment" });
  setWorkspace(req.userId, ws);
  res.status(201).json({ payment, payments: ws.payments, activities: ws.activities });
});

router.patch("/payments/:paymentId", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const index = (ws.payments || []).findIndex(p => p.id === req.params.paymentId);
  if (index === -1) return res.status(404).json({ error: "Payment not found." });
  const current = ws.payments[index];
  const body = req.body || {};
  if (body.name !== undefined && !String(body.name).trim()) {
    return res.status(400).json({ error: "Enter a payment name." });
  }
  if (body.dueDate !== undefined && !isValidISODate(body.dueDate)) {
    return res.status(400).json({ error: "Enter a valid due date." });
  }
  if (body.status !== undefined && !["Upcoming", "Paid", "Overdue"].includes(body.status)) {
    return res.status(400).json({ error: "Choose a valid payment status." });
  }
  if (body.type !== undefined && !["Credit Card", "Personal Loan", "Education Loan", "Other"].includes(body.type)) {
    return res.status(400).json({ error: "Choose a valid payment type." });
  }
  const updated = {
    ...current,
    name: body.name !== undefined ? String(body.name).trim().slice(0, 80) : current.name,
    type: body.type !== undefined ? (["Credit Card", "Personal Loan", "Education Loan", "Other"].includes(body.type) ? body.type : "Other") : current.type,
    amount: body.amount !== undefined ? sanitizeNumber(body.amount, { min: 0, max: 1e9, fallback: current.amount }) : current.amount,
    dueDate: body.dueDate !== undefined ? body.dueDate : current.dueDate,
    status: body.status !== undefined ? body.status : current.status,
    history: Array.isArray(current.history) ? current.history : []
  };
  if (body.status === "Paid" && current.status !== "Paid") {
    updated.history = [...updated.history, { date: todayISO(), amount: updated.amount }].slice(-24);
  }
  ws.payments[index] = updated;
  setWorkspace(req.userId, ws);
  res.json({ payment: updated, payments: ws.payments });
});

router.delete("/payments/:paymentId", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const before = (ws.payments || []).length;
  ws.payments = (ws.payments || []).filter(p => p.id !== req.params.paymentId);
  if (ws.payments.length === before) return res.status(404).json({ error: "Payment not found." });
  setWorkspace(req.userId, ws);
  res.json({ payments: ws.payments });
});

// --- LEARNING PROGRESS ---
router.get("/learning-progress", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  res.json({ learningProgress: ws.learningProgress || [] });
});

router.put("/learning-progress/:lessonId", resolveUser, (req, res) => {
  const ws = getWorkspace(req.userId);
  const lessonId = req.params.lessonId;
  const body = req.body || {};
  const existing = (ws.learningProgress || []).find(item => item.lessonId === lessonId);
  const progress = {
    lessonId,
    completed: body.completed === true,
    quizPassed: body.quizPassed === true,
    quizAnswer: body.quizAnswer !== undefined ? String(body.quizAnswer).slice(0, 20) : (existing?.quizAnswer || ""),
    updatedAt: new Date().toISOString()
  };
  ws.learningProgress = [
    progress,
    ...(ws.learningProgress || []).filter(item => item.lessonId !== lessonId)
  ];
  setWorkspace(req.userId, ws);
  res.json({ learningProgress: ws.learningProgress });
});

module.exports = router;
