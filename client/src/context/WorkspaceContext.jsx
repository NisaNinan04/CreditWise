import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { apiRequest, getAuthToken, setAuthToken } from "../utils/api";

const WorkspaceContext = createContext(null);

const INITIAL_COACH_MESSAGE = {
  role: "assistant",
  content: "Hello! I'm your CreditWise AI Coach. I'm here to help you understand your credit health and build better financial habits.\n\nTo get started, what would you most like to improve about your credit score?"
};

const EMPTY_PROFILE = {
  fullName: "",
  email: "",
  accountLabel: "",
  score: 0,
  lastUpdated: "",
  isDemoData: false,
  cardBalance: 0,
  creditLimit: 0,
  totalPayments: 0,
  onTimePayments: 0,
  creditCards: 0,
  creditAge: 0,
  recentEnquiries: 0,
  loans: [],
  scoreHistory: []
};

const EMPTY_SETTINGS = {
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

export function WorkspaceProvider({ children, onNavigate }) {
  const [user, setUser] = useState({ id: "", isDemo: false, fullName: "", email: "" });
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [settings, setSettings] = useState(EMPTY_SETTINGS);
  const [plan, setPlan] = useState({ generatedAt: null, basedOn: {}, disclaimer: "", milestones: [], tasks: [] });
  const [habits, setHabits] = useState([]);
  const [payments, setPayments] = useState([]);
  const [learningProgress, setLearningProgress] = useState([]);
  const [onboardingCompleted, setOnboardingCompleted] = useState(false);
  const [achievements, setAchievements] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [backendConnected, setBackendConnected] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [toast, setToast] = useState(null);
  const [clearChatSignal, setClearChatSignal] = useState(0);
  const [coachMessages, setCoachMessages] = useState([INITIAL_COACH_MESSAGE]);
  const coachConversationVersionRef = useRef(0);

  const clearCoachConversation = useCallback(() => {
    coachConversationVersionRef.current += 1;
    setCoachMessages([INITIAL_COACH_MESSAGE]);
    setClearChatSignal(signal => signal + 1);
  }, []);

  const showToast = useCallback((message, type = "success") => {
    setToast({ id: Date.now(), message, type });
    window.setTimeout(() => {
      setToast(prev => (prev && prev.message === message ? null : prev));
    }, 3400);
  }, []);

  const applySnapshot = useCallback((data) => {
    if (!data) return;
    if (data.user) setUser(data.user);
    if (data.profile) setProfile(data.profile);
    if (data.settings) setSettings(data.settings);
    if (data.plan) setPlan(data.plan);
    if (Array.isArray(data.habits)) setHabits(data.habits);
    if (Array.isArray(data.payments)) setPayments(data.payments);
    if (Array.isArray(data.learningProgress)) setLearningProgress(data.learningProgress);
    setOnboardingCompleted(data.onboardingCompleted === true);
    if (Array.isArray(data.achievements)) setAchievements(data.achievements);
    if (Array.isArray(data.activities)) setActivities(data.activities);
  }, []);

  const refreshWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest("/api/workspace");
      applySnapshot(data);
      setBackendConnected(true);
      setSyncError("");
    } catch (err) {
      if (err.status === 401 && getAuthToken()) {
        setAuthToken("");
        try {
          const demoData = await apiRequest("/api/workspace");
          applySnapshot(demoData);
          setBackendConnected(true);
          setSyncError("Previous session expired. Returned to demo workspace.");
          return;
        } catch {
          // fall through
        }
      }
      setBackendConnected(false);
      setSyncError("Backend unavailable — showing local demo values until the server starts.");
    } finally {
      setLoading(false);
    }
  }, [applySnapshot]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiRequest("/api/workspace");
        if (!active) return;
        applySnapshot(data);
        setBackendConnected(true);
        setSyncError("");
      } catch (err) {
        if (!active) return;
        if (err.status === 401 && getAuthToken()) {
          setAuthToken("");
          try {
            const demoData = await apiRequest("/api/workspace");
            if (!active) return;
            applySnapshot(demoData);
            setBackendConnected(true);
            setSyncError("Previous session expired. Returned to demo workspace.");
            return;
          } catch {
            // fall through
          }
        }
        setBackendConnected(false);
        setSyncError("Backend unavailable — showing local demo values until the server starts.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [applySnapshot]);

  const updateProfile = useCallback(async (patch) => {
    const data = await apiRequest("/api/profile", { method: "PUT", body: patch });
    if (data.profile) setProfile(data.profile);
    if (Array.isArray(data.activities)) setActivities(data.activities);
    if (Array.isArray(data.achievements)) setAchievements(data.achievements);
    setBackendConnected(true);
    return data.profile;
  }, []);

  const updateSettings = useCallback(async (patch) => {
    const data = await apiRequest("/api/settings", { method: "PUT", body: patch });
    if (data.settings) setSettings(data.settings);
    if (Array.isArray(data.activities)) setActivities(data.activities);
    return data.settings;
  }, []);

  const generatePlan = useCallback(async ({ preserveCustom = true } = {}) => {
    const data = await apiRequest("/api/plan/generate", {
      method: "POST",
      body: { preserveCustom }
    });
    if (data.plan) setPlan(data.plan);
    if (Array.isArray(data.activities)) setActivities(data.activities);
    if (Array.isArray(data.achievements)) setAchievements(data.achievements);
    return data.plan;
  }, []);

  const addPlanTask = useCallback(async (task) => {
    const data = await apiRequest("/api/plan/tasks", { method: "POST", body: task });
    if (data.plan) setPlan(data.plan);
    if (Array.isArray(data.activities)) setActivities(data.activities);
    return data.task;
  }, []);

  const updatePlanTask = useCallback(async (taskId, patch) => {
    const data = await apiRequest(`/api/plan/tasks/${taskId}`, { method: "PATCH", body: patch });
    if (data.plan) setPlan(data.plan);
    if (Array.isArray(data.activities)) setActivities(data.activities);
    if (Array.isArray(data.achievements)) setAchievements(data.achievements);
    return data.task;
  }, []);

  const deletePlanTask = useCallback(async (taskId) => {
    const data = await apiRequest(`/api/plan/tasks/${taskId}`, { method: "DELETE" });
    if (data.plan) setPlan(data.plan);
    if (Array.isArray(data.achievements)) setAchievements(data.achievements);
  }, []);

  const addHabit = useCallback(async (habit) => {
    const data = await apiRequest("/api/habits", { method: "POST", body: habit });
    if (Array.isArray(data.habits)) setHabits(data.habits);
    if (Array.isArray(data.achievements)) setAchievements(data.achievements);
    if (Array.isArray(data.activities)) setActivities(data.activities);
    return data.habit;
  }, []);

  const updateHabit = useCallback(async (habitId, patch) => {
    const data = await apiRequest(`/api/habits/${habitId}`, { method: "PATCH", body: patch });
    if (Array.isArray(data.habits)) setHabits(data.habits);
    if (Array.isArray(data.achievements)) setAchievements(data.achievements);
    return data.habit;
  }, []);

  const toggleHabit = useCallback(async (habitId, date) => {
    const data = await apiRequest(`/api/habits/${habitId}/toggle`, {
      method: "POST",
      body: date ? { date } : {}
    });
    if (Array.isArray(data.habits)) setHabits(data.habits);
    if (Array.isArray(data.achievements)) setAchievements(data.achievements);
    if (Array.isArray(data.activities)) setActivities(data.activities);
    if (Array.isArray(data.newlyUnlocked) && data.newlyUnlocked.length > 0 && settings.notifications?.milestoneAlerts !== false) {
      showToast(`Achievement unlocked: ${data.newlyUnlocked[0].title}`, "success");
    }
    return data;
  }, [settings.notifications?.milestoneAlerts, showToast]);

  const deleteHabit = useCallback(async (habitId) => {
    const data = await apiRequest(`/api/habits/${habitId}`, { method: "DELETE" });
    if (Array.isArray(data.habits)) setHabits(data.habits);
    if (Array.isArray(data.achievements)) setAchievements(data.achievements);
  }, []);

  const addActivity = useCallback(async (activity) => {
    const data = await apiRequest("/api/activities", { method: "POST", body: activity });
    if (Array.isArray(data.activities)) setActivities(data.activities);
  }, []);

  const deleteActivity = useCallback(async (id) => {
    const data = await apiRequest(`/api/activities/${id}`, { method: "DELETE" });
    if (Array.isArray(data.activities)) setActivities(data.activities);
  }, []);

  const addPayment = useCallback(async (payment) => {
    const data = await apiRequest("/api/payments", { method: "POST", body: payment });
    if (Array.isArray(data.payments)) setPayments(data.payments);
    if (Array.isArray(data.activities)) setActivities(data.activities);
    return data.payment;
  }, []);

  const updatePayment = useCallback(async (paymentId, patch) => {
    const data = await apiRequest(`/api/payments/${paymentId}`, { method: "PATCH", body: patch });
    if (Array.isArray(data.payments)) setPayments(data.payments);
    return data.payment;
  }, []);

  const deletePayment = useCallback(async (paymentId) => {
    const data = await apiRequest(`/api/payments/${paymentId}`, { method: "DELETE" });
    if (Array.isArray(data.payments)) setPayments(data.payments);
  }, []);

  const updateLearningProgress = useCallback(async (lessonId, patch) => {
    const data = await apiRequest(`/api/learning-progress/${lessonId}`, { method: "PUT", body: patch });
    if (Array.isArray(data.learningProgress)) setLearningProgress(data.learningProgress);
    return data;
  }, []);

  const completeOnboarding = useCallback(async (completed = true) => {
    const data = await apiRequest("/api/workspace/onboarding", {
      method: "PATCH",
      body: { completed }
    });
    setOnboardingCompleted(data.onboardingCompleted === true);
    return data.onboardingCompleted;
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const data = await apiRequest("/api/notifications/read-all", { method: "POST" });
    if (Array.isArray(data.activities)) setActivities(data.activities);
  }, []);

  const resetDemoWorkspace = useCallback(async () => {
    const data = await apiRequest("/api/profile/reset-demo", { method: "POST" });
    applySnapshot(data);
    showToast("Demo workspace restored.");
  }, [applySnapshot, showToast]);

  const wipeAllData = useCallback(async () => {
    const data = await apiRequest("/api/workspace/data", { method: "DELETE" });
    applySnapshot(data);
    showToast("Workspace data cleared.");
  }, [applySnapshot, showToast]);

  const exportData = useCallback(async () => {
    const payload = await apiRequest("/api/export");
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `creditwise-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Workspace data exported.");
  }, [showToast]);

  const register = useCallback(async (payload) => {
    const res = await apiRequest("/api/auth/register", { method: "POST", body: payload });
    clearCoachConversation();
    setAuthToken(res.token);
    await refreshWorkspace();
    showToast("Local account created and signed in.");
    return res.user;
  }, [clearCoachConversation, refreshWorkspace, showToast]);

  const login = useCallback(async (payload) => {
    const res = await apiRequest("/api/auth/login", { method: "POST", body: payload });
    clearCoachConversation();
    setAuthToken(res.token);
    await refreshWorkspace();
    showToast("Signed in to your local workspace.");
    return res.user;
  }, [clearCoachConversation, refreshWorkspace, showToast]);

  const logout = useCallback(async () => {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    setAuthToken("");
    clearCoachConversation();
    await refreshWorkspace();
    showToast("Signed out. Switched back to Demo workspace.");
  }, [clearCoachConversation, refreshWorkspace, showToast]);

  const triggerClearChat = useCallback(() => {
    clearCoachConversation();
    showToast("AI Coach conversation cleared.");
  }, [clearCoachConversation, showToast]);

  const navigate = useCallback((page) => {
    if (onNavigate) onNavigate(page);
  }, [onNavigate]);

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        profile,
        settings,
        plan,
        habits,
        payments,
        learningProgress,
        onboardingCompleted,
        achievements,
        activities,
        loading,
        backendConnected,
        syncError,
        toast,
        clearChatSignal,
        coachMessages,
        setCoachMessages,
        coachConversationVersionRef,
        clearCoachConversation,
        showToast,
        refreshWorkspace,
        updateProfile,
        updateSettings,
        generatePlan,
        addPlanTask,
        updatePlanTask,
        deletePlanTask,
        addHabit,
        updateHabit,
        toggleHabit,
        deleteHabit,
        addActivity,
        deleteActivity,
        addPayment,
        updatePayment,
        deletePayment,
        updateLearningProgress,
        completeOnboarding,
        markAllNotificationsRead,
        resetDemoWorkspace,
        wipeAllData,
        exportData,
        register,
        login,
        logout,
        triggerClearChat,
        navigate
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
