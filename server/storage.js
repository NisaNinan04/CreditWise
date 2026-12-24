const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { generateImprovementPlan } = require("./planGenerator");

const DEFAULT_DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = process.env.DATA_FILE
  ? path.resolve(process.env.DATA_FILE)
  : path.join(DEFAULT_DATA_DIR, "creditwise-store.json");

const DEMO_USER_ID = "demo-user";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function makeId(prefix) {
  return `${prefix}_${crypto.randomBytes(4).toString("hex")}`;
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  const keyBuffer = Buffer.from(keyHex, "hex");
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derived);
}

function formatRelativeDate(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function buildDemoScoreHistory() {
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const scores = [574, 582, 578, 596, 605, 620];
  const now = new Date();
  return scores.map((score, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (scores.length - 1 - i), 1);
    return { month: monthNames[d.getMonth()], score };
  });
}

function createDemoProfile() {
  return {
    fullName: "Rahul Sharma",
    email: "rahul.demo@creditwise.local",
    accountLabel: "Demo workspace",
    score: 620,
    lastUpdated: todayISO(),
    isDemoData: true,
    cardBalance: 80000,
    creditLimit: 100000,
    totalPayments: 25,
    onTimePayments: 23,
    creditCards: 2,
    creditAge: 3.2,
    recentEnquiries: 1,
    loans: [
      { id: "loan_personal", name: "Personal Loan", balance: 45000, emi: 4200, dueDay: 5 },
      { id: "loan_education", name: "Education Loan", balance: 120000, emi: 6500, dueDay: 12 }
    ],
    scoreHistory: buildDemoScoreHistory()
  };
}

function createStarterProfile(fullName, email) {
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const now = new Date();
  const currentMonth = monthNames[now.getMonth()];
  return {
    fullName: fullName || "CreditWise Member",
    email: email || "",
    accountLabel: "Local account",
    score: 0,
    lastUpdated: todayISO(),
    isDemoData: false,
    cardBalance: 0,
    creditLimit: 0,
    totalPayments: 0,
    onTimePayments: 0,
    creditCards: 0,
    creditAge: 0,
    recentEnquiries: 0,
    loans: [],
    scoreHistory: [{ month: currentMonth, score: 0 }]
  };
}

function createDefaultSettings() {
  return {
    notifications: {
      paymentReminders: true,
      utilizationAlerts: true,
      milestoneAlerts: true
    },
    privacy: {
      persistData: true,
      anonymizeExport: true,
      showDemoBadge: true
    },
    account: {
      currency: "INR",
      targetScore: 750,
      utilizationGoal: 30
    }
  };
}

function createDefaultHabits(isDemo = true) {
  const today = new Date();
  const daysAgo = (n) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  };

  return [
    {
      id: "habit_ontime",
      title: "Pay credit card bills & EMIs on time",
      description: "Pay at least the minimum due on time — and full statement balance whenever possible.",
      category: "Payments",
      frequency: "monthly",
      reminderDay: 24,
      reminderNote: "In-app checklist reminder only (no SMS/email sent)",
      completedDates: isDemo ? [daysAgo(30), daysAgo(60)] : [],
      createdAt: todayISO()
    },
    {
      id: "habit_utilization",
      title: "Check credit card utilization ratio",
      description: "Review your current card balance relative to your total credit limit before the statement closes.",
      category: "Utilization",
      frequency: "weekly",
      reminderDay: null,
      reminderNote: "Target under 30% utilization",
      completedDates: isDemo ? [daysAgo(1), daysAgo(2), daysAgo(7)] : [],
      createdAt: todayISO()
    },
    {
      id: "habit_accounts",
      title: "Monthly account details check",
      description: "Review your account balances, upcoming dues and recent payment activity.",
      category: "Monitoring",
      frequency: "monthly",
      reminderDay: 1,
      reminderNote: "Check that your account details are up to date",
      completedDates: isDemo ? [daysAgo(5)] : [],
      createdAt: todayISO()
    },
    {
      id: "habit_emi",
      title: "Confirm EMI bank balance buffer",
      description: "Keep enough balance in your linked account 3 days prior to loan EMI debit dates.",
      category: "Loans",
      frequency: "monthly",
      reminderDay: 2,
      reminderNote: "Avoid bounce charges and missed-payment marks",
      completedDates: isDemo ? [daysAgo(18)] : [],
      createdAt: todayISO()
    },
    {
      id: "habit_enquiries",
      title: "Pause unnecessary credit applications",
      description: "Check eligibility carefully before triggering a new hard credit enquiry.",
      category: "Discipline",
      frequency: "weekly",
      reminderDay: null,
      reminderNote: "Protect enquiry count",
      completedDates: isDemo ? [todayISO(), daysAgo(1)] : [],
      createdAt: todayISO()
    }
  ];
}

function createDemoActivities() {
  return [
    { id: "act_1", title: "Credit card payment due", date: `Tomorrow, ${formatRelativeDate(1)}`, amount: "₹4,500", type: "warning", category: "Payment", isDemo: true, read: false },
    { id: "act_2", title: "Credit utilization updated", date: formatRelativeDate(-2), amount: "80%", type: "info", category: "Utilization", isDemo: true, read: false },
    { id: "act_3", title: "Credit profile reviewed", date: formatRelativeDate(-5), amount: "Completed", type: "success", category: "Review", isDemo: true, read: true }
  ];
}

function createWorkspace({ demo = true, fullName, email } = {}) {
  const profile = demo ? createDemoProfile() : createStarterProfile(fullName, email);
  const settings = createDefaultSettings();
  const plan = generateImprovementPlan(profile, settings);
  const habits = createDefaultHabits(demo);
  const payments = demo ? [
    {
      id: "payment_card",
      name: "Credit card bill",
      type: "Credit Card",
      amount: 4500,
      dueDate: (() => {
        const due = new Date();
        due.setDate(due.getDate() + 3);
        const year = due.getFullYear();
        const month = String(due.getMonth() + 1).padStart(2, "0");
        const day = String(due.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
      })(),
      status: "Upcoming",
      history: []
    },
    {
      id: "payment_personal",
      name: "Personal loan EMI",
      type: "Personal Loan",
      amount: 4200,
      dueDate: (() => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        return `${year}-${month}-05`;
      })(),
      status: "Paid",
      history: []
    }
  ] : [];
  const learningProgress = [];
  const activities = demo
    ? createDemoActivities()
    : [
        {
          id: makeId("act"),
          title: "Local workspace created",
          date: todayISO(),
          amount: "Ready",
          type: "success",
          category: "Account",
          isDemo: false,
          read: false
        }
      ];

  return {
    profile,
    settings,
    plan,
    habits,
    payments,
    learningProgress,
    onboardingCompleted: false,
    activities,
    updatedAt: new Date().toISOString()
  };
}

function computeStreak(completedDates = [], frequency = "daily") {
  if (!Array.isArray(completedDates) || completedDates.length === 0) return 0;
  const uniqueSorted = [...new Set(completedDates)].sort().reverse();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const maxGapDays = frequency === "monthly" ? 35 : frequency === "weekly" ? 10 : 1;
  const mostRecent = new Date(uniqueSorted[0] + "T00:00:00");
  const diffFromToday = Math.round((today - mostRecent) / (24 * 60 * 60 * 1000));
  if (diffFromToday > maxGapDays) return 0;

  let streak = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    const prev = new Date(uniqueSorted[i - 1] + "T00:00:00");
    const curr = new Date(uniqueSorted[i] + "T00:00:00");
    const gap = Math.round((prev - curr) / (24 * 60 * 60 * 1000));
    if (gap <= maxGapDays && gap > 0) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

function decorateHabits(habits = []) {
  const today = todayISO();
  return habits.map(habit => {
    const completedDates = Array.isArray(habit.completedDates) ? habit.completedDates : [];
    const streak = computeStreak(completedDates, habit.frequency);
    const completedToday = completedDates.includes(today);
    return {
      ...habit,
      completedDates,
      streak,
      completedToday,
      totalCompletions: completedDates.length
    };
  });
}

function computeAchievements(workspace) {
  const decorated = decorateHabits(workspace.habits);
  const totalCheckins = decorated.reduce((s, h) => s + h.totalCompletions, 0);
  const bestStreak = decorated.reduce((m, h) => Math.max(m, h.streak), 0);
  const completedTasks = (workspace.plan?.tasks || []).filter(t => t.completed).length;
  const util = workspace.profile.creditLimit > 0
    ? (workspace.profile.cardBalance / workspace.profile.creditLimit) * 100
    : null;

  return [
    {
      id: "ach_first_habit",
      title: "First Step Taken",
      description: "Complete at least 1 credit habit check-in.",
      unlocked: totalCheckins >= 1,
      progress: Math.min(100, totalCheckins * 100)
    },
    {
      id: "ach_streak_3",
      title: "Consistency Builder",
      description: "Maintain a streak of 3+ check-ins on any habit.",
      unlocked: bestStreak >= 3,
      progress: Math.min(100, Math.round((bestStreak / 3) * 100))
    },
    {
      id: "ach_plan_mover",
      title: "Action Taker",
      description: "Complete 2 tasks in your Improvement Plan.",
      unlocked: completedTasks >= 2,
      progress: Math.min(100, Math.round((completedTasks / 2) * 100))
    },
    {
      id: "ach_util_goal",
      title: "Utilization Disciplined",
      description: `Reach ${workspace.settings?.account?.utilizationGoal || 30}% or lower utilization.`,
      unlocked: util !== null && util <= (workspace.settings?.account?.utilizationGoal || 30),
      progress: util === null ? 0 : util <= 30 ? 100 : Math.max(0, Math.round(((100 - util) / 70) * 100))
    }
  ];
}

// In-memory store synchronized atomically to disk when persistence is enabled.
let store = null;

function createInitialStore() {
  return {
    version: 1,
    users: {},
    sessions: {},
    workspaces: {
      [DEMO_USER_ID]: createWorkspace({ demo: true })
    }
  };
}

function loadStore() {
  if (store) return store;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && parsed.workspaces) {
        store = {
          version: 1,
          users: parsed.users || {},
          sessions: parsed.sessions || {},
          workspaces: parsed.workspaces || {}
        };
        if (!store.workspaces[DEMO_USER_ID]) {
          store.workspaces[DEMO_USER_ID] = createWorkspace({ demo: true });
        }
        return store;
      }
    }
  } catch (err) {
    console.error("Failed to read store file; starting with fresh in-memory state:", err.code || err.name);
  }
  store = createInitialStore();
  return store;
}

function saveStore({ force = false } = {}) {
  const s = loadStore();
  const dir = path.dirname(DATA_FILE);
  try {
    fs.mkdirSync(dir, { recursive: true });
    // Prune expired sessions before writing
    const now = Date.now();
    for (const [hash, sess] of Object.entries(s.sessions)) {
      if (!sess || sess.expiresAt < now) delete s.sessions[hash];
    }

    // Respect per-workspace privacy.persistData flag (unless force wiping)
    const diskPayload = {
      version: s.version,
      users: s.users,
      sessions: s.sessions,
      workspaces: {}
    };

    for (const [uid, ws] of Object.entries(s.workspaces)) {
      const shouldPersist = force || ws?.settings?.privacy?.persistData !== false;
      if (shouldPersist) {
        diskPayload.workspaces[uid] = ws;
      }
    }

    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(diskPayload, null, 2), "utf8");
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (err) {
    console.error("Could not persist workspace data:", err.code || err.name);
  }
}

function getWorkspace(userId = DEMO_USER_ID) {
  const s = loadStore();
  if (!s.workspaces[userId]) {
    const isDemo = userId === DEMO_USER_ID;
    const user = s.users[userId];
    s.workspaces[userId] = createWorkspace({
      demo: isDemo,
      fullName: user?.fullName,
      email: user?.email
    });
  }
  const workspace = s.workspaces[userId];
  if (workspace.settings?.notifications) {
    delete workspace.settings.notifications.reportReviewReminders;
  }
  if (Array.isArray(workspace.habits)) {
    const retiredReportHabit = workspace.habits.find(habit => habit.id === "habit_report");
    if (retiredReportHabit) {
      retiredReportHabit.title = "Monthly account details check";
      retiredReportHabit.description = "Review your account balances, upcoming dues and recent payment activity.";
      retiredReportHabit.category = "Monitoring";
      retiredReportHabit.reminderNote = "Check that your account details are up to date";
    }
  }
  if (Array.isArray(workspace.plan?.tasks)) {
    for (const task of workspace.plan.tasks) {
      if (task && task.source === "generated" && task.category === "Report") {
        task.title = "Review your credit account details";
        task.description = "Check your listed account balances, repayment details and recent payment activity.";
        task.why = "Keeping account details current helps you plan repayments and notice discrepancies.";
        task.category = "Review";
        task.impact = "Account awareness";
      }
    }
  }
  if (Array.isArray(workspace.plan?.milestones)) {
    for (const milestone of workspace.plan.milestones) {
      if (milestone && milestone.category === "Report") {
        milestone.label = "Week 1: Review account details and confirm listed balances";
        milestone.targetMetric = "Account details checked";
        milestone.category = "Review";
      }
    }
  }
  return workspace;
}

function setWorkspace(userId, workspace, { forcePersist = false } = {}) {
  const s = loadStore();
  workspace.updatedAt = new Date().toISOString();
  s.workspaces[userId] = workspace;
  if (forcePersist || workspace?.settings?.privacy?.persistData !== false) {
    saveStore({ force: forcePersist });
  }
}

function buildWorkspaceSnapshot(userId) {
  const s = loadStore();
  const ws = getWorkspace(userId);
  const userRecord = s.users[userId];
  return {
    user: userId === DEMO_USER_ID
      ? { id: DEMO_USER_ID, isDemo: true, fullName: ws.profile.fullName, email: ws.profile.email }
      : { id: userId, isDemo: false, fullName: userRecord?.fullName || ws.profile.fullName, email: userRecord?.email || ws.profile.email },
    profile: ws.profile,
    settings: ws.settings,
    plan: ws.plan,
    habits: decorateHabits(ws.habits),
    payments: Array.isArray(ws.payments) ? ws.payments : [],
    learningProgress: Array.isArray(ws.learningProgress) ? ws.learningProgress : [],
    onboardingCompleted: ws.onboardingCompleted === true,
    achievements: computeAchievements(ws),
    activities: ws.activities,
    updatedAt: ws.updatedAt
  };
}

function registerUser({ fullName, email, password }) {
  const s = loadStore();
  const normalizedEmail = email.trim().toLowerCase();
  const existing = Object.values(s.users).find(u => u.email === normalizedEmail);
  if (existing) {
    const err = new Error("An account with this email already exists.");
    err.status = 409;
    throw err;
  }

  const id = makeId("usr");
  s.users[id] = {
    id,
    fullName: fullName.trim(),
    email: normalizedEmail,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString()
  };
  s.workspaces[id] = createWorkspace({
    demo: false,
    fullName: fullName.trim(),
    email: normalizedEmail
  });

  const token = crypto.randomBytes(32).toString("hex");
  s.sessions[hashToken(token)] = {
    userId: id,
    expiresAt: Date.now() + SESSION_TTL_MS
  };
  saveStore({ force: true });

  return {
    token,
    user: { id, isDemo: false, fullName: s.users[id].fullName, email: normalizedEmail }
  };
}

function loginUser({ email, password }) {
  const s = loadStore();
  const normalizedEmail = email.trim().toLowerCase();
  const user = Object.values(s.users).find(u => u.email === normalizedEmail);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    const err = new Error("Invalid email or password.");
    err.status = 401;
    throw err;
  }

  const token = crypto.randomBytes(32).toString("hex");
  s.sessions[hashToken(token)] = {
    userId: user.id,
    expiresAt: Date.now() + SESSION_TTL_MS
  };
  saveStore();

  return {
    token,
    user: { id: user.id, isDemo: false, fullName: user.fullName, email: user.email }
  };
}

function logoutToken(token) {
  if (!token) return;
  const s = loadStore();
  const hash = hashToken(token);
  if (s.sessions[hash]) {
    delete s.sessions[hash];
    saveStore();
  }
}

function resolveSessionToken(token) {
  if (!token) return null;
  const s = loadStore();
  const session = s.sessions[hashToken(token)];
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    delete s.sessions[hashToken(token)];
    saveStore();
    return null;
  }
  return s.users[session.userId] ? session.userId : null;
}

function resetWorkspace(userId, { toDemo = false } = {}) {
  const s = loadStore();
  const user = s.users[userId];
  const fresh = createWorkspace({
    demo: userId === DEMO_USER_ID || toDemo,
    fullName: user?.fullName,
    email: user?.email
  });
  s.workspaces[userId] = fresh;
  saveStore({ force: true });
  return fresh;
}

function wipeWorkspaceData(userId) {
  const s = loadStore();
  const user = s.users[userId];
  const empty = createWorkspace({
    demo: false,
    fullName: user?.fullName || "CreditWise User",
    email: user?.email || ""
  });
  empty.habits = [];
  empty.payments = [];
  empty.learningProgress = [];
  empty.activities = [];
  empty.plan = {
    generatedAt: new Date().toISOString(),
    basedOn: {},
    disclaimer: "Educational action plan. Add your profile details and generate a new plan.",
    milestones: [],
    tasks: []
  };
  s.workspaces[userId] = empty;
  saveStore({ force: true });
  return empty;
}

module.exports = {
  DEMO_USER_ID,
  DATA_FILE,
  makeId,
  todayISO,
  loadStore,
  saveStore,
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
};
