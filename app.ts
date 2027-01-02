import { captchaConfig, configurationError, supabase, supabaseInitialization } from "./auth.js";
import * as appData from "./src/data/app-data.js";
import { APP_VERSION, RELEASE_HISTORY } from "./src/data/release-history.js";
import { formatDate, formatDateTime, formatTimestamp, getUserTimeZone, toDateKey } from "./src/lib/date-time.js";
import { escapeHtml as esc } from "./src/lib/html.js";
import { renderCardioDemo, renderMobilityDemo, renderExerciseDemo, initDemoEngine } from "./src/ui/exercise-demos.js";
import { createFeedbackRepository } from "./src/services/feedback-repository.js";
import { ANY_AREA_ID, FEEDBACK_SECTIONS, GENERAL_ELEMENT_LABEL, formatFeedbackLocation } from "./src/data/feedback-sections.js";
import { createProgressRepository } from "./src/services/progress-repository.js";
import { createAdminRepository } from "./src/services/admin-repository.js";
import { applyTheme, getThemePreference, resolveTheme, saveThemePreference, THEME_OPTIONS } from "./src/lib/theme.js";
import { isAnonymousSession } from "./src/lib/auth-session.js";
import { renderCaptchaWidget } from "./src/ui/captcha-widget.js";
import { sanitizeExperienceLevel, sanitizeTrainingLocation, getDefaultTrainingStyle, getPlanRecommendation } from "./src/lib/plan-recommendations.js";
import { fetchCurrentWeather, classifyWeather, describeWeatherCode } from "./src/services/weather.js";
import { createQuickWorkoutLog } from "./src/lib/workout-log.js";
import { sanitizeExerciseMetrics as sanitizeExerciseMetricsData, sanitizeRoutineTemplate as sanitizeRoutineTemplateData } from "./src/lib/routine-templates.js";

(() => {
  "use strict";

  const {
    DAY_NAMES, DAY_SHORT, CALENDAR_DAY_NAMES, PREFERENCE_GOALS,
    HEALTH_CONSIDERATIONS, EXERCISES, LIBRARY_EXERCISES, HOME_CORE_EXERCISES,
    BODYWEIGHT_CORE_EXERCISES, BODYWEIGHT_LIBRARY_EXERCISES, BOXERCISE_CORE_EXERCISES, BOXERCISE_LIBRARY_EXERCISES,
    ALL_LIBRARY_EXERCISES, LIBRARY_CATALOG, CARDIO, JOINT_SAFETY_COPY,
    SCHEDULE_3, SCHEDULE_4, FEEDBACK_PAGE_SIZE, FEEDBACK_STATUSES,
    FEEDBACK_CATEGORIES,
    MUSCLE_GROUPS, MAIN_MUSCLE_GROUPS, MUSCLE_GROUP_LABELS, muscleGroupBelongsTo, muscleGroupLabel,
  } = appData;
  let feedbackRepository = null;
  let progressRepository = null;
  let adminRepository = null;
  let adminControlsLoaded = false;
  let adminControlsError = "";
  const featureFlags = new Map();
  const featureOverrides = new Map();
  const overrideEmails = new Map();
  let userSets = [];
  const setFlags = new Map();
  const mySetIds = new Set();
  const setMembersCache = new Map();
  let curatedLinks = [];
  let feedbackTotal = 0;
  const systemThemeQuery = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  let themePreference = "device";
  try {
    themePreference = getThemePreference(window.localStorage);
  } catch {
    themePreference = "device";
  }

  function applySelectedTheme() {
    const prefersDark = Boolean(systemThemeQuery && systemThemeQuery.matches);
    const appearance = applyTheme(document.documentElement, themePreference, prefersDark);
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const themeColors = { light: "#f5f4ef", dark: "#171d1b", forest: "#f2f4ed", ocean: "#eef5f7", lavender: "#f4f1f8", rose: "#f8f1f2", sunset: "#f9f2ea" };
    if (themeColor) themeColor.content = themeColors[resolveTheme(themePreference, prefersDark)];
  }

  function persistTheme(preference) {
    try {
      return saveThemePreference(window.localStorage, preference);
    } catch {
      return false;
    }
  }

  applySelectedTheme();
  if (systemThemeQuery) {
    const updateSystemTheme = () => {
      if (themePreference === "device") applySelectedTheme();
    };
    if (typeof systemThemeQuery.addEventListener === "function") systemThemeQuery.addEventListener("change", updateSystemTheme);
    else if (typeof systemThemeQuery.addListener === "function") systemThemeQuery.addListener(updateSystemTheme);
  }

  let animationObserver = null;
  let animationRefreshFrame = null;

  function refreshAnimationVisibility() {
    if (typeof window.IntersectionObserver !== "function") return;
    if (!animationObserver) {
      animationObserver = new window.IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle("animation-paused", !entry.isIntersecting);
        });
      }, { rootMargin: "120px 0px" });
    }
    document.querySelectorAll(".hero-person, .chart-bar, .demo-guide-path").forEach((element) => {
      animationObserver.observe(element);
    });
  }

  function scheduleAnimationVisibilityRefresh() {
    if (animationRefreshFrame !== null) return;
    animationRefreshFrame = window.requestAnimationFrame(() => {
      animationRefreshFrame = null;
      refreshAnimationVisibility();
    });
  }

  const appShell = document.getElementById("app-shell");
  if (typeof window.MutationObserver === "function" && appShell) {
    const animationMutations = new window.MutationObserver(scheduleAnimationVisibilityRefresh);
    animationMutations.observe(appShell, { childList: true, subtree: true });
  }
  scheduleAnimationVisibilityRefresh();

  let state = createDefaultState();
  let currentUser = null;
  let currentSession = null;
  let sessionGeneration = 0;
  let feedbackRequestGeneration = 0;
  let feedbackItems = [];
  let feedbackOffset = 0;
  let feedbackHasMore = false;
  let feedbackLoading = false;
  let feedbackError = "";
  let saveTimer = null;
  let saveQueue = Promise.resolve(true);
  let saveRevision = 0;
  let syncFailed = false;
  let connectionNoticeTimer = null;
  let selectedPlanDay = (state.target === 4 ? SCHEDULE_4 : SCHEDULE_3)[0];
  let activeWorkout = null;
  let libraryFilter = "all";
  let libraryMuscleFilter = "all";
  let librarySearch = "";
  let pickerSearch = "";
  let pickerMuscleFilter = "all";
  let videoExperienceLevel = "beginner";
  let timerInterval = null;
  let timerRemaining = 60;
  let toastTimeout = null;
  let historyExpanded = false;
  let calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let selectedCalendarDate = toDateKey(new Date());

  function createDefaultState() {
    const state = {
      target: 3, goal: "feel", customGoal: "", workouts: [],
      addedExerciseIds: [], dismissedAddOnIds: [], excludedExerciseIds: [],
      exerciseMetrics: {}, routineTemplates: [], activeRoutineId: null, plannedSessions: [],
      sessionNames: { A: "", B: "" },
      experienceLevel: "beginner", trainingLocation: "gym", trainingStyle: "strength", displayName: "", age: null, weight: null, weightUnit: "kg", healthConsiderations: []
    };
    state.addedExerciseIds = getSuggestedOptionalAddOns(state.experienceLevel, state.trainingLocation, state.trainingStyle);
    return state;
  }

  function loadState(saved) {
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return createDefaultState();
    const result = {
      target: saved.target === 4 ? 4 : 3,
      goal: Object.prototype.hasOwnProperty.call(PREFERENCE_GOALS, saved.goal) ? saved.goal : "feel",
      customGoal: typeof saved.customGoal === "string" ? saved.customGoal.slice(0, 100) : "",
      workouts: Array.isArray(saved.workouts) ? saved.workouts.map(sanitizeWorkout).filter(Boolean).slice(-200) : [],
      addedExerciseIds: Array.isArray(saved.addedExerciseIds) ? [...new Set(saved.addedExerciseIds.filter((id) => ALL_LIBRARY_EXERCISES.some((exercise) => exercise.id === id)))] : [],
      dismissedAddOnIds: Array.isArray(saved.dismissedAddOnIds) ? [...new Set(saved.dismissedAddOnIds.filter((id) => ALL_LIBRARY_EXERCISES.some((exercise) => exercise.id === id)))] : [],
      excludedExerciseIds: Array.isArray(saved.excludedExerciseIds) ? [...new Set(saved.excludedExerciseIds.filter((id) => LIBRARY_CATALOG.some((exercise) => exercise.id === id && exercise.isCore)))] : [],
      exerciseMetrics: sanitizeExerciseMetrics(saved.exerciseMetrics),
      routineTemplates: Array.isArray(saved.routineTemplates) ? saved.routineTemplates.map(sanitizeRoutineTemplate).filter(Boolean).slice(0, 20) : [],
      plannedSessions: sanitizePlannedSessions(saved.plannedSessions),
      sessionNames: sanitizeSessionNames(saved.sessionNames),
      activeRoutineId: null,
      trainingLocation: saved.trainingLocation === "home" ? "home" : "gym",
      experienceLevel: saved.experienceLevel !== undefined ? sanitizeExperienceLevel(saved.experienceLevel) : "beginner",
      trainingStyle: ["bodyweight", "boxercise"].includes(saved.trainingStyle) ? saved.trainingStyle : "strength",
      displayName: typeof saved.displayName === "string" ? saved.displayName.trim().slice(0, 80) : "",
      age: Number.isInteger(Number(saved.age)) && Number(saved.age) >= 1 && Number(saved.age) <= 120 ? Number(saved.age) : null,
      weight: Number.isFinite(Number(saved.weight)) && Number(saved.weight) > 0 && Number(saved.weight) <= 1100 ? Number(saved.weight) : null,
      weightUnit: saved.weightUnit === "lb" ? "lb" : "kg",
      healthConsiderations: Array.isArray(saved.healthConsiderations)
        ? [...new Set(saved.healthConsiderations.filter((id) => HEALTH_CONSIDERATIONS.some((item) => item.id === id)))]
        : []
    };
    const activeRoutine = result.routineTemplates.find((routine) => routine.id === saved.activeRoutineId);
    result.activeRoutineId = activeRoutine ? activeRoutine.id : null;
    return result;
  }

  function boundedMetric(value, max) {
    if (value === "" || value === null || value === undefined) return null;
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, Math.min(max, number)) : null;
  }

  function sanitizeExerciseMetrics(metrics) {
    return sanitizeExerciseMetricsData(metrics, LIBRARY_CATALOG.map((exercise) => exercise.id));
  }

  function sanitizeRoutineTemplate(template) {
    return sanitizeRoutineTemplateData(template, LIBRARY_CATALOG.map((exercise) => exercise.id));
  }

  function sanitizePlannedSessions(entries) {
    if (!Array.isArray(entries)) return [];
    const seen = new Set();
    const cleaned = [];
    for (const entry of entries) {
      if (!entry || typeof entry !== "object") continue;
      const date = typeof entry.date === "string" ? entry.date.trim() : "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
      const session = entry.session === "B" ? "B" : entry.session === "A" ? "A" : null;
      if (!session) continue;
      const idKey = `${date}|${session}`;
      if (seen.has(idKey)) continue;
      seen.add(idKey);
      const note = typeof entry.note === "string" ? entry.note.trim().slice(0, 200) : "";
      cleaned.push({ id: idKey, date, session, note });
      if (cleaned.length >= 60) break;
    }
    return cleaned;
  }

  function sanitizeSessionNames(value) {
    const source = value && typeof value === "object" ? value : {};
    const clean = (entry) => typeof entry === "string" ? entry.trim().slice(0, 40) : "";
    return { A: clean(source.A), B: clean(source.B) };
  }

  function sanitizeWorkout(workout) {
    if (!workout || typeof workout !== "object" || typeof workout.date !== "string" ||
      !Number.isFinite(Date.parse(workout.date)) || !["A", "B"].includes(workout.session) ||
      !Array.isArray(workout.exercises)) return null;
    return {
      date: new Date(workout.date).toISOString(),
      session: workout.session,
      location: workout.location === "home" ? "home" : "gym",
      trainingStyle: ["bodyweight", "boxercise"].includes(workout.trainingStyle) ? workout.trainingStyle : "strength",
      minutes: Math.max(0, Math.min(1440, Number(workout.minutes) || 0)),
      weightUnit: workout.weightUnit === "lb" ? "lb" : "kg",
      notes: typeof workout.notes === "string" ? workout.notes.slice(0, 500) : "",
      feel: ["easy", "ok", "challenging", "sore"].includes(workout.feel) ? workout.feel : "",
      wentWell: typeof workout.wentWell === "string" ? workout.wentWell.slice(0, 300) : "",
      improve: typeof workout.improve === "string" ? workout.improve.slice(0, 300) : "",
      completedSets: Math.max(0, Number(workout.completedSets) || 0),
      exercises: workout.exercises.filter((exercise) => exercise && typeof exercise.name === "string" && Array.isArray(exercise.sets)).map((exercise) => ({
        name: exercise.name.slice(0, 100),
        completed: exercise.completed === true || exercise.sets.some((set) => set && set.done === true),
        weight: exercise.weight === null || exercise.weight === undefined || exercise.weight === ""
          ? null
          : Math.max(0, Math.min(1500, Number(exercise.weight) || 0)),
        duration: boundedMetric(exercise.duration, 1440),
        distance: boundedMetric(exercise.distance, 1000),
        speed: boundedMetric(exercise.speed, 1000),
        rest: boundedMetric(exercise.rest, 1800),
        controlled: exercise.controlled === true,
        sets: exercise.sets.filter((set) => set && typeof set === "object").slice(0, 20).map((set) => ({
          reps: Math.max(0, Math.min(99, Number(set.reps) || 0)),
          rir: Math.max(0, Math.min(20, Number(set.rir) || 0)),
          done: set.done === true
        }))
      })).slice(0, 40)
    };
  }

  function getSuggestedOptionalAddOns(experienceLevel, trainingLocation, trainingStyle) {
    const available = new Set(getAvailableLibraryExercises(trainingLocation, trainingStyle).map((exercise) => exercise.id));
    return getPlanRecommendation(experienceLevel, trainingLocation, trainingStyle).optionalAddOns.filter((id) => available.has(id));
  }

  function syncRecommendedAddOns() {
    const available = new Set(getAvailableLibraryExercises().map((exercise) => exercise.id));
    const dismissed = new Set(state.dismissedAddOnIds);
    state.addedExerciseIds = state.addedExerciseIds.filter((id) => available.has(id) && !dismissed.has(id));
    for (const id of getSuggestedOptionalAddOns(state.experienceLevel, state.trainingLocation, state.trainingStyle)) {
      if (!dismissed.has(id) && !state.addedExerciseIds.includes(id)) state.addedExerciseIds.push(id);
    }
  }

  function toggleAddOnSelection(id, checked) {
    const suggested = getSuggestedOptionalAddOns(state.experienceLevel, state.trainingLocation, state.trainingStyle);
    if (checked) {
      state.addedExerciseIds = [...new Set([...state.addedExerciseIds, id])];
      state.dismissedAddOnIds = state.dismissedAddOnIds.filter((dismissedId) => dismissedId !== id);
    } else {
      state.addedExerciseIds = state.addedExerciseIds.filter((exerciseId) => exerciseId !== id);
      if (suggested.includes(id) && !state.dismissedAddOnIds.includes(id)) state.dismissedAddOnIds = [...state.dismissedAddOnIds, id];
    }
  }

  function setSyncStatus(message, failed) {
    const status = document.getElementById("sync-status");
    if (!status) return;
    status.textContent = message;
    status.classList.toggle("sync-error", Boolean(failed));
    document.getElementById("retry-sync").hidden = !failed;
    syncFailed = Boolean(failed);
  }

  function showConnectionNotice(message, restored = false) {
    const notice = document.getElementById("connection-notice");
    if (!notice) return;
    window.clearTimeout(connectionNoticeTimer);
    notice.textContent = message;
    notice.classList.toggle("connection-restored", restored);
    notice.hidden = false;
  }

  function hideConnectionNoticeLater() {
    connectionNoticeTimer = window.setTimeout(() => {
      const notice = document.getElementById("connection-notice");
      if (notice) notice.hidden = true;
    }, 5000);
  }

  async function handleConnectionRestored() {
    if (!syncFailed || !currentUser) {
      showConnectionNotice("Connection restored. If a save failed, retry sync from your account menu.", true);
      hideConnectionNoticeLater();
      return;
    }

    showConnectionNotice("Connection restored. Retrying your latest progress save…", true);
    const saved = await saveState(true);
    if (saved) {
      showConnectionNotice("Your latest progress is synced.", true);
      hideConnectionNoticeLater();
    } else {
      showConnectionNotice("Connection restored, but progress could not sync. Use Retry sync in your account menu.");
    }
  }

  async function writeProgress(userId, snapshot, revision) {
    if (!progressRepository || currentUser?.id !== userId) return false;
    try {
      const { error } = await progressRepository.save(userId, snapshot, new Date().toISOString());
      if (error) throw error;
      if (currentUser?.id === userId && revision === saveRevision) {
        setSyncStatus("All changes saved to your private account.", false);
      }
      return true;
    } catch (error) {
      console.error("Could not save your progress to your account.", error);
      if (currentUser?.id === userId && revision === saveRevision) {
        setSyncStatus("Sync failed. Your latest change may not be saved.", true);
        showToast("Your progress could not sync. Check your connection before signing out.");
      }
      return false;
    }
  }

  function enqueueProgressSave(userId, snapshot, revision) {
    const write = () => writeProgress(userId, snapshot, revision);
    saveQueue = saveQueue.then(write, write);
    return saveQueue;
  }

  function saveState(immediate?) {
    if (!currentUser || !supabase) return Promise.resolve(false);
    const userId = currentUser.id;
    const snapshot = JSON.parse(JSON.stringify(state));
    const revision = ++saveRevision;
    setSyncStatus("Saving to your private account…", false);
    if (saveTimer) window.clearTimeout(saveTimer);
    if (immediate) {
      saveTimer = null;
      return enqueueProgressSave(userId, snapshot, revision);
    }
    saveTimer = window.setTimeout(() => {
      saveTimer = null;
      void enqueueProgressSave(userId, snapshot, revision);
    }, 350);
    return Promise.resolve(true);
  }

  async function flushPendingSave() {
    if (saveTimer) return saveState(true);
    return saveQueue;
  }

  function setAuthenticated(isAuthenticated) {
    const shell = document.getElementById("app-shell");
    const gate = document.getElementById("auth-gate");
    document.body.classList.toggle("authenticated", isAuthenticated);
    shell.inert = !isAuthenticated;
    shell.setAttribute("aria-hidden", String(!isAuthenticated));
    shell.hidden = !isAuthenticated;
    gate.hidden = isAuthenticated;
  }

  function setAuthStatus(message, showRetry) {
    document.getElementById("auth-status").textContent = message;
    document.getElementById("auth-retry").hidden = !showRetry;
  }

  async function applySession(session) {
    const user = session && session.user;
    const generation = ++sessionGeneration;
    currentSession = session;
    if (!user) {
      setAuthenticated(false);
      const authSignOut = document.getElementById("auth-signout");
      authSignOut.hidden = true;
      authSignOut.disabled = false;
      currentUser = null;
      feedbackRequestGeneration += 1;
      feedbackItems = [];
      feedbackTotal = 0;
      feedbackOffset = 0;
      feedbackHasMore = false;
      feedbackLoading = false;
      feedbackError = "";
      activeWorkout = null;
      state = createDefaultState();
      featureFlags.clear();
      featureOverrides.clear();
      curatedLinks = [];
      adminControlsLoaded = false;
      adminControlsError = "";
      deployRuns = null;
      deployRunsError = "";
      plannerWeekOffset = 0;
      applyFeatureGating();
      stopTimer();
      renderAll();
      setAuthStatus("Sign in to open your private workout space.", false);
      return;
    }

    setAuthenticated(false);
    document.getElementById("auth-signout").hidden = false;
    currentUser = null;
    feedbackRequestGeneration += 1;
    feedbackItems = [];
    feedbackTotal = 0;
    feedbackOffset = 0;
    feedbackHasMore = false;
    feedbackLoading = false;
    feedbackError = "";
    activeWorkout = null;
    state = createDefaultState();
    featureFlags.clear();
    featureOverrides.clear();
    curatedLinks = [];
    adminControlsLoaded = false;
    adminControlsError = "";
    applyFeatureGating();
    setAuthStatus("Loading your private progress…", false);
    let result;
    try {
      result = await progressRepository.load(user.id);
    } catch (error) {
      if (generation !== sessionGeneration) return;
      console.error("Could not load this account's progress.", error);
      setAuthStatus("Could not load your account data. Check the connection and try again.", true);
      return;
    }
    const { data, error } = result;
    if (generation !== sessionGeneration) return;
    if (error) {
      console.error("Could not load this account's progress.", error);
      currentSession = session;
      setAuthStatus("Could not load your account data. Check the connection and try again.", true);
      return;
    }
    currentUser = user;
    state = loadState(data && data.data);
    selectedPlanDay = (state.target === 4 ? SCHEDULE_4 : SCHEDULE_3)[0];
    document.getElementById("auth-signout").hidden = true;
    setAuthenticated(true);
    renderAll();
    setSyncStatus(isGuestUser()
      ? "Guest account · sign out or clear browser data and this account cannot be recovered."
      : "Progress syncs to your private account.", false);
    if (document.getElementById("feedback-view").classList.contains("active")) void loadFeedback(true);
    void loadAdminControls();
  }

  async function initializeAuthentication() {
    await supabaseInitialization;
    if (supabase) {
      feedbackRepository = createFeedbackRepository(supabase);
      progressRepository = createProgressRepository(supabase);
      adminRepository = createAdminRepository(supabase);
    }
    const providerButtons = [...document.querySelectorAll("[data-auth-provider]")];
    const emailButton = document.getElementById("email-signin");
    const guestButton = document.getElementById("guest-signin");
    const captchaPanel = document.getElementById("auth-captcha-panel");
    const captchaStatus = document.getElementById("auth-captcha-status");
    const captchaSettingsPresent = Boolean(captchaConfig.provider || captchaConfig.siteKey);
    let captchaWidget = null;
    let captchaToken = "";
    if (configurationError) {
      console.error("The authentication configuration is invalid.", configurationError);
      setAuthStatus("Secure sign-in could not be initialized. Contact the site owner.", false);
      return;
    }
    if (!supabase) {
      setAuthStatus("Secure sign-in is not configured yet. Your workout data is unavailable until setup is complete.", false);
      return;
    }

    async function prepareCaptchaWidget() {
      captchaPanel.hidden = false;
      captchaStatus.textContent = "Loading security verification…";
      try {
        captchaWidget = await renderCaptchaWidget({
          provider: captchaConfig.provider,
          siteKey: captchaConfig.siteKey,
          container: document.getElementById("auth-captcha-widget"),
          onVerify(token) {
            captchaToken = token;
            captchaStatus.textContent = "Verification complete. Continue as a guest.";
            setAuthStatus("Security check complete. Continue as a guest.", false);
          },
          onExpire() {
            captchaToken = "";
            captchaStatus.textContent = "Verification expired. Complete the check again.";
          },
          onError() {
            captchaToken = "";
            captchaStatus.textContent = "Verification could not be completed. Try the check again.";
          }
        });
        captchaStatus.textContent = "Complete the check above, then continue as a guest.";
        return true;
      } catch (error) {
        console.error("Could not load the CAPTCHA widget.", error);
        captchaStatus.textContent = "The security check could not load. Check the provider and site key, then retry.";
        setAuthStatus("Guest sign-in security check could not load. Check your connection or CAPTCHA setup.", false);
        return false;
      }
    }

    guestButton.disabled = false;
    guestButton.addEventListener("click", async () => {
      guestButton.disabled = true;
      if (captchaSettingsPresent) {
        if (!captchaConfig.provider || !captchaConfig.siteKey) {
          captchaPanel.hidden = false;
          captchaStatus.textContent = "Both the CAPTCHA provider and public site key are required.";
          setAuthStatus("Guest security verification is not fully configured. Set both CAPTCHA Actions variables and redeploy.", false);
          guestButton.disabled = false;
          return;
        }
        if (!captchaWidget) {
          await prepareCaptchaWidget();
          guestButton.disabled = false;
          return;
        }
        if (!captchaToken) {
          setAuthStatus("Complete the security check above, then continue as a guest.", false);
          guestButton.disabled = false;
          return;
        }
      }

      setAuthStatus("Starting your private guest account…", false);
      try {
        const credentials = captchaToken ? { options: { captchaToken } } : undefined;
        const { error } = await supabase.auth.signInAnonymously(credentials);
        if (error) throw error;
      } catch (error) {
        console.error("Guest sign-in failed.", error);
        const errorCode = String(error?.code || error?.error_code || "").toLowerCase();
        const errorMessage = String(error?.message || "").toLowerCase();
        if (errorCode === "captcha_failed" || errorMessage.includes("captcha")) {
          if (captchaWidget) {
            captchaToken = "";
            captchaWidget.reset();
            captchaStatus.textContent = "Verification was rejected or expired. Complete the check again.";
          }
          setAuthStatus(
            captchaConfig.provider && captchaConfig.siteKey
              ? "CAPTCHA verification was rejected or expired. Complete the check again and retry."
              : "Supabase CAPTCHA protection is enabled, but this site has no public widget configuration. Set SUPABASE_CAPTCHA_PROVIDER and SUPABASE_CAPTCHA_SITE_KEY in GitHub Actions Variables, then redeploy.",
            false
          );
        } else if (errorCode === "anonymous_provider_disabled" || errorCode === "anonymous_sign_in_disabled") {
          setAuthStatus("Anonymous sign-ins are disabled in Supabase Auth. Enable the Anonymous Sign-Ins provider and try again.", false);
        } else if (error?.status === 429 || /rate.?limit/.test(errorCode)) {
          setAuthStatus("Guest sign-in is temporarily rate-limited. Wait a little while, then try again.", false);
        } else {
          setAuthStatus("Guest sign-in could not start. Check your connection or try again later.", false);
        }
        guestButton.disabled = false;
      }
    });

    function getRedirectUrl() {
      const redirect = new URL(window.location.href);
      redirect.search = "";
      redirect.hash = "";
      return redirect.toString();
    }

    providerButtons.forEach((button) => {
      button.disabled = false;
      button.addEventListener("click", async () => {
        const provider = button.dataset.authProvider;
        const label = button.textContent.replace("Continue with ", "").replace("↗", "").trim();
        button.disabled = true;
        setAuthStatus(`Opening secure ${label} sign-in…`, false);
        const options: { redirectTo: string; scopes?: string } = { redirectTo: getRedirectUrl() };
        if (provider === "azure") options.scopes = "email";
        try {
          const { error } = await supabase.auth.signInWithOAuth({ provider, options });
          if (error) throw error;
        } catch (error) {
          console.error(`${label} sign-in failed.`, error);
          button.disabled = false;
          setAuthStatus(`${label} sign-in could not start. The site owner may need to enable this provider.`, false);
        }
      });
    });

    emailButton.disabled = false;
    document.getElementById("email-signin-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const email = document.getElementById("auth-email").value.trim();
      emailButton.disabled = true;
      setAuthStatus("Sending your one-time sign-in link…", false);
      try {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: getRedirectUrl() }
        });
        if (error) throw error;
        setAuthStatus("Check your inbox for a one-time sign-in link. It will return you to this app.", false);
      } catch (error) {
        console.error("Email sign-in link could not be sent.", error);
        setAuthStatus("The email link could not be sent. Check the address or contact the site owner.", false);
      } finally {
        emailButton.disabled = false;
      }
    });

    document.getElementById("auth-retry").addEventListener("click", async () => {
      if (currentSession) {
        await applySession(currentSession);
        return;
      }
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        await applySession(data.session);
      } catch (error) {
        console.error("Could not refresh the sign-in session.", error);
        setAuthStatus("Could not check your sign-in. Please try again.", true);
      }
    });

    document.getElementById("auth-signout").addEventListener("click", async () => {
      const button = document.getElementById("auth-signout");
      if (isGuestUser() && !window.confirm("This guest account cannot be recovered after sign-out. Download your progress before leaving if you want to keep a copy. Sign out anyway?")) return;
      button.disabled = true;
      try {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      } catch (error) {
        console.error("Could not sign out from the sign-in gate.", error);
        button.disabled = false;
        setAuthStatus("Sign-out failed. Please try again.", true);
      }
    });

    document.getElementById("sign-out").addEventListener("click", async () => {
      const signOutButton = document.getElementById("sign-out");
      if (isGuestUser() && !window.confirm("This guest account cannot be recovered after sign-out. Download your progress before leaving if you want to keep a copy. Sign out anyway?")) return;
      if (activeWorkout && !window.confirm("You have an unfinished workout. Sign out and discard its unsubmitted set checks?")) return;
      signOutButton.disabled = true;
      const saved = await flushPendingSave();
      if (!saved && !window.confirm("Some changes may not have synced. Sign out anyway and leave them unsaved?")) {
        signOutButton.disabled = false;
        return;
      }
      try {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      } catch (error) {
        console.error("Could not sign out.", error);
        signOutButton.disabled = false;
        showToast("Sign-out failed. Please try again.");
      }
    });

    document.getElementById("retry-sync").addEventListener("click", async () => {
      const retryButton = document.getElementById("retry-sync");
      retryButton.disabled = true;
      const saved = await saveState(true);
      retryButton.disabled = false;
      if (saved) showToast("Your progress is synced.");
    });

    supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") return;
      window.setTimeout(() => {
        void applySession(session).catch((error) => {
          console.error("Could not update the signed-in account.", error);
          setAuthStatus("Could not open your account data. Please try again.", true);
        });
      }, 0);
    });
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      await applySession(data.session);
    } catch (error) {
      console.error("Could not check the sign-in session.", error);
      setAuthStatus("Could not check your sign-in. Please try again.", true);
    }
  }

  function isFeedbackAdmin() {
    return Boolean(currentUser && currentUser.app_metadata && currentUser.app_metadata.feedback_admin === true);
  }

  /* Feature controls: administrators switch features on or off for everyone,
     or for individual pilot members. Flags default to enabled so the app is
     never reduced while the controls database is unavailable. */
  const ADMIN_FEATURE_DEFAULTS = [
    { key: "exercise-library", label: "Exercise library", description: "Library page with demos, filters and muscle guidance", offNote: "Members lose the full exercise library page; sessions still work.", group: "Pages" },
    { key: "feedback-board", label: "Feedback board", description: "Community feedback board", offNote: "Members cannot read or post feedback until it is back on.", group: "Pages" },
    { key: "bodyweight-style", label: "Bodyweight style", description: "Bodyweight training style option", offNote: "The bodyweight option disappears from training style choice.", group: "Training styles" },
    { key: "boxercise-style", label: "Boxercise style", description: "Boxercise training style option", offNote: "The boxercise option disappears from training style choice.", group: "Training styles" },
    { key: "animated-demos", label: "Animated movement demos", description: "SVG demonstrations of machines, free weights and bodyweight movements", offNote: "Exercise cards show static guidance instead of moving demonstrations.", group: "Session tools" },
    { key: "rest-timer", label: "Rest timer", description: "Rest timer with set durations during a session", offNote: "The in-session rest timer is hidden; members rest by feel.", group: "Session tools" },
    { key: "saved-schedules", label: "Saved schedules", description: "Members can create and switch between named workout schedules", offNote: "Members keep one routine; saved schedule templates are hidden.", group: "Session tools" },
    { key: "post-workout-review", label: "Post-workout reflection", description: "After each session members can note how it felt, what went well and what to improve", offNote: "The after-workout reflection fields are skipped; metrics-only logging remains.", group: "Session tools" },
    { key: "unified-plan", label: "Plan-ahead unified view", description: "Plan Ahead becomes the single planning hub with dates, notes and quick logging", offNote: "The classic weekly plan layout is shown instead of the unified hub.", group: "Planning" },
    { key: "session-names", label: "Session names", description: "Members can rename their two weekly sessions with clearer names", offNote: "Sessions keep the default Session A / Session B labels.", group: "Planning" },
    { key: "planner-dates", label: "Planner date stamps", description: "Show calendar dates on planned sessions in the plan-ahead planner", offNote: "Planned sessions show weekdays without calendar dates.", group: "Planning" },
    { key: "planner-notes", label: "Planner notes", description: "Members can attach a note to a planned session", offNote: "The note field on planned sessions is hidden.", group: "Planning" },
    { key: "planner-quick-log", label: "Planner quick log", description: "Start a planned session and log it straight from the planner", offNote: "The one-tap log button on planned sessions is hidden.", group: "Planning" },
    { key: "youtube-demos", label: "YouTube demos", description: "Demonstration search links on exercise cards", offNote: "Exercise cards lose their demonstration video links.", group: "Content" },
    { key: "featured-videos", label: "Featured videos", description: "Curated video guides in the exercise library", offNote: "Curated video guides are hidden from the library.", group: "Content" },
    { key: "weather-widget", label: "Weather card", description: "Local weather summary on the dashboard", offNote: "The weather card is removed from the dashboard.", group: "Content" },
    { key: "goals-focus", label: "Goals", description: "Personal goal card and goal-focused stats", offNote: "The goal card and goal-focused stats are hidden.", group: "Tracking" },
    { key: "themes", label: "Theme choice", description: "Members can switch appearance themes in settings", offNote: "Members keep the device appearance; theme picker is hidden.", group: "Personalisation" },
  ];
  const ADMIN_FEATURE_GROUPS = ["Pages", "Training styles", "Session tools", "Planning", "Content", "Tracking", "Personalisation"];
  const ADMIN_FEATURE_KEYS = new Set(ADMIN_FEATURE_DEFAULTS.map((entry) => entry.key));
  const STYLE_FEATURE_FLAGS = { bodyweight: "bodyweight-style", boxercise: "boxercise-style" };

  function featureOverrideId(userId, key) {
    return `${key}|${userId || ""}`;
  }

  function setFlagMapKey(key, setId) {
    return `${key}|${setId}`;
  }

  function effectiveSetIds() {
    const ids = new Set(mySetIds);
    if (isFeedbackAdmin()) {
      for (const set of userSets) {
        if (set.membership_mode === "all_admins") ids.add(set.id);
      }
    }
    return ids;
  }

  function bestSetSetting(key) {
    let best = null;
    const ids = effectiveSetIds();
    for (const [mapKey, entry] of setFlags) {
      if (!mapKey.startsWith(`${key}|`)) continue;
      if (!ids.has(mapKey.slice(key.length + 1))) continue;
      if (!best || String(entry.updated_at || "") > String(best.updated_at || "")) best = entry;
    }
    return best;
  }

  // Resolution order: individual member override, then the most recently
  // changed user-set flag the member belongs to, then the global flag.
  // Fail open when no configuration has loaded.
  function featureEnabled(key) {
    const override = currentUser ? featureOverrides.get(featureOverrideId(currentUser.id, key)) : undefined;
    if (override) return override.enabled === true;
    const setSetting = bestSetSetting(key);
    if (setSetting) return setSetting.enabled === true;
    const flag = featureFlags.get(key);
    return flag ? flag.enabled === true : true;
  }

  function curatedLinkFor(exercise) {
    return curatedLinks.find((link) => link.section === `exercise:${exercise.id}`) || null;
  }

  async function loadAdminControls(force = false) {
    if (!adminRepository || (adminControlsLoaded && !force)) return;
    adminControlsError = "";
    try {
      const [flags, overrides, sets, setFlagRows, memberships, links] = await Promise.all([
        adminRepository.listFeatureFlags(),
        adminRepository.listFeatureOverrides(),
        adminRepository.listUserSets(),
        adminRepository.listSetFlags(),
        currentUser ? adminRepository.listMySetIds(currentUser.id) : Promise.resolve({ data: [] }),
        adminRepository.listCuratedLinks(),
      ]);
      if (flags.error) throw flags.error;
      featureFlags.clear();
      for (const row of flags.data || []) featureFlags.set(row.feature_key, { enabled: Boolean(row.enabled), updated_at: row.updated_at });
      featureOverrides.clear();
      for (const row of overrides.data || []) featureOverrides.set(featureOverrideId(row.user_id, row.feature_key), { enabled: Boolean(row.enabled), updated_at: row.updated_at });
      // User-set tables may not exist yet if the migration has not run;
      // treat that as "no set configuration" instead of failing everything.
      userSets = sets.error ? [] : (sets.data || []);
      setFlags.clear();
      for (const row of (setFlagRows.error ? [] : setFlagRows.data || [])) {
        if (ADMIN_FEATURE_KEYS.has(row.feature_key)) setFlags.set(setFlagMapKey(row.feature_key, row.set_id), { enabled: Boolean(row.enabled), updated_at: row.updated_at });
      }
      mySetIds.clear();
      for (const row of (memberships.error ? [] : memberships.data || [])) mySetIds.add(row.set_id);
      curatedLinks = links.error ? [] : (links.data || []);
      adminControlsLoaded = true;
    } catch (error) {
      adminControlsLoaded = false;
      adminControlsError = error && error.message ? error.message : "The feature controls are unavailable.";
      featureFlags.clear();
      featureOverrides.clear();
      setFlags.clear();
      mySetIds.clear();
      userSets = [];
      curatedLinks = [];
    }
    const styleFlag = STYLE_FEATURE_FLAGS[state.trainingStyle];
    if (styleFlag && !featureEnabled(styleFlag)) {
      state.trainingStyle = "strength";
      saveState();
    }
    applyFeatureGating();
    renderAdmin();
    renderAll();
  }

  function applyFeatureGating() {
    const libraryVisible = featureEnabled("exercise-library");
    const feedbackVisible = featureEnabled("feedback-board");
    document.querySelectorAll('[data-view="library"]').forEach((button) => { button.hidden = !libraryVisible; });
    document.querySelectorAll('[data-view="feedback"]').forEach((button) => { button.hidden = !feedbackVisible; });
    const adminButton = document.getElementById("admin-nav-link");
    if (adminButton) adminButton.hidden = !isFeedbackAdmin();
    for (const button of document.querySelectorAll("[data-training-style]")) {
      const flag = STYLE_FEATURE_FLAGS[button.dataset.trainingStyle];
      if (flag) button.hidden = !featureEnabled(flag);
    }
    const goalsVisible = featureEnabled("goals-focus");
    const goalsCard = document.querySelector(".goals-card");
    if (goalsCard) goalsCard.hidden = !goalsVisible;
    const weatherCard = document.getElementById("weather-card");
    if (weatherCard) weatherCard.hidden = !featureEnabled("weather-widget");
    const themeSelect = document.getElementById("app-theme");
    const themeLabel = document.querySelector('label[for="app-theme"]');
    const themesVisible = featureEnabled("themes");
    if (themeSelect) themeSelect.hidden = !themesVisible;
    if (themeLabel) themeLabel.hidden = !themesVisible;
    const activeView = document.querySelector(".view.active");
    if (activeView && activeView.id === "library-view" && !libraryVisible) showView("dashboard");
    else if (activeView && activeView.id === "feedback-view" && !feedbackVisible) showView("dashboard");
    // Unified plan: fold the weekly-target controls into the Plan Ahead card
    // and retire the separate schedule list; restoring moves them back.
    const unifiedPlan = featureEnabled("unified-plan");
    const planControls = document.querySelector(".plan-controls");
    const planSlot = document.getElementById("plan-controls-slot");
    if (planControls && planSlot) {
      if (unifiedPlan) {
        if (planControls.parentElement !== planSlot) planSlot.append(planControls);
        planSlot.hidden = false;
      } else if (planControls.parentElement === planSlot) {
        const planLayout = document.querySelector(".plan-layout");
        if (planLayout) planLayout.before(planControls);
        planSlot.hidden = true;
      }
    }
    const scheduleList = document.getElementById("schedule-list");
    if (scheduleList) scheduleList.hidden = unifiedPlan;
    const sessionNameConfig = document.getElementById("session-name-config");
    if (sessionNameConfig) sessionNameConfig.hidden = !featureEnabled("session-names");
  }

  async function runAdminAction(action) {
    if (!adminRepository || !isFeedbackAdmin()) return;
    try {
      const result = await action();
      if (result && result.error) throw result.error;
      await loadAdminControls(true);
      showToast("Administrator settings saved.");
    } catch (error) {
      showToast(error && error.message ? error.message : "That change could not be saved.");
    }
  }

  function adminFeatureState() {
    const known = new Set(ADMIN_FEATURE_DEFAULTS.map((entry) => entry.key));
    const rows = ADMIN_FEATURE_DEFAULTS.map((entry) => ({
      ...entry,
      enabled: featureFlags.has(entry.key) ? featureFlags.get(entry.key).enabled === true : true,
    }));
    for (const [key, flag] of featureFlags) {
      if (!known.has(key)) rows.push({ key, label: key, description: "", offNote: "", group: "Other", enabled: flag.enabled === true });
    }
    return rows;
  }

  function userSetName(setId) {
    const set = userSets.find((entry) => entry.id === setId);
    return set ? set.name : null;
  }

  function adminRecentChanges() {
    const entries = [];
    for (const [key, flag] of featureFlags) {
      entries.push({ at: flag.updated_at, text: `${key}`, scope: "Everyone", enabled: flag.enabled === true });
    }
    for (const [id, override] of featureOverrides) {
      const separator = id.lastIndexOf("|");
      const key = id.slice(0, separator);
      const userId = id.slice(separator + 1);
      const member = overrideEmails.get(id) || `member ${userId.slice(0, 8)}…`;
      entries.push({ at: override.updated_at, text: key, scope: member, enabled: override.enabled === true });
    }
    for (const [mapKey, entry] of setFlags) {
      const separator = mapKey.lastIndexOf("|");
      const key = mapKey.slice(0, separator);
      const setId = mapKey.slice(separator + 1);
      entries.push({ at: entry.updated_at, text: key, scope: userSetName(setId) || "a user set", enabled: entry.enabled === true });
    }
    return entries
      .filter((entry) => entry.at)
      .sort((a, b) => String(b.at).localeCompare(String(a.at)))
      .slice(0, 8)
      .map((entry) => `<div class="admin-flag-row"><div><strong>${esc(entry.text)}</strong> → ${entry.enabled ? "on" : "off"}<br><small>for ${esc(entry.scope)} · ${esc(formatTimestamp(entry.at))}</small></div></div>`)
      .join("") || "<p class=\"admin-help\">No changes recorded yet.</p>";
  }

  function adminFlagGroups() {
    const rows = adminFeatureState();
    const groups = [...ADMIN_FEATURE_GROUPS];
    for (const row of rows) if (!groups.includes(row.group)) groups.push(row.group);
    return groups.map((group) => ({ group, rows: rows.filter((row) => row.group === group) })).filter((entry) => entry.rows.length);
  }

  /* Recent Pages deploy runs, read from the public GitHub Actions API so the
     admin console shows real workflow activity instead of a static list. */
  let deployRuns = null;
  let deployRunsError = "";

  function deployRunStatusLabel(run) {
    if (run.status === "in_progress" || run.status === "queued" || run.status === "waiting") return `${run.status}…`;
    return run.conclusion || run.status;
  }

  async function loadDeployRuns(force = false) {
    if (!force && deployRuns) return;
    try {
      const response = await fetch("https://api.github.com/repos/hassank2468/exercise-gym/actions/runs?per_page=6", { headers: { Accept: "application/vnd.github+json" } });
      if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
      const data = await response.json();
      deployRuns = Array.isArray(data.workflow_runs) ? data.workflow_runs.slice(0, 6) : [];
      deployRunsError = "";
    } catch (error) {
      deployRunsError = error && error.message ? error.message : "The deploy history could not be loaded.";
      deployRuns = null;
    }
    renderAdmin();
  }

  function rollbackDiffMarkup(targetVersion) {
    const targetIndex = RELEASE_HISTORY.findIndex((release) => release.version === targetVersion);
    if (targetIndex < 0) return "<p class=\"admin-help\">Select a release to review what would change.</p>";
    if (targetIndex === 0) return `<p class="admin-help">v${esc(targetVersion)} is the live version — nothing would change.</p>`;
    const losing = RELEASE_HISTORY.slice(0, targetIndex);
    const items = losing.map((release) => `<li><strong>v${esc(release.version)}</strong> · ${esc(release.title)}<ul>${release.changes.map((change) => `<li>${esc(change)}</li>`).join("")}</ul></li>`).join("");
    return `<p class="admin-help">Re-installing v${esc(targetVersion)} would remove ${losing.length} release${losing.length === 1 ? "" : "s"} from the live app:</p>
      <ul class="admin-lost-list">${items}</ul>
      <p class="admin-help">Member progress, feedback and plans are stored in the database and are untouched by a rollback.</p>`;
  }

  const adminAudience = new Map();
  const adminSetMembersOpen = new Set();

  function adminSectionMarkup(eyebrow, title, body, open = false) {
    return `<details class="card admin-section admin-details"${open ? " open" : ""}>
      <summary><span class="admin-summary-inner"><span class="eyebrow">${esc(eyebrow)}</span><strong>${esc(title)}</strong></span></summary>
      <div class="admin-section-body">${body}</div>
    </details>`;
  }

  function adminFlagCardMarkup(entry) {
    const audience = adminAudience.get(entry.key) || "everyone";
    const audienceOptions = [
      `<option value="everyone"${audience === "everyone" ? " selected" : ""}>Everyone</option>`,
      ...userSets.map((set) => `<option value="set:${esc(set.id)}"${audience === `set:${set.id}` ? " selected" : ""}>${esc(set.name)}</option>`),
      `<option value="members"${audience === "members" ? " selected" : ""}>Specific members…</option>`,
    ].join("");
    let controlMarkup = "";
    let hint = "";
    if (audience === "everyone") {
      controlMarkup = `<button class="button ${entry.enabled ? "button-dark" : "button-outline"}" type="button" data-admin-flag-toggle="${esc(entry.key)}" aria-pressed="${entry.enabled}">${entry.enabled ? "Enabled" : "Disabled"}</button>`;
      hint = "Applies to everyone";
    } else if (audience.startsWith("set:")) {
      const setId = audience.slice(4);
      const setName = userSetName(setId) || "this set";
      const setSetting = setFlags.get(setFlagMapKey(entry.key, setId));
      const effective = setSetting ? setSetting.enabled === true : entry.enabled;
      controlMarkup = `<div class="admin-row-actions"><button class="button ${effective ? "button-dark" : "button-outline"}" type="button" data-admin-set-flag-toggle="${esc(entry.key)}|${esc(setId)}" aria-pressed="${effective}">${effective ? "Enabled" : "Disabled"}</button>${setSetting ? `<button class="text-button" type="button" data-admin-set-flag-clear="${esc(entry.key)}|${esc(setId)}">Back to Everyone</button>` : ""}</div>`;
      hint = setSetting ? `${setName} has its own setting` : `${setName} currently follows Everyone`;
    } else {
      const memberCount = [...featureOverrides.keys()].filter((id) => id.startsWith(`${entry.key}|`)).length;
      controlMarkup = `<span class="admin-pill">${memberCount ? `${memberCount} member setting${memberCount === 1 ? "" : "s"}` : "No member settings"}</span>`;
      hint = "Choose settings for individual members below";
    }
    const memberRows = [...featureOverrides.entries()]
      .filter(([id]) => id.startsWith(`${entry.key}|`))
      .map(([id, override]) => {
        const separator = id.lastIndexOf("|");
        const userId = id.slice(separator + 1);
        const member = overrideEmails.get(id) || `member ${userId.slice(0, 8)}…`;
        return `<div class="admin-flag-row"><div><strong>${esc(member)}</strong></div><div class="admin-row-actions"><span class="admin-pill">${override.enabled === true ? "On" : "Off"}</span><button class="text-button" type="button" data-admin-override-delete="${esc(id)}">Remove</button></div></div>`;
      }).join("");
    const membersPanel = audience === "members" ? `
      <div class="admin-member-panel">
        ${memberRows || "<p class=\"admin-help\">This feature follows Everyone for all members. Add a member setting below.</p>"}
        <div class="admin-form admin-form-inline">
          <label>Member email<input type="email" data-admin-member-email="${esc(entry.key)}" placeholder="member@example.com" autocomplete="off"></label>
          <label>Setting<select data-admin-member-enabled="${esc(entry.key)}"><option value="true">Enabled for this member</option><option value="false">Disabled for this member</option></select></label>
          <button class="button button-dark" type="button" data-admin-member-save="${esc(entry.key)}">Save member setting</button>
        </div>
      </div>` : "";
    return `<div class="admin-flag-card">
      <div class="admin-flag-card-main">
        <div><strong>${esc(entry.label)}</strong><br><small>${esc(entry.description || entry.key)}</small>${entry.offNote ? `<small class="admin-flag-off">When off: ${esc(entry.offNote)}</small>` : ""}</div>
        ${controlMarkup}
      </div>
      <div class="admin-flag-card-audience">
        <label>Applies to <select data-admin-flag-audience="${esc(entry.key)}">${audienceOptions}</select></label>
        <small class="admin-help">${esc(hint)}</small>
      </div>
      ${membersPanel}
    </div>`;
  }

  function adminUserSetsMarkup() {
    const setRows = userSets.map((set) => {
      const membersOpen = adminSetMembersOpen.has(set.id);
      const cached = setMembersCache.get(set.id);
      const memberRows = cached === undefined ? "" : cached === null
        ? "<p class=\"admin-help\">Loading members…</p>"
        : cached.length
          ? cached.map((member) => `
            <div class="admin-flag-row">
              <div><strong>${esc(member.member_email)}</strong></div>
              <div class="admin-row-actions">${set.membership_mode === "manual" ? `<button class="text-button" type="button" data-admin-member-remove="${esc(set.id)}|${esc(member.member_id)}">Remove</button>` : "<span class=\"admin-pill\">Automatic</span>"}</div>
            </div>`).join("")
          : "<p class=\"admin-help\">No members yet. Add one by email below.</p>";
      return `<div class="admin-flag-card">
        <div class="admin-flag-card-main">
          <div><strong>${esc(set.name)}</strong><br><small>${esc(set.description || (set.membership_mode === "all_admins" ? "Every administrator joins automatically" : "Members join by email"))}</small></div>
          <div class="admin-row-actions">
            <button class="text-button" type="button" data-admin-set-members="${esc(set.id)}" aria-expanded="${membersOpen}">${membersOpen ? "Hide members" : "Members"}</button>
            <button class="text-button admin-danger" type="button" data-admin-set-delete="${esc(set.id)}" data-confirm="0">Delete set</button>
          </div>
        </div>
        ${membersOpen ? `<div class="admin-member-panel">${memberRows}
          ${set.membership_mode === "manual" ? `<div class="admin-form admin-form-inline">
            <label>Add by email<input type="email" data-admin-add-email="${esc(set.id)}" placeholder="member@example.com" autocomplete="off"></label>
            <button class="button button-dark" type="button" data-admin-member-add="${esc(set.id)}">Add member</button>
          </div>` : ""}
        </div>` : ""}
      </div>`;
    }).join("");
    return `${setRows || "<p class=\"admin-help\">No user sets yet. Create one below.</p>"}
      <div class="admin-form">
        <label>Set name<input id="admin-set-name" type="text" maxlength="60" placeholder="Pilot users" autocomplete="off"></label>
        <label>Description<input id="admin-set-description" type="text" maxlength="200" placeholder="Members testing new features first" autocomplete="off"></label>
        <button class="button button-dark" type="button" id="admin-set-save">Create user set</button>
      </div>`;
  }

  function renderAdmin() {
    const content = document.getElementById("admin-content");
    const connection = document.getElementById("admin-connection");
    if (!content) return;
    if (!isFeedbackAdmin()) {
      if (connection) connection.textContent = "";
      content.innerHTML = `<article class="card admin-section"><h2>Administrators only</h2><p>These tools appear for administrator accounts. Nothing on this page changes for members.</p></article>`;
      return;
    }
    if (connection) {
      connection.classList.toggle("admin-connection-error", Boolean(adminControlsError));
      connection.textContent = adminControlsError
        ? `Feature controls are not connected yet (${adminControlsError}). Everything stays enabled meanwhile — apply the admin_feature_controls migration, then refresh.`
        : adminControlsLoaded ? "Connected to the feature controls database." : "Checking feature controls…";
    }
    const flagCards = adminFlagGroups().map(({ group, rows }) => `
      <p class="eyebrow admin-flag-group">${esc(group)}</p>
      <div class="admin-rows">${rows.map(adminFlagCardMarkup).join("")}</div>`).join("");
    const recentChanges = adminRecentChanges();
    const setsMarkup = adminUserSetsMarkup();
    const administrationMarkup = `
      <p class="admin-help">Administrators are configured in the database, not in the app. To add or remove one, run this SQL in the Supabase SQL editor with the member's email:</p>
      <pre class="admin-sql"><code>update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"feedback_admin": true}'::jsonb
where email = 'member@example.com';</code></pre>
      <p class="admin-help">Use <code>false</code> instead of <code>true</code> to remove admin access. The member must sign out and sign back in for the change to take effect. User IDs and emails are listed under Supabase → Authentication → Users.</p>`;
    const linkRows = curatedLinks.map((link) => `
      <div class="admin-flag-row">
        <div><strong>${esc(link.label || link.url)}</strong><br><small>${esc(link.section)} · <a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer">open link ↗</a></small></div>
        <button class="text-button" type="button" data-admin-link-delete="${esc(link.id)}">Remove</button>
      </div>`).join("");
    const linkForm = `
      <div class="admin-form">
        <label>Section<input id="admin-link-section" type="text" placeholder="exercise:lat-pulldown" autocomplete="off"></label>
        <label>YouTube URL<input id="admin-link-url" type="url" placeholder="https://www.youtube.com/watch?v=…" autocomplete="off"></label>
        <label>Label<input id="admin-link-label" type="text" maxlength="120" placeholder="Instructor demo — lat pulldown" autocomplete="off"></label>
        <label>Sort order<input id="admin-link-sort" type="number" min="0" max="999" value="0"></label>
        <button class="button button-dark" type="button" id="admin-link-save">Add link</button>
      </div>`;
    const deployRunRows = deployRuns && deployRuns.length
      ? deployRuns.map((run) => `
        <div class="admin-flag-row">
          <div><strong>${esc(run.name || "Deploy")}</strong> · <code>${esc(String(run.head_sha || "").slice(0, 7))}</code><br><small>${esc(deployRunStatusLabel(run))} · ${esc(formatTimestamp(run.created_at))} · <a href="${esc(run.html_url)}" target="_blank" rel="noopener noreferrer">view run ↗</a></small></div>
          <span class="admin-pill">${esc(deployRunStatusLabel(run))}</span>
        </div>`).join("")
      : `<p class="admin-help">${esc(deployRunsError ? `Deploy history could not be loaded (${deployRunsError}).` : "Loading recent deploy runs…")}</p>`;
    const rollbackOptions = RELEASE_HISTORY.map((release, index) => `<option value="${esc(release.version)}"${index === 0 ? " selected" : ""}>v${esc(release.version)} — ${esc(release.title)}${index === 0 ? " (live)" : ""}</option>`).join("");
    const releasesMarkup = `
      <div class="admin-subheading"><strong>Recent deploys</strong><button class="button button-outline" type="button" data-admin-refresh-deploys>Refresh</button></div>
      <div class="admin-rows">${deployRunRows}</div>
      <p class="eyebrow admin-flag-group">ROLLBACK</p>
      <ol class="admin-steps">
        <li>Choose the version to go back to with the selector below.</li>
        <li>Review the changes you would lose — nothing is deployed until you run the workflow.</li>
        <li>Open the <a href="https://github.com/hassank2468/exercise-gym/actions/workflows/rollback-pages.yml" target="_blank" rel="noopener noreferrer"><strong>Roll back Pages deploy</strong> workflow ↗</a>.</li>
        <li>Click <strong>Run workflow</strong> and enter the release tag (for example <code>v1.30</code>), branch or commit SHA as the ref.</li>
        <li>The chosen version is live in about two minutes with no downtime; refresh the app to confirm.</li>
      </ol>
      <div class="admin-form admin-rollback-form">
        <label>Roll back to<select id="admin-rollback-target">${rollbackOptions}</select></label>
      </div>
      <div class="admin-rows" id="admin-rollback-diff">${rollbackDiffMarkup(RELEASE_HISTORY[0].version)}</div>`;
    content.innerHTML = [
      adminSectionMarkup("FEATURE FLAGS", "What every member sees", `
        <p class="admin-help">Switch a feature off for everyone, for a user set, or for specific members. Turning a feature off never deletes member data. Resolution order: a member's own setting wins, then the most recent user-set setting, then Everyone.</p>
        ${flagCards}
        <p class="eyebrow admin-flag-group">RECENT CHANGES</p>
        <div class="admin-rows">${recentChanges}</div>`, true),
      adminSectionMarkup("USER SETS", "Groups of members", `
        <p class="admin-help">User sets group members so one switch can apply to a pilot group, a club, or everyone who administers the app. Feature cards above can target any set.</p>
        <div class="admin-rows">${setsMarkup}</div>`),
      adminSectionMarkup("ADMINISTRATION", "Adding administrators", administrationMarkup),
      adminSectionMarkup("CURATED LINKS", "Curated demonstrations", `
        <p class="admin-help">Replace the generic YouTube search on an exercise card with a link you have checked. Use the section <code>exercise:&lt;id&gt;</code>, for example <code>exercise:lat-pulldown</code>, to target one exercise.</p>
        ${linkForm}
        <div class="admin-rows">${linkRows || "<p>No curated links yet.</p>"}</div>`),
      adminSectionMarkup("RELEASES & ROLLBACK", "Versions, deploys and re-installs", releasesMarkup),
    ].join("");
    const rollbackSelect = document.getElementById("admin-rollback-target");
    if (rollbackSelect) {
      rollbackSelect.addEventListener("change", () => {
        const diff = document.getElementById("admin-rollback-diff");
        if (diff) diff.innerHTML = rollbackDiffMarkup(rollbackSelect.value);
      });
    }
    content.querySelectorAll("[data-admin-flag-audience]").forEach((select) => {
      select.addEventListener("change", () => {
        adminAudience.set(select.dataset.adminFlagAudience, select.value);
        renderAdmin();
      });
    });
  }

  function renderReleaseNotes() {
    const versionLabel = `v${APP_VERSION}`;
    document.getElementById("app-version-visible").textContent = versionLabel;
    document.getElementById("app-version-menu").textContent = versionLabel;
    document.getElementById("app-version-dialog").textContent = versionLabel;
    document.getElementById("show-release-notes-visible").setAttribute("aria-label", `View version history for current version ${versionLabel}`);
    document.getElementById("release-timezone-note").textContent = `Times are shown in ${getUserTimeZone()}; milestones are stored in UTC.`;
    document.getElementById("release-history").innerHTML = RELEASE_HISTORY.map((release) => `
      <article class="release-entry">
        <div class="release-entry-heading"><strong>v${esc(release.version)}</strong><time datetime="${esc(release.recordedAt)}" title="Displayed in ${esc(getUserTimeZone())}">${esc(formatTimestamp(release.recordedAt))}</time></div>
        <h3>${esc(release.title)}</h3>
        <ul>${release.changes.map((change) => `<li>${esc(change)}</li>`).join("")}</ul>
      </article>
    `).join("");
  }

  function reviewHint(statusValue) {
    if (statusValue === "accepted") return `Tip: name the release it is accepted into, e.g. “Accepted in v${APP_VERSION}”.`;
    if (statusValue === "deployed") return `Tip: name the release it shipped in, e.g. “Deployed in v${APP_VERSION}”.`;
    if (statusValue === "cancelled") return "Tip: briefly explain why this is not accepted so the member understands.";
    return "Optional note visible to signed-in members.";
  }

  function reviewPlaceholder(statusValue) {
    if (statusValue === "accepted" || statusValue === "deployed") return `e.g. Accepted in v${APP_VERSION} — thank you!`;
    if (statusValue === "cancelled") return "e.g. Not accepted: this would make routines harder for beginners.";
    return "Share a progress note or response…";
  }

  function renderFeedback() {
    const list = document.getElementById("feedback-list");
    const statusMessage = document.getElementById("feedback-status-message");
    const countMessage = document.getElementById("feedback-count");
    const loadMore = document.getElementById("feedback-load-more");
    const refresh = document.getElementById("refresh-feedback");
    const guestNotice = document.getElementById("feedback-guest-note");
    const feedbackLayout = document.querySelector(".feedback-layout");
    const isGuest = isGuestUser();
    guestNotice.hidden = !isGuest;
    feedbackLayout.hidden = isGuest;
    if (isGuest) return;
    list.setAttribute("aria-busy", String(feedbackLoading));
    statusMessage.textContent = feedbackError || (feedbackLoading ? "Loading the community board…" : "");
    statusMessage.classList.toggle("feedback-error", Boolean(feedbackError));
    refresh.disabled = feedbackLoading;
    loadMore.hidden = !feedbackHasMore;
    loadMore.disabled = feedbackLoading;
    const statusFilter = document.getElementById("feedback-status-filter").value;
    const categoryFilter = document.getElementById("feedback-category-filter").value;
    const selectedStatus = FEEDBACK_STATUSES.find(({ value }) => value === statusFilter);
    const selectedCategory = FEEDBACK_CATEGORIES[categoryFilter];
    const filterDescription = [
      statusFilter === "all" ? "" : selectedStatus?.label.toLowerCase(),
      categoryFilter === "all" ? "" : selectedCategory?.toLowerCase()
    ].filter(Boolean).join(" · ");
    const loadedEnd = Math.min(feedbackItems.length, feedbackTotal);
    countMessage.textContent = feedbackLoading
      ? feedbackItems.length ? "Updating feedback…" : "Loading feedback count…"
      : `Showing ${feedbackItems.length ? `1–${loadedEnd}` : "0"} of ${feedbackTotal} ${filterDescription ? `${filterDescription} ` : ""}feedback ${feedbackTotal === 1 ? "item" : "items"}`;
    loadMore.textContent = `Load more · ${feedbackItems.length} of ${feedbackTotal}`;

    if (!feedbackItems.length) {
      list.innerHTML = feedbackLoading || feedbackError
        ? ""
        : `<div class="card feedback-empty"><strong>${filterDescription ? "No feedback matches these filters." : "No feedback yet."}</strong><p>${filterDescription ? "Try changing the status or type filters." : "Be the first to share an idea or something that could work better."}</p></div>`;
      return;
    }

    const owner = isFeedbackAdmin();
    list.innerHTML = feedbackItems.map((item) => {
      const status = FEEDBACK_STATUSES.find((entry) => entry.value === item.status) || FEEDBACK_STATUSES[0];
      const category = FEEDBACK_CATEGORIES[item.category] || FEEDBACK_CATEGORIES.other;
      const ownerResponse = typeof item.owner_response === "string" ? item.owner_response : "";
      const ownerReview = owner
        ? `<div class="feedback-review"><label class="field-label">App owner review
              <select class="feedback-review-status" aria-label="Status for ${esc(item.title)}">${FEEDBACK_STATUSES.map((entry) => `<option value="${entry.value}"${entry.value === status.value ? " selected" : ""}>${entry.label}</option>`).join("")}</select>
            </label>
            <p class="feedback-review-hint" data-review-hint>${esc(reviewHint(status.value))}</p>
            <label class="field-label">Owner update <span>Visible to signed-in members</span>
              <textarea class="feedback-review-response" maxlength="2000" rows="3" placeholder="${esc(reviewPlaceholder(status.value))}">${esc(ownerResponse)}</textarea>
            </label>
            <button class="button button-outline feedback-review-save" data-save-feedback-review>Save owner review</button>
          </div>`
        : ownerResponse
          ? `<div class="feedback-owner-response"><strong>App owner update</strong><p>${esc(ownerResponse)}</p></div>`
          : "";
      const location = typeof item.location === "string" && item.location.trim()
        ? `<span class="feedback-location">${esc(item.location)}</span>`
        : "";
      return `<article class="card feedback-item" data-feedback-id="${esc(item.id)}">
        <details class="feedback-item-details">
          <summary class="feedback-item-summary">
            <div class="feedback-item-top"><span class="feedback-category">${esc(category)}</span>${location}<span class="feedback-status status-${esc(status.value)}">${esc(status.label)}</span></div>
            <h3>${esc(item.title)}</h3>
            <p class="feedback-preview">${esc(item.body)}</p>
            <span class="feedback-meta"><span>${item.user_id === currentUser.id ? "Your feedback" : "Community member"}</span><time datetime="${esc(item.created_at)}">${esc(formatDateTime(item.created_at))}</time></span>
          </summary>
          <div class="feedback-expanded-content">
            <p class="feedback-body">${esc(item.body)}</p>
            ${ownerReview}
          </div>
        </details>
      </article>`;
    }).join("");
  }

  async function loadFeedback(reset) {
    if (!feedbackRepository || !currentUser) return;
    if (isGuestUser()) {
      renderFeedback();
      return;
    }
    const userId = currentUser.id;
    const request = ++feedbackRequestGeneration;
    const offset = reset ? 0 : feedbackOffset;
    const statusFilter = document.getElementById("feedback-status-filter").value;
    const categoryFilter = document.getElementById("feedback-category-filter").value;
    if (reset) {
      feedbackItems = [];
      feedbackTotal = 0;
      feedbackOffset = 0;
      feedbackHasMore = false;
    }
    feedbackLoading = true;
    feedbackError = "";
    renderFeedback();
    try {
      const { data, error, count } = await feedbackRepository.list({
        offset,
        pageSize: FEEDBACK_PAGE_SIZE,
        status: statusFilter,
        category: categoryFilter
      });
      if (error) throw error;
      if (request !== feedbackRequestGeneration || currentUser?.id !== userId) return;
      const rows = Array.isArray(data) ? data : [];
      feedbackItems = reset ? rows : feedbackItems.concat(rows);
      feedbackTotal = Number.isInteger(count) ? count : offset + rows.length;
      feedbackOffset = offset + rows.length;
      feedbackHasMore = feedbackOffset < feedbackTotal;
    } catch (error) {
      if (request !== feedbackRequestGeneration || currentUser?.id !== userId) return;
      console.error("Could not load the shared feedback board.", error);
      feedbackError = "Feedback could not load. Check your connection and confirm the feedback migration has been applied.";
    } finally {
      if (request === feedbackRequestGeneration && currentUser?.id === userId) {
        feedbackLoading = false;
        renderFeedback();
      }
    }
  }

  async function submitFeedback(form) {
    if (!feedbackRepository || !currentUser || isGuestUser()) return;
    const submitButton = form.querySelector('button[type="submit"]');
    const submitStatus = document.getElementById("feedback-submit-status");
    const title = document.getElementById("feedback-title").value.trim();
    const category = document.getElementById("feedback-category").value;
    const body = document.getElementById("feedback-body").value.trim();
    const location = formatFeedbackLocation(
      document.getElementById("feedback-section").value,
      document.getElementById("feedback-subsection").value,
      document.getElementById("feedback-element").value
    );
    if (title.length < 4 || body.length < 10) {
      submitStatus.textContent = "Add a short title and at least 10 characters of detail.";
      submitStatus.classList.add("feedback-error");
      return;
    }
    submitButton.disabled = true;
    submitStatus.textContent = "Sending your feedback…";
    submitStatus.classList.remove("feedback-error");
    try {
      const { error } = await feedbackRepository.submit({
        userId: currentUser.id,
        title,
        category,
        body,
        location
      });
      if (error) throw error;
      form.reset();
      syncFeedbackLocationSelects();
      submitStatus.textContent = "Feedback shared with signed-in members. Thank you for helping improve the app.";
      await loadFeedback(true);
    } catch (error) {
      console.error("Could not submit feedback.", error);
      submitStatus.textContent = "Your feedback could not be sent. Check your connection and try again.";
      submitStatus.classList.add("feedback-error");
    } finally {
      submitButton.disabled = false;
    }
  }

  function isGuestUser() {
    return isAnonymousSession(currentUser, currentSession);
  }

  document.getElementById("feedback-list").addEventListener("change", (event) => {
    if (!event.target.classList.contains("feedback-review-status")) return;
    const review = event.target.closest(".feedback-review");
    if (!review) return;
    const hint = review.querySelector("[data-review-hint]");
    const response = review.querySelector(".feedback-review-response");
    if (hint) hint.textContent = reviewHint(event.target.value);
    if (response) response.placeholder = reviewPlaceholder(event.target.value);
  });

  async function saveFeedbackReview(button) {
    if (!feedbackRepository || !currentUser || !isFeedbackAdmin()) return;
    const card = button.closest("[data-feedback-id]");
    if (!card) return;
    const status = card.querySelector(".feedback-review-status").value;
    const ownerResponse = card.querySelector(".feedback-review-response").value.trim();
    if (status === "cancelled" && !ownerResponse) {
      showToast("Add a short reason so the member knows why this wasn't accepted.");
      return;
    }
    button.disabled = true;
    try {
      const { data, error } = await feedbackRepository.updateReview({
        feedbackId: card.dataset.feedbackId,
        status,
        ownerResponse,
        reviewedAt: new Date().toISOString()
      });
      if (error) throw error;
      if (!data) throw new Error("No feedback row was updated; owner access may need a refreshed sign-in.");
      showToast("Owner review saved.");
      await loadFeedback(true);
    } catch (error) {
      console.error("Could not save the owner feedback review.", error);
      showToast("The review could not be saved. Confirm owner access and try again.");
    } finally {
      button.disabled = false;
    }
  }

  function getSchedule() {
    return state.target === 4 ? SCHEDULE_4 : SCHEDULE_3;
  }

  function getSetCount(exercise) {
    return exercise.setCount || 3;
  }

  function getTargetReps(exercise) {
    return Number.parseInt(exercise.repLabel, 10) || 10;
  }

  function renderJointComfortCue() {
    return `<div class="joint-comfort-note"><span aria-hidden="true">◇</span><p><strong>Joint comfort:</strong> ${esc(JOINT_SAFETY_COPY)}</p></div>`;
  }

  function renderProfileSafetyReminder() {
    const under18 = state.age !== null && state.age < 18;
    const hasHealthFlag = state.healthConsiderations.some((id) => id !== "none");
    if (!under18 && !hasHealthFlag) return "";
    const reminders = [];
    if (under18) reminders.push("Involve a parent/guardian and clinician before starting.");
    if (hasHealthFlag) reminders.push("Check with a clinician before starting or changing exercise.");
    return `<div class="session-safety profile-workout-warning" role="note"><span class="safety-icon" aria-hidden="true">!</span><p><strong>Profile safety reminder.</strong> ${reminders.join(" ")} This app does not diagnose or adapt exercises based on your profile.</p></div>`;
  }

  function getTrainingLocation(style?) {
    return (style || state.trainingStyle) === "strength" ? state.trainingLocation : "home";
  }

  function getTrainingStyleLabel(style?, location?) {
    const selectedStyle = style || state.trainingStyle;
    if (selectedStyle === "bodyweight") return "Bodyweight";
    if (selectedStyle === "boxercise") return "Boxercise";
    return (location || state.trainingLocation) === "home" ? "Home strength" : "Gym strength";
  }

  function getCoreExercises(location?, style?) {
    const selectedStyle = style || state.trainingStyle;
    if (selectedStyle === "bodyweight") return BODYWEIGHT_CORE_EXERCISES;
    if (selectedStyle === "boxercise") return BOXERCISE_CORE_EXERCISES;
    return (location || state.trainingLocation) === "home" ? HOME_CORE_EXERCISES : EXERCISES;
  }

  function getAvailableLibraryExercises(location?, style?) {
    const selectedStyle = style || state.trainingStyle;
    if (selectedStyle === "bodyweight") return BODYWEIGHT_LIBRARY_EXERCISES;
    if (selectedStyle === "boxercise") return BOXERCISE_LIBRARY_EXERCISES;
    if ((location || state.trainingLocation) === "home") {
      return [...LIBRARY_EXERCISES.filter((exercise) => exercise.category === "Free weights"), ...BODYWEIGHT_LIBRARY_EXERCISES];
    }
    return LIBRARY_EXERCISES;
  }

  function getCardio(session, location?, style?) {
    const selectedStyle = style || state.trainingStyle;
    if (selectedStyle === "boxercise") {
      return { name: "Easy march in place", duration: "5 minutes", details: "Low impact · no equipment", cue: "March gently in place or take an easy walk. Keep both feet low, move at a conversational pace, and leave the punches for later in the session." };
    }
    if (selectedStyle === "bodyweight") {
      return { name: "Easy walk or march", duration: "5 minutes", details: "Comfortable, conversational pace", cue: "Choose an easy walk or march in place. Start gently and use a pace where you can still talk." };
    }
    if ((location || state.trainingLocation) === "home") {
      return { name: "Easy walk · treadmill optional", duration: "5 minutes", details: "Easy pace · flat if using a treadmill", cue: "Choose an easy walk, walk in place, or use a treadmill if you have one. Start flat and keep a pace where you can still talk." };
    }
    return CARDIO[session];
  }

  function sessionLabel(session) {
    const custom = state.sessionNames && state.sessionNames[session] ? String(state.sessionNames[session]).trim() : "";
    if (custom) return custom;
    if (featureEnabled("session-names")) {
      const cardio = getCardio(session);
      if (cardio && /elliptical/i.test(cardio.name)) return "Elliptical session";
      if (cardio && /treadmill/i.test(cardio.name)) return "Treadmill session";
    }
    return `Session ${session}`;
  }

  function getWorkoutExercises(location?, style?) {
    const selected = new Set(state.addedExerciseIds);
    const excluded = new Set(state.excludedExerciseIds);
    const coreExercises = getCoreExercises(location, style);
    return [...coreExercises.filter((exercise) => !excluded.has(getExerciseTemplateId(exercise))), ...getAvailableLibraryExercises(location, style).filter((exercise) => selected.has(exercise.id))];
  }

  function getExerciseTemplateId(exercise) {
    if (exercise.id) return exercise.id;
    return LIBRARY_CATALOG.find((item) => item.name === exercise.name && item.isCore)?.id || `core-${exercise.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  }

  function getTemplateExerciseCatalog(location, style) {
    return [...getCoreExercises(location, style), ...getAvailableLibraryExercises(location, style)].map((exercise) => ({
      ...exercise,
      templateId: getExerciseTemplateId(exercise)
    }));
  }

  function getExerciseMetrics(exercise) {
    const saved = state.exerciseMetrics[getExerciseTemplateId(exercise)] || {};
    return {
      sets: saved.sets ?? getSetCount(exercise),
      reps: saved.reps ?? getTargetReps(exercise),
      weight: saved.weight ?? "",
      duration: saved.duration ?? "",
      distance: saved.distance ?? "",
      speed: saved.speed ?? "",
      rest: saved.rest ?? ""
    };
  }

  function routineById(id) {
    return state.routineTemplates.find((routine) => routine.id === id);
  }

  function applyRoutineTemplate(routine) {
    if (!routine) return;
    state.target = routine.target;
    state.trainingLocation = routine.location;
    state.trainingStyle = routine.trainingStyle;
    const catalog = getTemplateExerciseCatalog(routine.location, routine.trainingStyle);
    const allowed = new Set(catalog.map((exercise) => exercise.templateId));
    const chosen = new Set(routine.exerciseIds.filter((id) => allowed.has(id)));
    const coreIds = new Set(getCoreExercises(routine.location, routine.trainingStyle).map(getExerciseTemplateId));
    state.excludedExerciseIds = [...coreIds].filter((id) => !chosen.has(id));
    state.addedExerciseIds = [...chosen].filter((id) => !coreIds.has(id) && ALL_LIBRARY_EXERCISES.some((exercise) => exercise.id === id));
    state.exerciseMetrics = sanitizeExerciseMetrics(routine.exerciseMetrics);
    state.activeRoutineId = routine.id;
    selectedPlanDay = getSchedule()[0];
    saveState();
    renderAll();
    showToast(`"${routine.name}" is ready to use.`);
  }

  /* Every muscle an exercise can train: its primary group plus the targets of
     each documented grip/technique variation. */
  function exerciseMuscleTargets(exercise) {
    const variationTargets = (exercise.variations || []).flatMap((variation) => variation.targets || []);
    return [...new Set([exercise.muscleGroup, ...variationTargets].filter(Boolean))];
  }

  function exerciseMuscleLabels(exercise) {
    return [...new Set(exerciseMuscleTargets(exercise).map(muscleGroupLabel))];
  }

  function exerciseMatchesMuscleFilter(exercise, filter) {
    if (!filter || filter === "all") return true;
    return exerciseMuscleTargets(exercise).some((target) => muscleGroupBelongsTo(target, filter));
  }

  function renderVideoSearchLink(exercise) {
    if (!featureEnabled("youtube-demos")) return "";
    const curated = curatedLinkFor(exercise);
    if (curated) {
      const label = curated.label ? curated.label : `Watch a demonstration of ${exercise.name}`;
      return `<a class="video-search-link curated-video-link" href="${esc(curated.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(label)} — curated by the Exercise App team">▶ ${esc(label)} <span aria-hidden="true">↗</span></a>`;
    }
    const searchLevel = videoExperienceLevel === "experienced" ? "advanced" : videoExperienceLevel;
    const levelLabel = videoExperienceLevel.charAt(0).toUpperCase() + videoExperienceLevel.slice(1);
    const focus = exerciseMuscleLabels(exercise).slice(0, 2).join(" ").toLowerCase();
    const focusQuery = focus ? ` ${focus}` : "";
    const query = encodeURIComponent(`${exercise.name}${focusQuery} exercise demonstration ${searchLevel} proper form`);
    const ariaFocus = focus ? ` focusing on ${esc(focus)}` : "";
    return `<a class="video-search-link" href="https://www.youtube.com/results?search_query=${query}" target="_blank" rel="noopener noreferrer" aria-label="Search YouTube for a ${esc(levelLabel.toLowerCase())}-level demonstration of ${esc(exercise.name)}${ariaFocus}">Find a ${esc(levelLabel.toLowerCase())} demo on YouTube <span aria-hidden="true">↗</span></a>`;
  }

  function renderVariationList(exercise) {
    const variations = exercise.variations || [];
    if (!variations.length) return "";
    const items = variations.map((variation) => {
      const targets = (variation.targets || []).map(muscleGroupLabel).join(" & ");
      const works = targets ? ` — works ${esc(targets)}` : "";
      const note = variation.note ? `. ${esc(variation.note)}` : "";
      return `<li><strong>${esc(variation.option)}</strong>${works}${note}</li>`;
    }).join("");
    return `<div class="variation-list"><p class="eyebrow">GRIP &amp; TECHNIQUE OPTIONS</p><p class="variation-help">The same machine or weight can train different muscles. Change grip or foot placement only when it is designed for the option, and ask an instructor to check your form.</p><ul class="variation-options">${items}</ul></div>`;
  }

  function renderGripReminder(exercise) {
    const usesResistanceEquipment = exercise.category === "Machines" || exercise.category === "Free weights" || exercise.machine === "Strength";
    if (!usesResistanceEquipment) return "";
    return `<p class="grip-reminder"><strong>Hands &amp; grip:</strong> Keep wrists straight and use the handle position shown for this exercise. If the machine offers inner, centre, and outer grips, change position only when it is designed for those options and an instructor has checked your form. There is no universal grip sequence for extra benefit.</p>`;
  }

  function applyLibrarySearch() {
    const cards = [...document.querySelectorAll(".library-card")];
    const guide = document.getElementById("bodyweight-video-guide");
    const searchTerm = librarySearch.trim().toLocaleLowerCase();
    const showGuide = Boolean(guide && libraryFilter === "Bodyweight" && guide.dataset.search.includes(searchTerm));
    if (guide) guide.hidden = !showGuide || !featureEnabled("featured-videos");
    let visible = 0;
    cards.forEach((card) => {
      const muscles = (card.dataset.muscles || card.dataset.musclegroup || "").split(" ").filter(Boolean);
      const matches = (libraryFilter === "all" || card.dataset.category === libraryFilter) &&
        (libraryMuscleFilter === "all" || muscles.some((muscle) => muscleGroupBelongsTo(muscle, libraryMuscleFilter))) &&
        card.dataset.search.includes(searchTerm);
      card.hidden = !matches;
      if (matches) visible += 1;
    });
    document.getElementById("library-empty").hidden = visible > 0 || showGuide;
    document.getElementById("library-result-count").textContent = `${visible} ${visible === 1 ? "movement" : "movements"}${showGuide ? " · 1 featured video" : ""}`;
  }

  function renderLibrary() {
    const search = document.getElementById("library-search");
    if (!search) return;
    search.value = librarySearch;
    document.getElementById("video-level-filter").value = videoExperienceLevel;
    const availableExercises = LIBRARY_CATALOG;
    const availableToAdd = new Set(getAvailableLibraryExercises().map((exercise) => exercise.id));
    const availableCategories = new Set(availableExercises.map((exercise) => exercise.category));
    if (libraryFilter !== "all" && !availableCategories.has(libraryFilter)) libraryFilter = "all";
    document.querySelectorAll("[data-library-filter]").forEach((button) => {
      const selected = button.dataset.libraryFilter === libraryFilter;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
      button.hidden = button.dataset.libraryFilter !== "all" && !availableCategories.has(button.dataset.libraryFilter);
    });
    const availableMainGroups = MAIN_MUSCLE_GROUPS.filter((mainGroup) =>
      availableExercises.some((exercise) => muscleGroupBelongsTo(exercise.muscleGroup, mainGroup))
    );
    const isAvailableSubset = (subset) => availableExercises.some((exercise) => exercise.muscleGroup === subset);
    if (libraryMuscleFilter !== "all" && !availableMainGroups.includes(libraryMuscleFilter) && !isAvailableSubset(libraryMuscleFilter)) {
      libraryMuscleFilter = "all";
    }
    const muscleContainer = document.querySelector('[aria-label="Filter exercises by muscle group"]');
    if (muscleContainer) {
      const partButtons = ['all', ...availableMainGroups].map((part) => {
        const label = part === 'all' ? 'All muscle groups' : part;
        return `<button data-library-muscle="${esc(part)}" aria-pressed="${libraryMuscleFilter === part}">${esc(label)}</button>`;
      }).join("");
      const activePart = MUSCLE_GROUPS[libraryMuscleFilter]
        ? libraryMuscleFilter
        : MAIN_MUSCLE_GROUPS.find((part) => MUSCLE_GROUPS[part].includes(libraryMuscleFilter)) || "";
      const availableSubsets = activePart ? MUSCLE_GROUPS[activePart].filter(isAvailableSubset) : [];
      const subsetRow = availableSubsets.length > 1
        ? `<div class="library-subset-filters" role="group" aria-label="Narrow ${esc(activePart)} exercises by muscle">` +
          availableSubsets.map((subset) => `<button data-library-muscle="${esc(subset)}" aria-pressed="${libraryMuscleFilter === subset}">${esc(MUSCLE_GROUP_LABELS[subset] || subset)}</button>`).join("") +
          `</div>`
        : "";
      muscleContainer.innerHTML = partButtons + subsetRow;
      muscleContainer.querySelectorAll("button").forEach((button) => {
        const selected = button.dataset.libraryMuscle === libraryMuscleFilter;
        button.classList.toggle("selected", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
    }
    const selected = new Set(state.addedExerciseIds);
    const suggested = new Set(getSuggestedOptionalAddOns(state.experienceLevel, state.trainingLocation, state.trainingStyle));
    const activeCount = availableToAdd.size ? [...availableToAdd].filter((id) => selected.has(id)).length : 0;
    const planLabel = getTrainingStyleLabel();
    document.getElementById("selected-exercise-count").textContent = activeCount
      ? `${activeCount} optional ${activeCount === 1 ? "movement" : "movements"} in your ${planLabel} plan`
      : `No optional movements in your ${planLabel} plan`;
    const libraryErrors = [];
    const libraryCards = availableExercises.map((exercise, index) => {
      try {
        const isAdded = availableToAdd.has(exercise.id) && selected.has(exercise.id);
      const included = Boolean(exercise.isCore && (
        exercise.planStyle === state.trainingStyle &&
        (!exercise.requiredLocation || exercise.requiredLocation === state.trainingLocation) ||
        exercise.includedInHomeStrength && state.trainingStyle === "strength" && state.trainingLocation === "home"
      ));
      const switchPlan = exercise.planStyle === "boxercise" || exercise.category === "Boxercise"
        ? { value: "boxercise", label: "See Boxercise plan" }
        : exercise.planStyle === "bodyweight" || exercise.category === "Bodyweight"
          ? { value: "bodyweight", label: "See Bodyweight plan" }
          : exercise.requiredLocation === "gym" || exercise.category === "Machines"
            ? { value: "strength-gym", label: "See Gym strength plan" }
            : { value: "strength", label: "Choose a strength plan" };
      const action = included
        ? '<button class="button button-added library-add-button" disabled>Included in this routine <span aria-hidden="true">✓</span></button>'
        : availableToAdd.has(exercise.id)
          ? `<button class="button ${isAdded ? "button-added" : "button-dark"} library-add-button" data-toggle-exercise="${esc(exercise.id)}" aria-pressed="${isAdded}">${isAdded ? "Added to my plan" : "Add to my plan"} <span aria-hidden="true">${isAdded ? "✓" : "+"}</span></button>`
          : `<button class="button button-outline library-add-button" data-library-plan="${switchPlan.value}">${switchPlan.label} <span aria-hidden="true">→</span></button>`;
      const variationText = (exercise.variations || []).map((variation) => `${variation.option} ${(variation.targets || []).map(muscleGroupLabel).join(" ")} ${variation.note || ""}`).join(" ");
      const searchText = `${exercise.name} ${exercise.category} ${exercise.machine} ${exercise.muscleGroup || ""} ${exerciseMuscleLabels(exercise).join(" ")} ${variationText} ${exercise.cues.join(" ")}`.toLocaleLowerCase();
      const allMuscles = exerciseMuscleTargets(exercise).join(" ");
      const muscleBadge = exercise.muscleGroup ? `<span class="muscle-target-badge">Focus: ${esc(exerciseMuscleLabels(exercise).join(" · "))}</span>` : "";
      return `<article class="card library-card" data-category="${esc(exercise.category)}" data-musclegroup="${esc(exercise.muscleGroup || "")}" data-muscles="${esc(allMuscles)}" data-search="${esc(searchText)}">
        <div class="library-card-heading"><div><span class="library-category">${esc(exercise.category)}</span>${exercise.isCore ? '<span class="core-badge">Core machine</span>' : ""}${suggested.has(exercise.id) ? '<span class="suggested">Suggested</span>' : ""}<h2>${esc(exercise.name)}</h2>${muscleBadge}</div><span class="library-prescription">${getSetCount(exercise)} × ${esc(exercise.repLabel)}</span></div>
        <div class="exercise-demo library-demo">${gatedExerciseDemo(exercise.demo, exercise.muscleGroup)}<span class="demo-caption">START · MOVE · RETURN SLOWLY</span></div>
        ${renderJointComfortCue()}
        <p class="library-equipment">${esc(exercise.machine)}</p>
        <p class="library-load${exercise.warning ? " warning" : ""}">${esc(exercise.load)}</p>
        <details class="library-instructions"><summary>Setup &amp; form cues</summary><ul class="cue-list">${exercise.cues.map((cue) => `<li>${esc(cue)}</li>`).join("")}</ul><p class="breath-tip"><strong>Breathing:</strong> ${esc(exercise.breath)}</p>${renderGripReminder(exercise)}${renderVariationList(exercise)}</details>
        ${renderVideoSearchLink(exercise)}
        ${action}
      </article>`;
      } catch (cardError) {
        libraryErrors.push({ index, name: exercise.name, error: String(cardError && cardError.message ? cardError.message : cardError) });
        return `<article class="library-card library-card-error"><p>${esc(String(exercise.name || "Exercise"))} could not be displayed.</p></article>`;
      }
    }).join("");
    if (libraryErrors.length === availableExercises.length) {
      console.error("All exercise library cards failed to build", libraryErrors);
      document.getElementById("library-grid").innerHTML = `<p class="library-empty-message">The exercise library could not be displayed. Please refresh the page; if it keeps happening, send feedback from the menu so we can fix it.</p>`;
    } else {
      if (libraryErrors.length) console.error("Some exercise library cards failed to build", libraryErrors);
      document.getElementById("library-grid").innerHTML = libraryCards;
    }
    applyLibrarySearch();
  }

  function matchesPickerSearch(exercise, term) {
    const fields = [
      exercise.name,
      exercise.category,
      exercise.machine,
      exercise.muscleGroup || "",
      (exercise.cues || []).join(" ")
    ].join(" ").toLocaleLowerCase();
    return fields.includes(term);
  }

  function renderExercisePicker() {
    const intro = {
      bodyweight: "Your five-movement bodyweight routine is included. Add optional floor-based variations if they feel comfortable.",
      boxercise: "Your non-contact, low-impact boxercise drills are included. Add a gentle footwork variation if you want; no bag or weights are used.",
      strength: state.trainingLocation === "home"
        ? "Your three bodyweight movements are included. Add optional free-weight or bodyweight exercises that match your space and equipment."
        : "Your five core machines are included by default. Leave out any you don’t want to use, then add optional movements to match your equipment; start with one or two."
    }[state.trainingStyle];
    document.getElementById("exercise-picker-intro").textContent = intro;

    const selected = new Set(state.addedExerciseIds);
    const excluded = new Set(state.excludedExerciseIds);
    const suggested = new Set(getSuggestedOptionalAddOns(state.experienceLevel, state.trainingLocation, state.trainingStyle));

    // Muscle filters for the picker (body part + conditional subsets)
    const pickerPool = [...getCoreExercises(), ...getAvailableLibraryExercises()];
    const pickerAvailableParts = MAIN_MUSCLE_GROUPS.filter((part) =>
      pickerPool.some((exercise) => exerciseMatchesMuscleFilter(exercise, part))
    );
    const pickerIsAvailableSubset = (subset) => pickerPool.some((exercise) => exercise.muscleGroup === subset);
    if (pickerMuscleFilter !== "all" && !pickerAvailableParts.includes(pickerMuscleFilter) && !pickerIsAvailableSubset(pickerMuscleFilter)) {
      pickerMuscleFilter = "all";
    }
    const pickerActivePart = MUSCLE_GROUPS[pickerMuscleFilter]
      ? pickerMuscleFilter
      : MAIN_MUSCLE_GROUPS.find((part) => MUSCLE_GROUPS[part].includes(pickerMuscleFilter)) || "";
    const pickerSubsets = pickerActivePart ? MUSCLE_GROUPS[pickerActivePart].filter(pickerIsAvailableSubset) : [];
    const pickerMuscleContainer = document.getElementById("picker-muscle-filters");
    if (pickerMuscleContainer) {
      if (pickerAvailableParts.length < 2) {
        pickerMuscleContainer.innerHTML = "";
        pickerMuscleContainer.hidden = true;
      } else {
        pickerMuscleContainer.hidden = false;
        const partButtons = ["all", ...pickerAvailableParts].map((part) => {
          const label = part === "all" ? "All muscles" : part;
          return `<button type="button" data-picker-muscle="${esc(part)}" aria-pressed="${pickerMuscleFilter === part}">${esc(label)}</button>`;
        }).join("");
        const subsetRow = pickerSubsets.length > 1
          ? `<div class="library-subset-filters" role="group" aria-label="Narrow ${esc(pickerActivePart)} exercises by muscle">` +
            pickerSubsets.map((subset) => `<button type="button" data-picker-muscle="${esc(subset)}" aria-pressed="${pickerMuscleFilter === subset}">${esc(MUSCLE_GROUP_LABELS[subset] || subset)}</button>`).join("") +
            `</div>`
          : "";
        pickerMuscleContainer.innerHTML = partButtons + subsetRow;
        pickerMuscleContainer.querySelectorAll("button").forEach((button) => {
          const isSelected = button.dataset.pickerMuscle === pickerMuscleFilter;
          button.classList.toggle("selected", isSelected);
          button.setAttribute("aria-pressed", String(isSelected));
        });
      }
    }
    const pickerMatches = (exercise) => matchesPickerSearch(exercise, pickerSearch) && exerciseMatchesMuscleFilter(exercise, pickerMuscleFilter);
    const filtersActive = pickerSearch || pickerMuscleFilter !== "all";

    // Core machines section (can exclude/deselect)
    const coreExercises = getCoreExercises().filter(pickerMatches);
    const coreContainer = document.getElementById("picker-core-options");
    const coreEmpty = document.getElementById("picker-core-empty");
    if (coreContainer) {
      if (filtersActive && coreExercises.length === 0) {
        coreContainer.innerHTML = "";
        coreEmpty.textContent = `No core machines match your search and muscle filter.`;
        coreEmpty.hidden = false;
      } else {
        coreEmpty.hidden = true;
        const coreList = coreExercises.map((exercise) => {
        const templateId = getExerciseTemplateId(exercise);
        const isExcluded = excluded.has(templateId);
        return `
          <label class="picker-option${isExcluded ? "" : " selected"}">
            <input type="checkbox" data-picker-core-exercise="${esc(templateId)}" ${!isExcluded ? "checked" : ""}>
            <span class="picker-option-copy"><strong>${esc(exercise.name)}</strong><small>${esc(exercise.machine)} · ${esc(exerciseMuscleLabels(exercise).join(" · ") || exercise.muscleGroup || "")} · ${getSetCount(exercise)} sets of ${esc(exercise.repLabel)}</small></span>
            <span class="picker-option-check" aria-hidden="true">${isExcluded ? "+" : "✓"}</span>
          </label>`;
      }).join("");
        coreContainer.innerHTML = coreList;
      }
    }

    // Optional movements section (can add/select)
    const availableExercises = getAvailableLibraryExercises().filter(pickerMatches);
    const optionalContainer = document.getElementById("picker-optional-options");
    const optionalEmpty = document.getElementById("picker-optional-empty");
    if (optionalContainer) {
      if (filtersActive && availableExercises.length === 0) {
        optionalContainer.innerHTML = "";
        optionalEmpty.textContent = `No optional movements match your search and muscle filter.`;
        optionalEmpty.hidden = false;
      } else {
        optionalEmpty.hidden = true;
        const activeCount = availableExercises.filter((exercise) => selected.has(exercise.id)).length;
        document.getElementById("picker-selected-count").textContent = `${activeCount} ${activeCount === 1 ? "movement" : "movements"} selected`;
        optionalContainer.innerHTML = availableExercises.map((exercise) => `
        <label class="picker-option${selected.has(exercise.id) ? " selected" : ""}">
          <input type="checkbox" data-picker-exercise="${esc(exercise.id)}" ${selected.has(exercise.id) ? "checked" : ""}>
          <span class="picker-option-copy"><strong>${esc(exercise.name)}</strong>${suggested.has(exercise.id) ? '<span class="picker-option-badge">Suggested</span>' : ""}<small>${esc(exercise.category)} · ${esc(exerciseMuscleLabels(exercise).join(" · ") || exercise.muscleGroup || "")} · ${getSetCount(exercise)} sets of ${esc(exercise.repLabel)}</small></span>
          <span class="picker-option-check" aria-hidden="true">${selected.has(exercise.id) ? "✓" : "+"}</span>
        </label>`).join("");
        }
      }
    }

  function sessionsThisWeek() {
    const now = new Date();
    const start = new Date(now);
    const day = (now.getDay() + 6) % 7;
    start.setDate(now.getDate() - day);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    return state.workouts.filter((workout) => {
      const date = new Date(workout.date);
      return date >= start && date < end;
    }).length;
  }

  function getNextSession() {
    const schedule = getSchedule();
    const now = new Date();
    const today = (now.getDay() + 6) % 7;
    const completedToday = state.workouts.some((workout) => isInCurrentWeek(workout.date) && new Date(workout.date).getDay() === now.getDay());
    const plannedDaysLeft = schedule.filter((day) => day > today || (day === today && !completedToday));
    const plannedDay = plannedDaysLeft.length ? plannedDaysLeft[0] : schedule[0];
    const number = state.workouts.length;
    return { day: plannedDay, session: number % 2 === 0 ? "A" : "B" };
  }

  function getProviderDisplayName() {
    const metadata = currentUser && currentUser.user_metadata ? currentUser.user_metadata : {};
    return [metadata.full_name, metadata.name, [metadata.given_name, metadata.family_name].filter(Boolean).join(" "), metadata.user_name, metadata.preferred_username]
      .find((value) => typeof value === "string" && value.trim()) || "";
  }

  function renderHeader() {
    const today = new Date();
    document.getElementById("today-label").textContent = formatDate(today, { weekday: "long", month: "long", day: "numeric" });
    document.getElementById("week-number").textContent = "WEEK 01";
    const planSubtitle = document.getElementById("plan-subtitle");
    if (planSubtitle) planSubtitle.textContent = `${state.target} days · ${getTrainingLocation() === "home" ? "Home" : "Gym"} · ${getTrainingStyleLabel()}`;
    const email = currentUser && currentUser.email ? currentUser.email : "";
    const isGuest = isGuestUser();
    const displayName = state.displayName || getProviderDisplayName().trim() || email || (isGuest ? "Guest session" : "Your account");
    document.getElementById("account-name").textContent = displayName;
    document.getElementById("account-email").textContent = isGuest ? "Guest · no email linked" : (email && email !== displayName ? email : "");
    document.getElementById("account-avatar").textContent = displayName.charAt(0).toUpperCase();
    document.querySelector(".account-summary").setAttribute("aria-label", `${displayName} account and privacy controls`);
    const adminButton = document.getElementById("admin-nav-link");
    if (adminButton) adminButton.hidden = !isFeedbackAdmin();
    if (isGuest) setSyncStatus("Guest account · sign out or clear browser data and this account cannot be recovered.", false);
  }

  function renderDashboard() {
    const next = getNextSession();
    const location = getTrainingLocation();
    const cardio = getCardio(next.session, location);
    const coreExercises = getCoreExercises(location);
    const coreLabel = state.trainingStyle === "boxercise"
      ? "gentle, non-contact boxercise drills"
      : state.trainingStyle === "bodyweight"
        ? "five bodyweight movements"
        : state.trainingLocation === "home" ? "three bodyweight movements" : "the five core machines";
    document.getElementById("next-day-label").textContent = `NEXT · ${DAY_NAMES[next.day].toUpperCase()}`;
    document.getElementById("next-session-tag").textContent = `${getTrainingStyleLabel()} · ${sessionLabel(next.session).toUpperCase()}`;
    document.getElementById("next-title").innerHTML = next.session === "A" ? "Find your<br>starting stride." : "One step at<br>a time.";
    const addOnCount = getWorkoutExercises(location).length - coreExercises.length;
    const addOnText = addOnCount ? ` Plus ${addOnCount} optional ${addOnCount === 1 ? "movement" : "movements"}.` : "";
    document.getElementById("next-description").textContent = `${cardio.name} (${cardio.duration}), gentle mobility, and ${coreLabel}.${addOnText}`;
    document.getElementById("next-duration").textContent = state.trainingStyle !== "strength" || state.trainingLocation === "home"
      ? addOnCount ? "About 20–30 min · add-ons need extra time" : "About 20–30 min at your pace"
      : addOnCount ? "35–40 min core · extra time for add-ons" : "35–40 min core session";
    document.getElementById("week-summary").textContent = String(state.target);

    const schedule = getSchedule();
    document.getElementById("week-days").innerHTML = DAY_NAMES.map((day, index) => {
      const planned = schedule.includes(index);
      const done = planned && state.workouts.some((workout) => new Date(workout.date).getDay() === (index + 1) % 7 && isInCurrentWeek(workout.date));
      const session = sessionForDay(index);
      return `<div class="day-chip${planned ? " planned" : ""}${done ? " completed" : ""}" title="${day}${planned ? done ? " · completed" : ` · session ${session}` : " · rest day"}"><span>${DAY_SHORT[index]}</span><strong>${done ? "✓" : planned ? session : "·"}</strong></div>`;
    }).join("");

    const count = state.workouts.length;
    const minutes = state.workouts.reduce((total, workout) => total + (Number(workout.minutes) || 0), 0);
    const weeklyCount = sessionsThisWeek();
    document.getElementById("sessions-count").textContent = String(count);
    document.getElementById("sessions-label").innerHTML = `${count === 1 ? "session" : "sessions"}<br>completed`;
    document.getElementById("minutes-count").innerHTML = `${minutes}<span class="stat-unit">m</span>`;
    document.getElementById("goal-count").innerHTML = `${Math.min(weeklyCount, state.target)}<span class="stat-unit">/${state.target}</span>`;
    document.getElementById("weekly-progress").style.width = `${Math.min(100, weeklyCount / state.target * 100)}%`;
    document.getElementById("goal-message").textContent = weeklyCount >= state.target ? "Weekly target reached — well done." : count === 0 ? "Your first session is a win." : `${Math.max(0, state.target - weeklyCount)} more to your weekly target.`;
  }

  function isInCurrentWeek(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const start = new Date(now);
    start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    return date >= start && date < end;
  }

  function sessionForDay(day) {
    const schedule = getSchedule();
    const slot = schedule.indexOf(day);
    if (slot < 0) return "A";
    const completedOnDay = state.workouts.filter((workout) => isInCurrentWeek(workout.date) && new Date(workout.date).getDay() === (day + 1) % 7);
    if (completedOnDay.length) return completedOnDay[completedOnDay.length - 1].session;
    const next = getNextSession();
    const nextSlot = schedule.indexOf(next.day);
    const offset = (slot - nextSlot + schedule.length) % schedule.length;
    return (state.workouts.length + offset) % 2 === 0 ? "A" : "B";
  }

  /* Feature-gated demo wrappers: when an administrator disables animated
     demos, show a calm static placeholder instead of the SVG animations. */
  const DEMO_DISABLED_COPY = `<div class="demo-disabled"><span aria-hidden="true">▢</span><p>Demo animations are turned off. Follow the setup and movement cues, or ask an instructor to show you the movement.</p></div>`;

  function gatedExerciseDemo(demo, muscleGroup) {
    return featureEnabled("animated-demos") ? renderExerciseDemo(demo, muscleGroup) : DEMO_DISABLED_COPY;
  }

  function gatedCardioDemo(session, location) {
    return featureEnabled("animated-demos") ? renderCardioDemo(session, location) : DEMO_DISABLED_COPY;
  }

  function gatedMobilityDemo() {
    return featureEnabled("animated-demos") ? renderMobilityDemo() : DEMO_DISABLED_COPY;
  }

  /* Plan-ahead planner: members schedule future sessions on real calendar
     dates, add notes, and log them straight from the planner. Sub-features
     (dates, notes, quick log) can each be switched off by administrators. */
  let plannerWeekOffset = 0;

  function plannerWeekStart(offset) {
    const now = new Date();
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + offset * 7);
    return monday;
  }

  function plannerEntriesForDate(dateKey) {
    return state.plannedSessions.filter((entry) => entry.date === dateKey);
  }

  function isPlannedSessionLogged(entry) {
    return state.workouts.some((workout) => {
      if (workout.session !== entry.session) return false;
      try { return toDateKey(new Date(workout.date)) === entry.date; } catch (error) { return false; }
    });
  }

  function plannerWeekLabel(weekStart) {
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    const range = `${formatDate(weekStart)} – ${formatDate(weekEnd)}`;
    if (plannerWeekOffset === 0) return `This week · ${range}`;
    if (plannerWeekOffset === 1) return `Next week · ${range}`;
    if (plannerWeekOffset === -1) return `Last week · ${range}`;
    return range;
  }

  function renderPlanner() {
    const card = document.getElementById("planner-card");
    const list = document.getElementById("planner-rows");
    if (!card || !list) return;
    const showDates = featureEnabled("planner-dates");
    const showNotes = featureEnabled("planner-notes");
    const showQuickLog = featureEnabled("planner-quick-log");
    const weekStart = plannerWeekStart(plannerWeekOffset);
    document.getElementById("planner-week-label").textContent = plannerWeekLabel(weekStart);
    const todayKey = toDateKey(new Date());
    const rows = DAY_SHORT.map((dayLabel, dayIndex) => {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + dayIndex);
      const dateKey = toDateKey(date);
      const entries = plannerEntriesForDate(dateKey);
      const sessionButtons = ["A", "B"].map((session) => {
        const active = entries.some((entry) => entry.session === session);
        return `<button class="planner-session-btn${active ? " active" : ""}" type="button" data-planner-toggle="${esc(dateKey)}" data-planner-session="${session}" aria-pressed="${active}">${esc(sessionLabel(session))}</button>`;
      }).join("") + (featureEnabled("unified-plan")
        ? `<button class="text-button planner-exercises-btn" type="button" data-plan-day="${dayIndex}">Exercises</button>`
        : "");
      const entryRows = entries.map((entry) => {
        const logged = isPlannedSessionLogged(entry);
        const status = logged
          ? `<span class="planner-status logged">Logged ✓</span>`
          : `<span class="planner-status">Planned</span>`;
        const noteMarkup = showNotes
          ? `<form class="planner-note-form" data-planner-note="${esc(entry.id)}"><input type="text" name="note" maxlength="200" value="${esc(entry.note)}" placeholder="Note for this session (e.g. try the half-step add-on)" aria-label="Note for session ${entry.session} on ${esc(entry.date)}"><button class="text-button" type="submit">Save</button></form>`
          : entry.note ? `<p class="planner-note">${esc(entry.note)}</p>` : "";
        const quickLog = showQuickLog && !logged
          ? `<button class="text-button planner-log-btn" type="button" data-planner-log="${esc(entry.date)}" data-planner-log-session="${entry.session}">Log this session <span aria-hidden="true">→</span></button>`
          : "";
        return `<div class="planner-entry${logged ? " logged" : ""}">
          <span class="planner-entry-session">${esc(sessionLabel(entry.session))}</span>
          ${status}${quickLog}
          ${noteMarkup}
          <button class="text-button planner-remove" type="button" data-planner-remove="${esc(entry.id)}" aria-label="Remove planned session ${entry.session} on ${esc(entry.date)}">Remove</button>
        </div>`;
      }).join("");
      return `<div class="planner-row${dateKey === todayKey ? " today" : ""}">
        <div class="planner-day">
          <strong>${DAY_NAMES[dayIndex]}</strong>
          ${showDates ? `<span class="planner-date">${esc(dateKey)}</span>` : ""}
          ${dateKey === todayKey ? `<span class="planner-today-pill">Today</span>` : ""}
        </div>
        <div class="planner-actions">${sessionButtons}</div>
        <div class="planner-entries">${entryRows || `<span class="planner-empty">Nothing planned</span>`}</div>
      </div>`;
    }).join("");
    list.innerHTML = rows;
    const noteCopy = document.getElementById("planner-note");
    if (noteCopy) noteCopy.hidden = !showNotes;
  }

  function setPlannedSession(dateKey, session) {
    const existing = state.plannedSessions.find((entry) => entry.date === dateKey && entry.session === session);
    if (existing) {
      state.plannedSessions = state.plannedSessions.filter((entry) => entry !== existing);
    } else if (state.plannedSessions.length < 60) {
      state.plannedSessions.push({ id: `${dateKey}|${session}`, date: dateKey, session, note: "" });
      state.plannedSessions.sort((a, b) => a.date.localeCompare(b.date));
    }
    saveState();
    renderPlan();
  }

  function renderPlan() {
    const nameInputA = document.getElementById("session-name-a");
    const nameInputB = document.getElementById("session-name-b");
    const names = state.sessionNames || { A: "", B: "" };
    if (nameInputA && document.activeElement !== nameInputA) nameInputA.value = names.A || "";
    if (nameInputB && document.activeElement !== nameInputB) nameInputB.value = names.B || "";
    document.querySelectorAll("[data-target]").forEach((button) => {
      const selected = Number(button.dataset.target) === state.target;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    document.querySelectorAll("[data-training-location]").forEach((button) => {
      const selected = button.dataset.trainingLocation === state.trainingLocation;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    document.querySelectorAll("[data-training-style]").forEach((button) => {
      const selected = button.dataset.trainingStyle === state.trainingStyle;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    document.getElementById("training-location-switch").hidden = state.trainingStyle !== "strength";
    document.getElementById("training-location-help").hidden = state.trainingStyle === "strength";
    document.getElementById("timing-note-copy").innerHTML = state.trainingStyle !== "strength"
      ? `<strong>Time estimate:</strong> around 20–30 minutes for the ${state.trainingStyle === "boxercise" ? "low-impact, non-contact boxercise" : "bodyweight"} session, including an easy warm-up and recovery breaks. Move at your own pace; optional variations take extra time.`
      : state.trainingLocation === "home"
        ? "<strong>Time estimate:</strong> around 20–30 minutes for the short home strength session; pace and optional equipment change the timing. A gentle walk or treadmill session may be used for the warm-up."
      : "<strong>Time estimate:</strong> around 35–40 minutes for the five-machine core session; allow 50–60 minutes if setup, rests and a slower pace take longer. Optional add-ons need extra time. The gentle walk home (~20 minutes) is optional cool-down time.";
    const schedule = getSchedule();
    const planList = document.getElementById("schedule-list");
    const rows = DAY_NAMES.map((day, index) => {
      const planned = schedule.includes(index);
      const completed = planned && state.workouts.some((workout) => new Date(workout.date).getDay() === (index + 1) % 7 && isInCurrentWeek(workout.date));
      const session = sessionForDay(index);
      const location = getTrainingLocation();
      const cardio = getCardio(session, location);
      const workoutType = state.trainingStyle === "boxercise"
        ? "low-impact, non-contact boxercise"
        : state.trainingStyle === "bodyweight"
          ? "bodyweight training"
          : state.trainingLocation === "home" ? "bodyweight & optional home equipment" : "strength machines";
      return `<button class="schedule-row${planned ? " planned" : ""}${completed ? " done" : ""}${selectedPlanDay === index ? " selected" : ""}" data-plan-day="${index}" aria-pressed="${selectedPlanDay === index}">
        <span class="schedule-day"><span>${DAY_SHORT[index]}</span><strong>${day}</strong></span>
        <span class="schedule-session"><strong>${planned ? `${esc(sessionLabel(session))} · ${esc(cardio.name)}` : "Rest & recover"}</strong><span>${planned ? `${cardio.duration} warm-up · ${workoutType}` : "Light movement if you feel like it"}</span></span>
        <span class="schedule-status">${completed ? "Done ✓" : planned ? "Planned" : "Rest day"}</span>
      </button>`;
    }).join("");
    planList.innerHTML = `<div class="schedule-head"><span>DAY</span><span>YOUR PLAN</span><span>STATUS</span></div>${rows}`;
    const routineManager = document.getElementById("routine-templates");
    if (routineManager) routineManager.hidden = !featureEnabled("saved-schedules");
    renderPlanner();
    renderRoutineTemplates();
    renderPlanDetail(selectedPlanDay);
  }

  function metricFieldsFor(exercise) {
    const category = exercise.category || "";
    if (category === "Machines" || category === "Free weights") return ["sets", "reps", "weight", "rest"];
    if (category === "Bodyweight" || category === "Boxercise") return ["sets", "reps", "rest"];
    return ["sets", "reps", "weight", "duration", "distance", "speed", "rest"];
  }
  function metricLabel(name, weightUnit) {
    const labels = {
      sets: "Sets",
      reps: "Reps",
      weight: `Load (${esc(weightUnit)})`,
      duration: "Minutes",
      distance: "Distance",
      speed: "Speed",
      rest: "Rest seconds"
    };
    return labels[name] || name;
  }
  function metricField(name, value, weightUnit, dataAttr, max, step = "1", labelOverride?, placeholder?) {
    const label = labelOverride ?? metricLabel(name, weightUnit);
    const placeholderAttr = placeholder !== undefined && placeholder !== "" ? ` placeholder="${esc(String(placeholder))}"` : "";
    return `<label>${esc(label)}<input type="number" min="${["sets", "reps"].includes(name) ? 1 : 0}" max="${max}" step="${step}" inputmode="${step === "1" ? "numeric" : "decimal"}" data-${dataAttr}="${esc(name)}" value="${esc(String(value ?? ""))}"${placeholderAttr}></label>`;
  }
  function renderRoutineTemplates() {
    const container = document.getElementById("routine-templates");
    const routineCards = state.routineTemplates.map((routine) => {
      const selected = new Set(routine.exerciseIds);
      const options = getTemplateExerciseCatalog(routine.location, routine.trainingStyle);
      const exerciseRows = options.map((exercise) => {
        const metric = routine.exerciseMetrics[exercise.templateId] || {
          sets: getSetCount(exercise), reps: getTargetReps(exercise), weight: "", duration: "", distance: "", speed: "", rest: ""
        };
        const metricRows = metricFieldsFor(exercise).map((name) => {
          const config = {
            sets: { label: "Sets", max: 20 },
            reps: { label: "Reps", max: 99 },
            weight: { label: `Load (${routine.weightUnit})`, max: 1500, step: "0.1" },
            duration: { label: "Minutes", max: 1440 },
            distance: { label: "Distance", max: 1000, step: "0.1" },
            speed: { label: "Speed", max: 1000, step: "0.1" },
            rest: { label: "Rest seconds", max: 1800 }
          }[name];
          return metricField(name, metric[name], routine.weightUnit, "routine-metric", config.max, config.step);
        }).join("");
        return `<div class="routine-exercise-row" data-routine-exercise="${esc(exercise.templateId)}">
          <label class="routine-exercise-name"><input type="checkbox" data-routine-include ${selected.has(exercise.templateId) ? "checked" : ""}><span><strong>${esc(exercise.name)}</strong><small>${esc(exercise.category || exercise.machine || "Exercise")}</small></span></label>
          <div class="routine-metrics">${metricRows}</div>
        </div>`;
      }).join("");
      return `<article class="routine-template card">
        <div class="routine-template-heading"><div><h3>${esc(routine.name)}${state.activeRoutineId === routine.id ? " · Active" : ""}</h3><p>${routine.target} days · ${esc(getTrainingStyleLabel(routine.trainingStyle, routine.location))} · ${routine.exerciseIds.length} exercises</p></div><div class="routine-template-actions"><button class="button button-outline" type="button" data-apply-routine="${esc(routine.id)}">Use schedule</button><button class="text-button routine-delete" type="button" data-delete-routine="${esc(routine.id)}" aria-label="Delete ${esc(routine.name)}">Delete</button></div></div>
        <details class="routine-editor"><summary>Edit schedule and exercise recommendations</summary>
          <form class="routine-edit-form" data-edit-routine="${esc(routine.id)}">
            <div class="routine-settings">
              <label>Schedule name<input type="text" name="name" maxlength="60" required value="${esc(routine.name)}"></label>
              <label>Days per week<select name="target"><option value="3"${routine.target === 3 ? " selected" : ""}>3 days</option><option value="4"${routine.target === 4 ? " selected" : ""}>4 days</option></select></label>
              <label>Session estimate (minutes)<input type="number" name="sessionMinutes" min="5" max="240" step="1" value="${routine.sessionMinutes}"></label>
              <label>Weight unit<select name="weightUnit"><option value="kg"${routine.weightUnit === "kg" ? " selected" : ""}>kg</option><option value="lb"${routine.weightUnit === "lb" ? " selected" : ""}>lb</option></select></label>
            </div>
            <p class="routine-guidance">Starting points are beginner-first and are not adjusted for age, experience, or health. Loads, pace, distance, and duration are optional personal values—not prescriptions. Ask a qualified instructor to help choose machine settings and weights.</p>
            <div class="routine-exercise-list">${exerciseRows}</div>
            <div class="routine-edit-submit"><button class="button button-dark" type="submit">Save schedule</button></div>
          </form>
        </details>
      </article>`;
    }).join("");
    container.innerHTML = `<div class="routine-manager-heading"><div><p class="eyebrow">PLAN AHEAD</p><h2>Workout schedules</h2><p>Keep up to 20 named schedules, with editable exercise lists and optional metric defaults.</p></div><form id="create-routine-form"><label class="visually-hidden" for="new-routine-name">New schedule name</label><input id="new-routine-name" name="name" maxlength="60" required placeholder="e.g. Home routine"><button class="button button-dark" type="submit">Save current plan</button></form></div>
      <p class="routine-recommendation-note">The current defaults are shown below before every workout so you can confirm or change them. Load, speed, and distance are left to your own equipment and comfort; no automatic increases.</p>
      <div class="routine-template-list">${routineCards || `<p class="routine-empty">No saved schedules yet. Name your current plan above to keep it for later.</p>`}</div>`;
  }

  function saveCurrentAsRoutine(name) {
    if (state.routineTemplates.length >= 20) {
      showToast("You can keep up to 20 schedules. Delete one before adding another.");
      return;
    }
    const exercises = getWorkoutExercises();
    const routine = sanitizeRoutineTemplate({
      id: window.crypto?.randomUUID?.() || `routine-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      target: state.target,
      location: state.trainingLocation,
      trainingStyle: state.trainingStyle,
      sessionMinutes: state.trainingStyle === "strength" && state.trainingLocation === "gym" ? 35 : 25,
      weightUnit: routineById(state.activeRoutineId)?.weightUnit || state.weightUnit,
      exerciseIds: exercises.map(getExerciseTemplateId),
      exerciseMetrics: Object.fromEntries(exercises.map((exercise) => [getExerciseTemplateId(exercise), getExerciseMetrics(exercise)]))
    });
    if (!routine) return;
    state.routineTemplates.unshift(routine);
    state.activeRoutineId = routine.id;
    saveState();
    renderAll();
    showToast(`"${routine.name}" saved. You can create another schedule without replacing it.`);
  }

  function updateRoutineFromForm(form) {
    const routine = routineById(form.dataset.editRoutine);
    if (!routine || !form.reportValidity()) return;
    const exerciseRows = [...form.querySelectorAll("[data-routine-exercise]")];
    const exerciseIds = exerciseRows.filter((row) => row.querySelector("[data-routine-include]").checked).map((row) => row.dataset.routineExercise);
    if (!exerciseIds.length) {
      showToast("Keep at least one exercise in this schedule.");
      return;
    }
    const metricsByExercise = Object.fromEntries(exerciseRows.map((row) => {
      const metric = {};
      row.querySelectorAll("[data-routine-metric]").forEach((input) => {
        metric[input.dataset.routineMetric] = input.value === "" ? null : Number(input.value);
      });
      return [row.dataset.routineExercise, metric];
    }));
    routine.name = form.elements.name.value.trim().slice(0, 60);
    routine.target = Number(form.elements.target.value) === 4 ? 4 : 3;
    routine.sessionMinutes = boundedMetric(form.elements.sessionMinutes.value, 240) || 30;
    routine.weightUnit = form.elements.weightUnit.value === "lb" ? "lb" : "kg";
    routine.exerciseIds = exerciseIds;
    routine.exerciseMetrics = sanitizeExerciseMetrics(metricsByExercise);
    if (state.activeRoutineId === routine.id) applyRoutineTemplate(routine);
    else {
      saveState();
      renderAll();
      showToast(`"${routine.name}" updated.`);
    }
  }

  function renderPlanDetail(day) {
    const planned = getSchedule().includes(day);
    const session = sessionForDay(day);
    const detail = document.getElementById("plan-session-detail");
    if (!planned) {
      detail.innerHTML = `<span class="session-tag">REST & RECOVER</span><h2>A day to recharge.</h2><p>${DAY_NAMES[day]} is an unplanned day. Rest is part of the routine — choose gentle movement only if it feels good.</p><ul class="detail-list"><li>Take an easy walk if you want to.</li><li>Drink water and let your body recover.</li><li>Feeling very sore? Give yourself more rest.</li></ul>`;
      return;
    }
    const location = getTrainingLocation();
    const cardio = getCardio(session, location);
    const allExercises = getWorkoutExercises(location);
    const coreIds = new Set(getCoreExercises(location).map(getExerciseTemplateId));
    const coreExercises = allExercises.filter((exercise) => coreIds.has(getExerciseTemplateId(exercise)));
    const addOns = allExercises.filter((exercise) => !coreIds.has(getExerciseTemplateId(exercise)));
    const suggested = new Set(getSuggestedOptionalAddOns(state.experienceLevel, state.trainingLocation, state.trainingStyle));
    const addOnLine = addOns.length
      ? `${addOns.map((exercise) => `<li>${esc(exercise.name)} · ${getSetCount(exercise)} × ${esc(exercise.repLabel)}${suggested.has(exercise.id) ? ' <span class="suggested">Suggested</span>' : ""}</li>`).join("")}<li>Allow extra time for optional movements</li>`
      : "";
    const core = state.trainingStyle === "boxercise"
      ? `${coreExercises.length} non-contact boxercise drills · 2 sets each`
      : state.trainingStyle === "bodyweight"
        ? `${coreExercises.length} bodyweight movements · beginner set/rep guidance shown before starting`
        : state.trainingLocation === "home" ? `${coreExercises.length} home strength movements · editable sets and reps` : `${coreExercises.length} core machines · editable sets and reps`;
    const coreList = coreExercises.map((exercise) => `<li><strong>${esc(exercise.name)}</strong><span>${getSetCount(exercise)} × ${esc(exercise.repLabel)}${exercise.load ? ` · ${esc(exercise.load)}` : ""}</span></li>`).join("");
    const warmUp = `${cardio.duration} easy warm-up`;
    const safety = state.trainingStyle === "boxercise"
      ? "<li>Keep punches light and in the air; no contact, bag work, weights, or jumping</li>"
      : "";
    detail.innerHTML = `<span class="session-tag">${esc(getTrainingStyleLabel())} · ${esc(sessionLabel(session).toUpperCase())} · ${DAY_NAMES[day].toUpperCase()}</span><h2>${state.trainingStyle === "boxercise" ? "Boxercise & movement" : state.trainingStyle === "bodyweight" ? "Bodyweight training" : `${cardio.name} &amp; strength`}</h2><p>${cardio.cue}</p><ul class="detail-list"><li>${warmUp}</li><li>2–3 min of gentle mobility</li><li><strong>Core exercises:</strong> ${coreList}</li>${safety}${addOnLine}<li>~5 min relaxed cool-down stretches</li></ul><div class="session-detail-actions"><button class="button button-dark" data-start-session="${session}">Start ${esc(sessionLabel(session))} <span aria-hidden="true">→</span></button><button class="text-button" data-open-exercise-picker>Choose exercises <span aria-hidden="true">☑</span></button></div>`;
  }

  function renderTracking() {
    const count = state.workouts.length;
    const minutes = state.workouts.reduce((total, workout) => total + (Number(workout.minutes) || 0), 0);
    const weekCount = sessionsThisWeek();
    document.getElementById("tracking-stats").innerHTML = `
      <article class="card tracking-stat"><p class="eyebrow">SESSIONS</p><strong>${count}</strong><span>times you showed up</span></article>
      <article class="card tracking-stat"><p class="eyebrow">TIME IN MOTION</p><strong>${minutes}<small class="stat-unit"> min</small></strong><span>your movement adds up</span></article>
      <article class="card tracking-stat"><p class="eyebrow">THIS WEEK</p><strong>${Math.min(weekCount, state.target)}<small class="stat-unit"> / ${state.target}</small></strong><span>${weekCount >= state.target ? "your weekly goal is met" : "sessions toward your goal"}</span></article>`;
    const historyList = document.getElementById("history-list");
    document.getElementById("history-count").textContent = `${count} ${count === 1 ? "session" : "sessions"}`;
    document.getElementById("clear-history").hidden = count === 0;
    const historyToggle = document.getElementById("toggle-history");
    historyToggle.hidden = count <= 12;
    historyToggle.textContent = historyExpanded ? "Show recent" : `Show all (${count})`;
    if (count === 0) {
      historyList.innerHTML = `<div class="empty-state"><span aria-hidden="true">✳</span><strong>Your story starts here.</strong><p>Finish your first workout and it will appear here.</p></div>`;
    } else {
      const entries = state.workouts.map((workout, index) => ({ workout, index })).reverse();
      historyList.innerHTML = (historyExpanded ? entries : entries.slice(0, 12)).map(({ workout, index }) => {
        const doneSets = workout.exercises.reduce((total, exercise) => total + exercise.sets.filter((set) => set.done).length, 0);
        const totalSets = workout.exercises.reduce((total, exercise) => total + exercise.sets.length, 0);
        const doneExercises = workout.exercises.filter((exercise) => exercise.completed || exercise.sets.some((set) => set.done)).length;
        const full = workout.exercises.length > 0 && doneExercises === workout.exercises.length;
        const exerciseDetails = workout.exercises.map((exercise) => {
          const reps = exercise.sets.filter((set) => set.reps > 0).map((set) => set.reps);
          const sets = exercise.sets.length ? `${exercise.sets.length} sets${reps.length ? ` · ${reps.join(", ")} reps` : " · reps not logged"}` : "No set details";
          const load = exercise.weight === null || exercise.weight === undefined ? "" : ` · ${exercise.weight} ${workout.weightUnit || "kg"}`;
          const extras = [
            exercise.duration !== null ? `${exercise.duration} min` : "",
            exercise.distance !== null ? `${exercise.distance} distance` : "",
            exercise.speed !== null ? `${exercise.speed} speed` : "",
            exercise.rest !== null ? `${exercise.rest} sec rest` : ""
          ].filter(Boolean).join(" · ");
          return `<li><strong>${esc(exercise.name)}</strong><span>${exercise.completed ? "Completed" : "Not completed"}${exercise.completed && exercise.sets.length ? ` · ${sets}` : ""}${load}${extras ? ` · ${extras}` : ""}</span></li>`;
        }).join("");
        const feelLabels = { easy: "Felt easy", ok: "About right", challenging: "Challenging", sore: "Very sore" };
        const reflectionBits = [workout.feel ? feelLabels[workout.feel] : "", workout.wentWell ? `Went well: ${workout.wentWell}` : "", workout.improve ? `Improve: ${workout.improve}` : ""].filter(Boolean);
        return `<div class="history-row"><span class="history-symbol" aria-hidden="true">${full ? "✓" : "↗"}</span><div><strong>${esc(getTrainingStyleLabel(workout.trainingStyle, workout.location))} · ${esc(sessionLabel(workout.session))} · ${esc(getCardio(workout.session, workout.location, workout.trainingStyle).name)}</strong><small>${formatDateTime(workout.date, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" })} · ${doneExercises}/${workout.exercises.length} exercises · ${doneSets}/${totalSets} sets logged${workout.notes ? ` · ${esc(workout.notes)}` : ""}</small>${reflectionBits.length ? `<small class="history-reflection">${reflectionBits.map((bit) => esc(bit)).join(" · ")}</small>` : ""}<details class="history-exercise-details"><summary>Exercise log</summary><ul>${exerciseDetails}</ul></details></div><span>${Number(workout.minutes) || 0} min</span><button class="history-delete-button" data-delete-workout="${index}" aria-label="Delete session from ${formatDate(workout.date, { month: "long", day: "numeric", year: "numeric" })}">×</button></div>`;
      }).join("");
    }
    renderProgressChart();
    renderProgressCalendar();
    const goalName = state.goal === "custom" && state.customGoal ? state.customGoal : PREFERENCE_GOALS[state.goal];
    document.getElementById("goals-summary").textContent = goalName ? `Your focus: ${goalName}. Keep the routine gentle and consistent.` : "Set a personal goal to keep your plan focused on what matters to you.";
    document.getElementById("suggestions-list").innerHTML = getProgressionSuggestions().map((name) =>
      `<div class="suggestion"><strong>${esc(name)} · ready to consider</strong>You've met the controlled 3 × 10 + 2 reps-in-reserve guideline in two sessions. If it feels comfortable, ask an instructor and try just the smallest available increment.</div>`
    ).join("");
  }

  function getWeeklySessionCounts() {
    const now = new Date();
    const currentMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    currentMonday.setHours(0, 0, 0, 0);
    return Array.from({ length: 8 }, (_, index) => {
      const start = new Date(currentMonday);
      start.setDate(currentMonday.getDate() - (7 * (7 - index)));
      const end = new Date(start);
      end.setDate(start.getDate() + 7);
      const count = state.workouts.filter((workout) => {
        const date = new Date(workout.date);
        return date >= start && date < end;
      }).length;
      return { start, count };
    });
  }

  function renderProgressChart() {
    const chart = document.getElementById("progress-chart");
    const weeks = getWeeklySessionCounts();
    const maxCount = Math.max(state.target, ...weeks.map((week) => week.count), 1);
    const goalPosition = Math.min(100, state.target / maxCount * 100);
    const bars = weeks.map(({ start, count }) => {
      const height = count === 0 ? 0 : Math.max(4, count / maxCount * 100);
      const label = formatDate(start, { month: "short", day: "numeric" });
      return `<div class="chart-column" title="${label}: ${count} ${count === 1 ? "session" : "sessions"}"><span class="chart-value">${count || ""}</span><div class="chart-bar-track"><span class="chart-bar" style="--bar-height:${height}%"></span></div><span class="chart-week-label">${esc(label)}</span></div>`;
    }).join("");
    chart.innerHTML = `<div class="chart-goal-legend"><span class="chart-goal-key"></span>${state.target} session weekly target</div><div class="chart-plot" role="img" aria-label="Workout sessions per week over the last eight weeks. The dashed line marks your ${state.target} session goal." style="--goal-position:${goalPosition}%"><div class="chart-gridline chart-gridline-top"></div><div class="chart-gridline chart-gridline-middle"></div><div class="chart-goal-line"><span>GOAL</span></div><div class="chart-columns">${bars}</div><div class="chart-axis-labels"><span>${maxCount}</span><span>${Math.round(maxCount / 2)}</span><span>0</span></div></div>`;
    const plotHeight = chart.querySelector(".chart-columns").clientHeight;
    chart.querySelector(".chart-goal-line").style.setProperty("--goal-offset", `${Math.round(plotHeight * goalPosition / 100)}px`);
  }

  function renderProgressCalendar() {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const monthStart = new Date(year, month, 1);
    const dayCount = new Date(year, month + 1, 0).getDate();
    const counts = new Map();
    state.workouts.forEach((workout) => {
      const key = toDateKey(new Date(workout.date));
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    document.getElementById("calendar-month-label").textContent = formatDate(monthStart, { month: "long", year: "numeric" });
    const headings = CALENDAR_DAY_NAMES.map((day) => `<span class="calendar-weekday" aria-hidden="true">${day}</span>`).join("");
    const blankDays = Array.from({ length: monthStart.getDay() }, () => `<span class="calendar-empty" aria-hidden="true"></span>`).join("");
    const todayKey = toDateKey(new Date());
    const days = Array.from({ length: dayCount }, (_, index) => {
      const day = index + 1;
      const date = new Date(year, month, day);
      const key = toDateKey(date);
      const workouts = counts.get(key) || 0;
      const selected = key === selectedCalendarDate;
      const label = `${formatDate(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}${workouts ? `, ${workouts} ${workouts === 1 ? "workout" : "workouts"}` : ", no workouts"}`;
      return `<button class="calendar-day${workouts ? " has-workout" : ""}${selected ? " selected" : ""}${key === todayKey ? " today" : ""}" data-calendar-date="${key}" aria-label="${esc(label)}" aria-pressed="${selected}"><span>${day}</span>${workouts ? `<i aria-hidden="true">${workouts}</i>` : ""}</button>`;
    }).join("");
    document.getElementById("progress-calendar").innerHTML = headings + blankDays + days;
    const selectedDate = new Date(`${selectedCalendarDate}T12:00:00`);
    const selectedWorkouts = state.workouts.filter((workout) => toDateKey(new Date(workout.date)) === selectedCalendarDate);
    const detail = document.getElementById("calendar-day-detail");
    const dateLabel = formatDate(selectedDate, { weekday: "long", month: "long", day: "numeric" });
    detail.innerHTML = selectedWorkouts.length
      ? `<strong>${esc(dateLabel)}</strong><span>${selectedWorkouts.length} ${selectedWorkouts.length === 1 ? "session" : "sessions"} completed</span>`
      : `<strong>${esc(dateLabel)}</strong><span>No workouts logged</span>`;
  }

  function getProgressionSuggestions() {
    return EXERCISES.filter((exercise) => {
      const records = state.workouts.filter((workout) => workout.location !== "home").slice().reverse().map((workout) => workout.exercises.find((entry) => entry.name === exercise.name)).filter(Boolean);
      if (records.length < 2) return false;
      return records.slice(0, 2).every((record) => record.controlled === true && record.sets.length === 3 && record.sets.every((set) => set.done && Number(set.reps) === 10 && Number(set.rir) >= 2));
    }).map((exercise) => exercise.name);
  }

  function renderAll() {
    renderHeader();
    renderDashboard();
    renderPlan();
    renderTracking();
    renderLibrary();
    renderExercisePicker();
    renderFeedback();
    renderReleaseNotes();
  }

  function renderView(name) {
    renderHeader();
    if (name === "dashboard") renderDashboard();
    if (name === "plan") renderPlan();
    if (name === "library") {
      renderLibrary();
      renderExercisePicker();
    }
    if (name === "tracking") renderTracking();
    if (name === "feedback") renderFeedback();
    if (name === "admin") renderAdmin();
  }

  function showView(name) {
    if (activeWorkout && name !== "workout") {
      const message = activeWorkout.mode === "review"
        ? "Leave this workout review? You will need to start again before your session."
        : activeWorkout.mode === "quick-log"
          ? "Leave the after-workout log? It will not be saved."
          : "Leave your current workout? Your checked sets won't be saved until you finish.";
      const leave = window.confirm(message);
      if (!leave) return;
      stopTimer();
      activeWorkout = null;
    }
    document.querySelectorAll(".view").forEach((view) => view.classList.toggle("active", view.id === `${name}-view`));
    document.querySelectorAll("[data-view]").forEach((button) => {
      const active = button.dataset.view === name;
      button.classList.toggle("active", active);
      if (button.classList.contains("nav-link")) {
        if (active) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
      }
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (name !== "workout") renderView(name);
    if (name === "feedback") void loadFeedback(true);
    if (name === "admin") { void loadAdminControls(true); void loadDeployRuns(); }
  }

  function startWorkout(session) {
    stopTimer();
    const trainingStyle = state.trainingStyle;
    const location = getTrainingLocation(trainingStyle);
    const activeRoutine = routineById(state.activeRoutineId);
    activeWorkout = { session: session || (state.workouts.length % 2 === 0 ? "A" : "B"), location, trainingStyle, mode: "review", index: 0, exercises: getWorkoutExercises(location, trainingStyle), sets: {}, controlled: {}, startedAt: Date.now(), sessionMinutes: activeRoutine?.sessionMinutes || (trainingStyle === "strength" && location === "gym" ? 35 : 25), weightUnit: activeRoutine?.weightUnit || state.weightUnit, finished: false };
    renderWorkout();
    showView("workout");
  }

  function getCurrentExercise() {
    if (!activeWorkout || activeWorkout.index < 2 || activeWorkout.index >= activeWorkout.exercises.length + 2) return null;
    return activeWorkout.exercises[activeWorkout.index - 2];
  }

  function renderWorkout() {
    if (!activeWorkout) return;
    const content = document.getElementById("workout-content");
    const session = activeWorkout.session;
    const cardio = getCardio(session, activeWorkout.location, activeWorkout.trainingStyle);
    document.getElementById("workout-session-chip").textContent = `${getTrainingStyleLabel(activeWorkout.trainingStyle, activeWorkout.location).toUpperCase()} · SESSION ${session} · ${cardio.name.toUpperCase()}`;
    const earlySaveButton = document.getElementById("save-workout-early");
    earlySaveButton.hidden = activeWorkout.mode !== "guided";
    if (activeWorkout.mode === "review") {
      renderWorkoutReview(content);
      return;
    }
    if (activeWorkout.mode === "focus") {
      const exerciseList = activeWorkout.exercises.map((exercise) => `<li>${esc(exercise.name)} · ${exercise.setCount} × ${esc(exercise.repLabel)}${exercise.weight !== null && exercise.weight !== undefined && exercise.weight !== "" ? ` · ${exercise.weight} ${esc(activeWorkout.weightUnit)}` : ""}</li>`).join("");
      content.innerHTML = `<div class="card focus-session-card">
        <span class="completion-mark" aria-hidden="true">✳</span>
        <div class="session-safety review-safety-banner" role="region" aria-label="Important safety guidance before you start"><span class="safety-icon" aria-hidden="true">!</span><div><strong>Look after you.</strong> Stop immediately and seek medical help for chest pain, pressure, dizziness, unusual breathlessness, or a racing heartbeat. Stop that movement if you feel sharp pain, painful clicking, numbness, or tingling. Before each machine, confirm the selector pin is secure and wipe equipment after use. This app is a workout companion, not medical advice.</div></div>
        <p class="eyebrow">YOUR SESSION IS READY</p>
        <h1>Focus on your workout.<br><em>We’ll log it after.</em></h1>
        <p class="focus-session-copy">Put your device away while you move. When you’re finished, come back to mark what you did and optionally add sets, reps, and load.</p>
        <div class="focus-session-overview"><strong>${activeWorkout.exercises.length} planned exercises</strong><ul>${exerciseList}</ul></div>
        <div class="focus-session-actions">
          <button class="button button-dark" data-finish-focus>Finish workout &amp; log <span aria-hidden="true">→</span></button>
          <button class="button button-outline" data-start-guided>Use guided step-by-step instead</button>
        </div>
      </div>`;
      return;
    }
    if (activeWorkout.mode === "quick-log") {
      renderQuickWorkoutLog(content);
      return;
    }
    if (activeWorkout.finished) {
      const doneSets = Object.values(activeWorkout.sets).flat().filter((set: any) => set.done).length;
      const totalSets = activeWorkout.exercises.reduce((total, exercise) => total + getSetCount(exercise), 0);
      const minutes = Math.max(1, Math.round((Date.now() - activeWorkout.startedAt) / 60000));
      content.innerHTML = `<div class="card session-complete"><span class="completion-mark" aria-hidden="true">✓</span><p class="eyebrow">YOU SHOWED UP</p><h1>That counts.<br><em>All of it.</em></h1><p>You made time for yourself and moved your body. That's worth celebrating — whether or not every set was finished.</p><div class="completion-stats"><div><strong>${doneSets}/${totalSets}</strong><span>sets checked</span></div><div><strong>${minutes}</strong><span>minutes here</span></div></div><button class="button button-dark" data-complete-workout>Save this session <span aria-hidden="true">↗</span></button></div>`;
      return;
    }
    const index = activeWorkout.index;
    const total = activeWorkout.exercises.length + 3;
    const percent = index / total * 100;
    if (index === 0) {
      const isTreadmill = cardio.name.toLowerCase().includes("treadmill");
      const inclineControl = isTreadmill ? `<div class="incline-control"><label for="treadmill-incline">Treadmill incline <span id="incline-value">0%</span></label><input id="treadmill-incline" type="range" min="0" max="12" step="0.5" value="0" aria-describedby="incline-help"><small id="incline-help">Starts flat. Increase only if it feels easy and comfortable; otherwise stay at 0%.</small></div>` : "";
      content.innerHTML = `<div class="workout-heading"><div><p class="eyebrow">YOUR WARM-UP · STEP 1 OF ${total}</p><h1>Easy does it.</h1></div><p class="welcome-copy">${cardio.cue}</p></div><div class="workout-progress"><span style="width:${percent}%"></span></div><div class="workout-layout"><article class="card exercise-panel"><div class="exercise-top"><span class="exercise-tag">CARDIO · ${cardio.duration}</span><span class="exercise-count"><strong>01</strong> / ${total}</span></div><h2>${cardio.name}</h2><p class="exercise-load"><strong>${cardio.details}</strong></p>${inclineControl}<div class="exercise-demo">${gatedCardioDemo(session, activeWorkout.location)}<span class="demo-caption">EASY, CONVERSATIONAL PACE</span></div><div class="form-cues"><p class="eyebrow">A FEW GENTLE REMINDERS</p><ul class="cue-list"><li>Start slow and settle into a pace that feels comfortable.</li><li>You should be able to talk while you're moving.</li>${isTreadmill ? "<li>Start flat; use a safe walking alternative if you don't have a treadmill.</li>" : "<li>Keep the resistance easy while you learn the machine.</li>"}</ul></div></article><aside class="workout-side"><article class="card mobility-panel"><p class="eyebrow">NEXT UP · 2–3 MIN</p><h2>Wake up gently.</h2><p>Move through these at an easy pace. Keep every movement comfortable and pain-free.</p><div class="mobility-moves"><span>Arm circles</span><span>Shoulder rolls</span><span>Torso twists</span><span>Shallow hip hinges</span><span>Easy knee bends</span></div></article><article class="card finish-card"><span class="finish-symbol" aria-hidden="true">↗</span><h2>Ready to move on?</h2><p>Take your time. When your warm-up feels good, continue to the mobility check-in.</p><button class="button button-dark" data-next>Warm-up complete <span aria-hidden="true">→</span></button></article><div class="session-safety"><span class="safety-icon" aria-hidden="true">!</span><p><strong>Stop if you feel unwell.</strong> Pause for chest discomfort, dizziness, unusual breathlessness, or sharp pain.</p></div></aside></div>`;
      content.querySelector(".exercise-panel").insertAdjacentHTML("beforeend", renderVideoSearchLink(cardio));
      const profileReminder = renderProfileSafetyReminder();
      if (profileReminder) content.querySelector(".workout-side").insertAdjacentHTML("afterbegin", profileReminder);
      return;
    }

    function renderWorkoutReview(reviewContent) {
      const exerciseRows = activeWorkout.exercises.map((exercise, index) => {
        const id = getExerciseTemplateId(exercise);
        const metric = getExerciseMetrics(exercise);
        const reviewRows = metricFieldsFor(exercise).map((name) => {
          const config = {
            sets: { label: "Sets", max: 20 },
            reps: { label: "Reps", max: 99 },
            weight: { label: `Load (${activeWorkout.weightUnit})`, max: 1500, step: "0.1" },
            duration: { label: "Minutes", max: 1440 },
            distance: { label: "Distance", max: 1000, step: "0.1" },
            speed: { label: "Speed", max: 1000, step: "0.1" },
            rest: { label: "Rest seconds", max: 1800 }
          }[name];
          return metricField(name, metric[name], activeWorkout.weightUnit, "review-field", config.max, config.step);
        }).join("");
        return `<article class="card review-exercise" data-review-exercise="${esc(id)}">
          <span class="exercise-number">${index + 1}</span>
          <label class="review-exercise-toggle"><input type="checkbox" data-review-include checked><span><strong>${esc(exercise.name)}</strong><small>Recommended starting point · adjust or remove for this session</small></span></label>
          <div class="review-metrics">${reviewRows}</div>
        </article>`;
      }).join("");
      const profileReminder = renderProfileSafetyReminder();
      reviewContent.innerHTML = `<div class="review-workout-heading">
        <p class="eyebrow">BEFORE YOU BEGIN</p><h1>Review your full routine.</h1>
        <p class="welcome-copy">Confirm every planned exercise and adjust the optional starting values. You can leave load, time, distance, speed, and rest blank. No values increase automatically.</p>
        <p class="routine-guidance">Beginner-first set and rep suggestions use the app's existing exercise guidance; they are not individualized by age, experience, or health. Weight and machine settings are not prescribed; ask a qualified instructor if unsure.</p>
      </div>
      <div class="session-safety review-safety-banner" role="region" aria-label="Important safety guidance before you start"><span class="safety-icon" aria-hidden="true">!</span><div><strong>Look after you.</strong> Stop immediately and seek medical help for chest pain, pressure, dizziness, unusual breathlessness, or a racing heartbeat. Stop that movement if you feel sharp pain, painful clicking, numbness, or tingling. Before each machine, confirm the selector pin is secure and wipe equipment after use. This app is a workout companion, not medical advice.</div></div>${profileReminder || ""}
      <form class="review-workout-form" id="workout-review-form">
        <label class="review-session-time">Session estimate (minutes)<input type="number" min="5" max="240" step="1" value="${esc(String(activeWorkout.sessionMinutes || 30))}" data-review-session-time></label>
        <div class="review-exercise-list">${exerciseRows}</div>
        <div class="review-workout-actions"><button class="button button-dark" type="submit">Confirm &amp; start session <span aria-hidden="true">→</span></button></div>
      </form>`;
      const form = reviewContent.querySelector("#workout-review-form");
      form.addEventListener("change", (event) => {
        if (event.target.matches("[data-review-include]")) {
          event.target.closest(".review-exercise").querySelectorAll("[data-review-field]").forEach((input) => { input.disabled = !event.target.checked; });
        }
      });
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const selected = [...form.querySelectorAll(".review-exercise")].filter((row) => row.querySelector("[data-review-include]").checked);
        if (!selected.length) {
          showToast("Choose at least one exercise before starting.");
          return;
        }
        activeWorkout.exercises = selected.map((row) => {
          const original = activeWorkout.exercises.find((exercise) => getExerciseTemplateId(exercise) === row.dataset.reviewExercise);
          const values = Object.fromEntries([...row.querySelectorAll("[data-review-field]")].map((input) => [input.dataset.reviewField, input.value === "" ? null : Number(input.value)]));
          const metric = { ...getExerciseMetrics(original), ...values };
          return {
            ...original,
            setCount: metric.sets ?? getSetCount(original),
            repLabel: metric.reps === null ? original.repLabel : String(metric.reps),
            weight: metric.weight,
            duration: metric.duration,
            distance: metric.distance,
            speed: metric.speed,
            rest: metric.rest
          };
        });
        activeWorkout.sessionMinutes = Number(form.querySelector("[data-review-session-time]").value) || activeWorkout.sessionMinutes;
        activeWorkout.mode = "focus";
        renderWorkout();
      });
    }

    function renderQuickWorkoutLog(content) {
      const duration = Math.max(1, Math.round(((activeWorkout.finishedAt || Date.now()) - activeWorkout.startedAt) / 60000));
      const exerciseRows = activeWorkout.exercises.map((exercise, index) => {
        const setCount = getSetCount(exercise);
        const reps = getTargetReps(exercise);
        const metric = getExerciseMetrics(exercise);
        const placeholders = {
          sets: String(setCount),
          reps: String(reps),
          weight: metric.weight,
          duration: metric.duration,
          distance: metric.distance,
          speed: metric.speed,
          rest: metric.rest
        };
        const quickRows = metricFieldsFor(exercise).map((name) => {
          const config = {
            sets: { label: "Sets", max: 20, placeholder: placeholders.sets },
            reps: { label: "Reps per set", max: 99, placeholder: placeholders.reps },
            weight: { label: `Load (${activeWorkout.weightUnit}) · optional`, max: 1500, step: "0.1", placeholder: placeholders.weight },
            duration: { label: "Minutes", max: 1440, placeholder: placeholders.duration },
            distance: { label: "Distance", max: 1000, step: "0.1", placeholder: placeholders.distance },
            speed: { label: "Speed", max: 1000, step: "0.1", placeholder: placeholders.speed },
            rest: { label: "Rest seconds", max: 1800, placeholder: placeholders.rest }
          }[name];
          return metricField(name, metric[name], activeWorkout.weightUnit, "quick-field", config.max, config.step, config.label, config.placeholder);
        }).join("");
        return `<article class="card quick-log-exercise" data-quick-log-index="${index}">
          <span class="exercise-number">${index + 1}</span>
          <label class="quick-log-complete"><input type="checkbox" data-quick-complete><span><strong>${esc(exercise.name)}</strong><small>Mark this exercise completed</small></span></label>
          <div class="quick-log-fields">${quickRows}</div>
        </article>`;
      }).join("");
      content.innerHTML = `<div class="quick-log-heading">
          <p class="eyebrow">SESSION COMPLETE · ${duration} MIN</p>
          <h1>Log what you did.<br><em>Keep it simple.</em></h1>
          <p class="welcome-copy">Check off completed exercises. Add sets, reps, and load if you remember; those details are optional.</p>
        </div>
        <form class="quick-log-form" id="quick-workout-log">
          <div class="quick-log-toolbar"><label>Session minutes<input type="number" min="1" max="1440" step="1" inputmode="numeric" data-quick-session-minutes value="${duration}"></label><button class="text-button" type="button" data-mark-all-done>Mark all completed</button></div>
          <div class="quick-log-list">${exerciseRows}</div>
          ${featureEnabled("post-workout-review") ? `<div class="quick-log-reflection">
            <p class="eyebrow">REFLECT · OPTIONAL</p>
            <label>How did that feel?<select data-quick-feel><option value="">Prefer not to say</option><option value="easy">Easy</option><option value="ok">About right</option><option value="challenging">Challenging</option><option value="sore">Very sore</option></select></label>
            <label>What went well?<textarea data-quick-went-well maxlength="300" rows="2" placeholder="e.g. Leg press felt smooth; finished all sets."></textarea></label>
            <label>What could you improve next time?<textarea data-quick-improve maxlength="300" rows="2" placeholder="e.g. Rest a little longer between row sets."></textarea></label>
          </div>` : ""}
          <div class="quick-log-submit"><button class="button button-dark" type="submit">Save session <span aria-hidden="true">✓</span></button></div>
        </form>`;
      content.querySelector("#quick-workout-log").addEventListener("submit", (event) => {
        event.preventDefault();
        void persistWorkout();
      });
    }
    if (index === 1) {
      const coreIds = new Set(getCoreExercises(activeWorkout.location, activeWorkout.trainingStyle).map(getExerciseTemplateId));
      const coreExercises = activeWorkout.exercises.filter((exercise) => coreIds.has(getExerciseTemplateId(exercise)));
      const addOns = activeWorkout.exercises.filter((exercise) => !coreIds.has(getExerciseTemplateId(exercise)));
      const addOnMessage = addOns.length ? ` ${addOns.length} optional add-on${addOns.length === 1 ? " is" : "s are"} included with the settings you reviewed.` : "";
      const addOnChips = addOns.map((exercise) => `<span>${esc(exercise.name)}</span>`).join("");
      const coreDescription = activeWorkout.trainingStyle === "boxercise"
        ? `${coreExercises.length} low-impact, non-contact drills · beginner set/rep guidance shown before starting.`
        : activeWorkout.trainingStyle === "bodyweight"
          ? `${coreExercises.length} bodyweight movements · beginner set/rep guidance shown before starting.`
          : activeWorkout.location === "home" ? `${coreExercises.length} home strength movements · settings reviewed before starting.` : `${coreExercises.length} machines · settings reviewed before starting.`;
      const restDescription = activeWorkout.location === "home" ? "Rest 45–90 sec between sets and take 1.5–2 minutes between movements." : "Rest 45–60 sec between most sets, 60–90 sec on leg press, and 1.5–2 minutes between machines.";
      const equipmentPrompt = activeWorkout.trainingStyle === "boxercise"
        ? "<strong>Non-contact only:</strong> clear a non-slip space; use no bag, weights, sparring, jumping or forceful punches."
        : activeWorkout.location === "home" ? "<strong>Check your space:</strong> use a stable chair or bench and clear the floor before starting." : "<strong>First time on a machine?</strong> Ask a gym instructor to show you the seat, pin and safe range.";
      content.innerHTML = `<div class="workout-heading"><div><p class="eyebrow">MOBILITY · STEP 2 OF ${total}</p><h1>Find your range.</h1></div><p class="welcome-copy">A couple minutes is enough. These easy movements are a warm hello to your joints — not a stretch test.</p></div><div class="workout-progress"><span style="width:${percent}%"></span></div><div class="workout-layout"><article class="card exercise-panel"><div class="exercise-top"><span class="exercise-tag">GENTLE MOVEMENT · 2–3 MIN</span><span class="exercise-count"><strong>02</strong> / ${total}</span></div><h2>A little mobility.</h2><p class="exercise-load"><strong>Keep it shallow &amp; easy</strong></p><div class="exercise-demo">${gatedMobilityDemo()}<span class="demo-caption">MOVE WITHOUT PAIN</span></div>${renderJointComfortCue()}<div class="form-cues"><p class="eyebrow">MOVE WITH EASE</p><ul class="cue-list"><li>Arm circles and shoulder rolls — small, relaxed movements.</li><li>Gentle torso twists without forcing your range.</li><li>Shallow hip hinges and knee bends, only as comfortable.</li></ul></div></article><aside class="workout-side"><article class="card mobility-panel"><p class="eyebrow">YOUR CORE ROUTINE</p><h2>${coreDescription}</h2><p>${restDescription} Use a comfortable, controlled pace.${esc(addOnMessage)}</p>${addOnChips ? `<div class="selected-exercise-chips">${addOnChips}</div>` : ""}<button class="text-button mobility-picker-button" data-open-exercise-picker>Choose exercises <span aria-hidden="true">↗</span></button></article><article class="card finish-card"><span class="finish-symbol" aria-hidden="true">✓</span><h2>You're ready.</h2><p>Choose a movement, check your setup and move through one exercise at a time.</p><button class="button button-dark" data-next>Start with ${esc(activeWorkout.exercises[0].name)} <span aria-hidden="true">→</span></button></article><div class="session-safety"><span class="safety-icon" aria-hidden="true">!</span><p>${equipmentPrompt}</p></div></aside></div>`;
      return;
    }
    if (index < total - 1) {
      renderExerciseStep(content, index, total);
      enhanceRestTimer(content);
      return;
    }
    const timing = activeWorkout.location === "home" ? "A short home session may take around 20–30 minutes, depending on your pace and rest. Add-ons take extra time." : "Plan roughly 35–40 minutes for the session in the gym; allow 50–60 minutes if setup and rests take longer.";
    const hygiene = activeWorkout.location === "home" ? "Keep your floor space clear and put weights down carefully." : "Drink water and wipe down machines before you leave.";
    content.innerHTML = `<div class="workout-heading"><div><p class="eyebrow">COOL-DOWN · STEP ${total} OF ${total}</p><h1>Ease back out.</h1></div><p class="welcome-copy">Finish with a few gentle stretches, a drink of water, and a moment to notice how you feel.</p></div><div class="workout-progress"><span style="width:${percent}%"></span></div><div class="workout-layout"><article class="card exercise-panel"><div class="exercise-top"><span class="exercise-tag">COOL-DOWN · ABOUT 5 MIN</span><span class="exercise-count"><strong>${String(total).padStart(2, "0")}</strong> / ${total}</span></div><h2>Leave some room to breathe.</h2><p class="exercise-load"><strong>Easy, comfortable stretches</strong></p><div class="exercise-demo">${gatedMobilityDemo()}<span class="demo-caption">NO BOUNCING · NO PAIN</span></div>${renderJointComfortCue()}<div class="form-cues"><p class="eyebrow">A QUIET FINISH</p><ul class="cue-list"><li>Choose a few gentle stretches for the muscles you used.</li><li>Hold only to a comfortable, gentle stretch; never pull or force a joint farther.</li><li>Drink some water and notice how your body feels.</li></ul></div></article><aside class="workout-side"><article class="card mobility-panel"><p class="eyebrow">A NOTE ON TIMING</p><h2>You set the pace.</h2><p>${timing} A slower pace is completely fine.</p></article><article class="card finish-card"><span class="finish-symbol" aria-hidden="true">✳</span><h2>That's your session.</h2><p>Check off any stretches you did, then save your visit to your history.</p><button class="button button-dark" data-finish>Finish &amp; save <span aria-hidden="true">✓</span></button></article><div class="session-safety"><span class="safety-icon" aria-hidden="true">!</span><p><strong>${hygiene}</strong> Take care as you finish.</p></div></aside></div>`;
  }

  function renderExerciseStep(content, index, total) {
    const exerciseIndex = index - 2;
    const exercise = activeWorkout.exercises[exerciseIndex];
    const setCount = getSetCount(exercise);
    const targetReps = getTargetReps(exercise);
    const targetDescription = exercise.repLabel || String(targetReps);
    const knownWeight = appData.exerciseWeightKg(exercise);
    const rows = activeWorkout.sets[exercise.name] || Array.from({ length: setCount }, () => ({ reps: Number(targetReps), rir: 2, done: false, weightKg: knownWeight }));
    rows.forEach((row) => {
      if (row.weightKg === undefined) row.weightKg = knownWeight;
    });
    activeWorkout.sets[exercise.name] = rows;
    const rest = exercise.rest || (exerciseIndex === 2 ? "60–90 sec between sets" : "45–60 sec between sets");
    const equipment = exercise.category || exercise.machine;
    const formReminder = activeWorkout.location === "home"
      ? "Check that nearby furniture and equipment are stable; clear the floor before moving."
      : exercise.category ? "Use a comfortable range; ask an instructor if setup is unfamiliar." : "Selector pin secure, hydration nearby, wipe the machine after.";
    const styleLabel = activeWorkout.trainingStyle === "boxercise" ? "BOXERCISE" : activeWorkout.trainingStyle === "bodyweight" ? "BODYWEIGHT" : "STRENGTH";
    content.innerHTML = `<div class="workout-heading"><div><p class="eyebrow">${styleLabel} · STEP ${index + 1} OF ${total}</p><h1>One rep at a time.</h1></div><p class="welcome-copy">${setCount} sets of ${esc(targetDescription)} at a comfortable pace. Take your time between sets and between exercises. You can always pause or stop.</p></div><div class="workout-progress"><span style="width:${index / total * 100}%"></span></div><div class="workout-layout"><article class="card exercise-panel"><div class="exercise-top"><span class="exercise-tag">${esc(equipment)} · ${setCount} × ${esc(targetDescription)}</span><span class="exercise-count"><strong>${String(exerciseIndex + 3).padStart(2, "0")}</strong> / ${total}</span></div><h2>${esc(exercise.name)}</h2>${exercise.muscleGroup ? `<span class="muscle-target-badge">Focus: ${esc(exerciseMuscleLabels(exercise).join(" · "))}</span>` : ""}<span class="exercise-load${exercise.warning ? " warning" : ""}"><strong>${esc(exercise.load)}</strong></span><div class="exercise-demo">${gatedExerciseDemo(exercise.demo, exercise.muscleGroup)}<span class="demo-caption">CONTROLLED · COMFORTABLE RANGE</span></div>${renderJointComfortCue()}<div class="form-cues"><p class="eyebrow">SET UP &amp; MOVE WELL</p><ul class="cue-list">${exercise.cues.map((cue) => `<li>${esc(cue)}</li>`).join("")}</ul><p class="breath-tip"><strong>Breathing &amp; tempo:</strong> ${esc(exercise.breath)} ${esc(formReminder)}</p>${renderVariationList(exercise)}${renderVideoSearchLink(exercise)}</div></article><aside class="workout-side"><article class="card sets-panel"><div class="card-heading"><div><p class="eyebrow">YOUR SETS</p><h2>Log your reps.</h2></div><span class="exercise-count">${rows.filter((row) => row.done).length}/${setCount} ✓</span></div><p class="sets-help">Mark each completed set. RIR = reps you feel you could still do; aim to finish with 2 or more in reserve. ${esc(rest)}.</p><div class="set-labels${knownWeight === null ? "" : " has-weight"}"><span>SET</span><span>REPS</span><span>REPS LEFT</span>${knownWeight === null ? "" : "<span>KG</span>"}<span>✓</span></div>${rows.map((row, setIndex) => `<div class="set-row" data-set-row="${setIndex}"><span class="set-label">Set ${setIndex + 1}</span><label><span class="visually-hidden">Set ${setIndex + 1} reps</span><input type="number" min="0" max="99" inputmode="numeric" value="${esc(row.reps)}" data-set-field="reps" data-set-index="${setIndex}" aria-label="Set ${setIndex + 1} repetitions"></label><label><span class="visually-hidden">Set ${setIndex + 1} reps in reserve</span><input type="number" min="0" max="20" inputmode="numeric" value="${esc(row.rir)}" data-set-field="rir" data-set-index="${setIndex}" aria-label="Set ${setIndex + 1} reps left in reserve"></label>${knownWeight === null ? "" : `<label><span class="visually-hidden">Set ${setIndex + 1} load in kilograms</span><input class="set-weight" type="number" min="0" max="500" step="0.5" inputmode="decimal" value="${esc(row.weightKg)}" data-set-field="weightKg" data-set-index="${setIndex}" aria-label="Set ${setIndex + 1} load in kilograms"></label>`}<input class="set-done" type="checkbox" ${row.done ? "checked" : ""} data-set-field="done" data-set-index="${setIndex}" aria-label="Mark set ${setIndex + 1} completed"></div>`).join("")}<label class="controlled-check"><input type="checkbox" data-controlled-exercise="${esc(exercise.name)}" ${activeWorkout.controlled[exercise.name] ? "checked" : ""}><span>I kept all ${setCount} sets smooth and controlled.</span></label><div class="workout-actions"><button class="button button-outline" data-prev>Previous</button><button class="button button-dark" data-next>${exerciseIndex === activeWorkout.exercises.length - 1 ? "Cool down" : "Next exercise"} <span aria-hidden="true">→</span></button></div></article>${featureEnabled("rest-timer") ? `<article class="card timer-card"><div class="timer-copy"><p class="eyebrow">REST TIMER</p><p>1.5–2 min between exercises</p></div><span class="timer-readout" id="timer-readout">01:00</span><button class="button button-outline" data-timer="60">Start 1 min</button></article>` : ""}<div class="session-safety"><span class="safety-icon" aria-hidden="true">!</span><p><strong>Sharp pain, numbness or painful clicking?</strong> Stop that movement. Ask an instructor to check the setup before trying again.</p></div></aside></div>`;
    content.querySelector(".form-cues").insertAdjacentHTML("beforeend", renderGripReminder(exercise));
  }

  function enhanceRestTimer(content) {
    const timerCard = content.querySelector(".timer-card");
    const startButton = timerCard && timerCard.querySelector("[data-timer]");
    if (!startButton) return;
    const select = document.createElement("select");
    select.id = "timer-duration";
    select.setAttribute("aria-label", "Rest timer duration");
    [["45", "45 sec"], ["60", "1 min"], ["90", "1 min 30 sec"], ["120", "2 min"]].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      if (value === "60") option.selected = true;
      select.append(option);
    });
    timerCard.insertBefore(select, startButton);
    startButton.textContent = "Start";
    timerRemaining = 60;
  }

  function handleSetChange(event) {
    if (event.target.id === "treadmill-incline" && activeWorkout) {
      activeWorkout.treadmillIncline = Number(event.target.value);
      const inclineValue = document.getElementById("incline-value");
      if (inclineValue) inclineValue.textContent = `${Number(event.target.value)}%`;
      return;
    }
    if (event.target.id === "timer-duration") {
      if (!timerInterval) {
        timerRemaining = Number(event.target.value) || 60;
        const readout = document.getElementById("timer-readout");
        if (readout) readout.textContent = `${String(Math.floor(timerRemaining / 60)).padStart(2, "0")}:${String(timerRemaining % 60).padStart(2, "0")}`;
      }
      return;
    }
    if (event.target.matches("[data-controlled-exercise]") && activeWorkout) {
      activeWorkout.controlled[event.target.dataset.controlledExercise] = event.target.checked;
      return;
    }
    if (!activeWorkout || !event.target.matches("[data-set-field]")) return;
    const exercise = getCurrentExercise();
    if (!exercise) return;
    const index = Number(event.target.dataset.setIndex);
    const field = event.target.dataset.setField;
    const sets = activeWorkout.sets[exercise.name];
    if (!sets || !sets[index]) return;
    if (field === "done") sets[index].done = event.target.checked;
    else {
      const value = Number(event.target.value);
      sets[index][field] = Number.isFinite(value) && value >= 0 ? value : 0;
    }
    const count = document.querySelector(".sets-panel .exercise-count");
    if (count) count.textContent = `${sets.filter((set) => set.done).length}/${getSetCount(exercise)} ✓`;
  }

  function nextStep() {
    if (!activeWorkout) return;
    activeWorkout.index = Math.min(activeWorkout.index + 1, activeWorkout.exercises.length + 2);
    stopTimer();
    renderWorkout();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function previousStep() {
    if (!activeWorkout) return;
    activeWorkout.index = Math.max(0, activeWorkout.index - 1);
    stopTimer();
    renderWorkout();
  }

  function finishWorkout() {
    if (!activeWorkout) return;
    if (activeWorkout.mode === "focus") {
      activeWorkout.mode = "quick-log";
      activeWorkout.finishedAt = Date.now();
      activeWorkout.finished = true;
      stopTimer();
      renderWorkout();
      return;
    }
    activeWorkout.finished = true;
    activeWorkout.finishedAt = Date.now();
    stopTimer();
    renderWorkout();
  }

  async function persistWorkout() {
    if (!activeWorkout) return;
    let exercises;
    if (activeWorkout.mode === "quick-log") {
      const form = document.getElementById("quick-workout-log");
      if (!form || !form.reportValidity()) return;
      const entries = activeWorkout.exercises.map((_, index) => {
        const row = form.querySelector(`[data-quick-log-index="${index}"]`);
        return {
          completed: row.querySelector("[data-quick-complete]").checked,
          sets: row.querySelector('[data-quick-field="sets"]')?.value ?? "",
          reps: row.querySelector('[data-quick-field="reps"]')?.value ?? "",
          weight: row.querySelector('[data-quick-field="weight"]')?.value ?? "",
          duration: row.querySelector('[data-quick-field="duration"]')?.value ?? "",
          distance: row.querySelector('[data-quick-field="distance"]')?.value ?? "",
          speed: row.querySelector('[data-quick-field="speed"]')?.value ?? "",
          rest: row.querySelector('[data-quick-field="rest"]')?.value ?? ""
        };
      });
      exercises = createQuickWorkoutLog(activeWorkout.exercises, entries);
    } else {
      exercises = activeWorkout.exercises.map((exercise) => ({
        name: exercise.name,
        controlled: Boolean(activeWorkout.controlled[exercise.name]),
        sets: (activeWorkout.sets[exercise.name] || Array.from({ length: getSetCount(exercise) }, () => ({ reps: Number(getTargetReps(exercise)), rir: 0, done: false }))).map((set) => {
          const weight = Number(set.weightKg);
          return {
            reps: Number(set.reps) || 0,
            rir: Number(set.rir) || 0,
            done: Boolean(set.done),
            weightKg: Number.isFinite(weight) && weight >= 0 ? weight : null
          };
        })
      }));
    }
    const doneSets = exercises.reduce((total, exercise) => total + exercise.sets.filter((set) => set.done).length, 0);
    const totalSets = exercises.reduce((total, exercise) => total + exercise.sets.length, 0);
    const doneExercises = exercises.filter((exercise) => exercise.completed).length;
    const elapsedMinutes = Math.max(1, Math.round(((activeWorkout.finishedAt || Date.now()) - activeWorkout.startedAt) / 60000));
    const quickLogMinutes = activeWorkout.mode === "quick-log" ? Number(document.querySelector("[data-quick-session-minutes]")?.value) : null;
    const minutes = Number.isFinite(quickLogMinutes) && quickLogMinutes > 0 ? Math.min(1440, quickLogMinutes) : elapsedMinutes;
    const reflectionFeel = String(document.querySelector("[data-quick-feel]")?.value || "");
    const reflectionWell = String(document.querySelector("[data-quick-went-well]")?.value || "").trim().slice(0, 300);
    const reflectionImprove = String(document.querySelector("[data-quick-improve]")?.value || "").trim().slice(0, 300);
    state.workouts.push({ date: new Date(activeWorkout.finishedAt || Date.now()).toISOString(), session: activeWorkout.session, location: activeWorkout.location, trainingStyle: activeWorkout.trainingStyle, weightUnit: activeWorkout.weightUnit || state.weightUnit, minutes, exercises, completedSets: doneSets, feel: reflectionFeel, wentWell: reflectionWell, improve: reflectionImprove });
    state.workouts = state.workouts.slice(-200);
    activeWorkout = null;
    renderAll();
    showView("dashboard");
    const saved = await saveState(true);
    showToast(saved
      ? doneExercises === exercises.length ? "Session saved. You did it — take a moment to feel proud." : "Session saved. Every bit of movement counts."
      : "This session is not synced yet. Keep this page open and retry from your account menu.");
  }

  function startTimer(seconds) {
    if (timerInterval) window.clearInterval(timerInterval);
    timerInterval = null;
    if (Number.isFinite(seconds)) timerRemaining = seconds;
    const readout = document.getElementById("timer-readout");
    if (!readout) return;
    const button = document.querySelector("[data-timer]");
    const update = () => {
      const minutes = Math.floor(timerRemaining / 60);
      const secs = timerRemaining % 60;
      readout.textContent = `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    };
    update();
    if (button) button.textContent = "Pause";
    timerInterval = window.setInterval(() => {
      timerRemaining -= 1;
      update();
      if (timerRemaining <= 0) {
        window.clearInterval(timerInterval);
        timerInterval = null;
        if (button) button.textContent = "Start";
        showToast("Rest timer done — continue when you feel ready.");
        if (navigator.vibrate) navigator.vibrate(150);
      }
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) window.clearInterval(timerInterval);
    timerInterval = null;
    const selected = document.getElementById("timer-duration");
    timerRemaining = Number(selected && selected.value) || 60;
    const readout = document.getElementById("timer-readout");
    if (readout) readout.textContent = `${String(Math.floor(timerRemaining / 60)).padStart(2, "0")}:${String(timerRemaining % 60).padStart(2, "0")}`;
    const button = document.querySelector("[data-timer]");
    if (button) button.textContent = "Start";
  }

  function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(toastTimeout);
    toastTimeout = window.setTimeout(() => toast.classList.remove("show"), 3200);
  }

  function openSettings() {
    const themeSelect = document.getElementById("app-theme");
    if (!themeSelect.options.length) {
      themeSelect.innerHTML = THEME_OPTIONS.map(({ value, label }) => `<option value="${esc(value)}">${esc(label)}</option>`).join("");
    }
    themeSelect.value = themePreference;
    document.getElementById("goal-select").value = state.goal;
    document.getElementById("goal-custom").value = state.customGoal;
    document.getElementById("weekly-target").value = String(state.target);
    document.getElementById("profile-display-name").value = state.displayName || getProviderDisplayName().trim();
    document.getElementById("profile-age").value = state.age === null ? "" : String(state.age);
    document.getElementById("profile-weight").value = state.weight === null ? "" : String(state.weight);
    document.getElementById("profile-weight-unit").value = state.weightUnit;
    document.getElementById("health-consideration-options").innerHTML = HEALTH_CONSIDERATIONS.map(({ id, label }) => `
      <label class="health-option"><input type="checkbox" data-health-consideration="${esc(id)}" ${state.healthConsiderations.includes(id) ? "checked" : ""}><span>${esc(label)}</span></label>
    `).join("");
    document.getElementById("settings-experience-level").value = state.experienceLevel || "beginner";
    document.getElementById("settings-training-location").value = state.trainingLocation || "gym";
    updateRecommendationPreview();
    updateProfileSafetyNote();
    document.getElementById("settings-dialog").showModal();
  }

  function updateRecommendationPreview() {
    const preview = document.getElementById("settings-recommendation-preview");
    if (!preview) return;
    const level = sanitizeExperienceLevel(document.getElementById("settings-experience-level").value);
    const location = sanitizeTrainingLocation(document.getElementById("settings-training-location").value);
    const recommendation = getPlanRecommendation(level, location, getDefaultTrainingStyle(location));
    const dayLabel = recommendation.suggestedTarget >= 4 ? "up to 4-day" : "3-day";
    const focus = location === "home"
      ? (recommendation.defaultStyle === "bodyweight" ? "bodyweight" : "home strength")
      : "gym machines &amp; free weights";
    const article = level === "beginner" ? "a" : "an";
    preview.innerHTML = `<strong>Suggested:</strong> ${dayLabel} full-body routine tailored for ${article} ${esc(level)} ${focus} setup. ${esc(recommendation.notes[0])}`;
  }

  function updateProfileSafetyNote() {
    const age = Number(document.getElementById("profile-age").value);
    const selected = [...document.querySelectorAll("[data-health-consideration]:checked")].map((input) => input.dataset.healthConsideration);
    const hasHealthFlag = selected.some((id) => id !== "none");
    const under18 = Number.isInteger(age) && age > 0 && age < 18;
    const note = document.getElementById("profile-safety-note");
    const messages = [];
    if (under18) messages.push("Because you are under 18, involve a parent/guardian and clinician before starting.");
    if (hasHealthFlag) messages.push("You noted a health consideration; check with a clinician before starting or changing exercise.");
    note.textContent = messages.length ? `${messages.join(" ")} Your saved profile does not automatically adapt exercise or loads.` : "";
    note.hidden = messages.length === 0;
  }

  function downloadProgress() {
    const file = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), progress: state }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `exercise-app-progress-${toDateKey(new Date())}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function deleteAllAccountData() {
    if (!currentUser || !progressRepository) return;
    if (!window.confirm("Delete all saved workouts, goals, profile details, and exercise choices from your account? This cannot be undone. Your sign-in account will remain active.")) return;
    await flushPendingSave();
    try {
      const { error } = await progressRepository.delete(currentUser.id);
      if (error) throw error;
    } catch (error) {
      console.error("Could not delete this account's progress.", error);
      showToast("Your account data could not be deleted. Please try again.");
      return;
    }
    state = createDefaultState();
    activeWorkout = null;
    selectedPlanDay = SCHEDULE_3[0];
    renderAll();
    setSyncStatus("All saved progress was deleted from your account.", false);
    document.getElementById("account-menu").open = false;
    showToast("All saved progress was deleted.");
  }

  function removeWorkout(index) {
    const workout = state.workouts[index];
    if (!workout) return;
    const date = formatDate(workout.date, { month: "long", day: "numeric", year: "numeric" });
    if (!window.confirm(`Delete the ${sessionLabel(workout.session)} workout from ${date}? This cannot be undone.`)) return;
    state.workouts.splice(index, 1);
    renderAll();
    void saveState(true).then((saved) => showToast(saved ? "Workout removed from your history." : "Workout removed here, but the change could not sync."));
  }

  function clearWorkoutHistory() {
    if (!state.workouts.length) return;
    if (!window.confirm("Delete all workout sessions from your history? Your goals, profile details, and exercise choices will stay saved.")) return;
    state.workouts = [];
    historyExpanded = false;
    renderAll();
    void saveState(true).then((saved) => showToast(saved ? "Workout history cleared." : "History cleared here, but the change could not sync."));
  }

  // Slow-motion toggles are owned by the demo rig engine (src/ui/demo-rig.js).
  initDemoEngine();

  // Weather (dashboard card). Opt-in only: coordinates stay in the browser,
  // and only the weather result plus a timestamp is cached locally for 30 minutes.
  const WEATHER_CACHE_KEY = "gym-weather-cache-v1";
  const WEATHER_CACHE_TTL = 30 * 60 * 1000;

  function readWeatherCache() {
    try {
      const raw = window.localStorage.getItem(WEATHER_CACHE_KEY);
      if (!raw) return null;
      const cached = JSON.parse(raw);
      if (!cached || typeof cached.fetchedAt !== "number" || typeof cached.temperatureC !== "number") return null;
      if (Date.now() - cached.fetchedAt > WEATHER_CACHE_TTL) return null;
      return cached;
    } catch {
      return null;
    }
  }

  function writeWeatherCache(weather) {
    try {
      window.localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ ...weather, fetchedAt: Date.now() }));
    } catch {
      /* Storage unavailable (private mode); the card still works for this visit. */
    }
  }

  function renderWeatherCard(weather) {
    const icon = document.getElementById("weather-icon");
    const headline = document.getElementById("weather-headline");
    const detail = document.getElementById("weather-detail");
    if (!icon || !headline || !detail) return;
    const described = weather ? describeWeatherCode(weather.code) : null;
    const guidance = weather ? classifyWeather(weather) : null;
    icon.textContent = described ? described.icon : "◌";
    headline.textContent = weather
      ? `${Math.round(weather.temperatureC)}°C (feels like ${Math.round(weather.apparentC)}°C) — ${described.label}`
      : "Your local conditions will appear here.";
    if (guidance) {
      detail.hidden = false;
      detail.dataset.guidance = guidance.guidance;
      detail.textContent = guidance.tip;
    } else {
      detail.hidden = true;
      detail.removeAttribute("data-guidance");
    }
  }

  function initWeather() {
    const enable = document.getElementById("weather-enable");
    const status = document.getElementById("weather-status");
    if (!enable) return;
    const cached = readWeatherCache();
    if (cached) {
      renderWeatherCard(cached);
      enable.textContent = "Refresh";
      if (status) status.textContent = `Updated ${Math.max(1, Math.round((Date.now() - cached.fetchedAt) / 60000))} min ago.`;
    }
    enable.addEventListener("click", () => {
      if (!("geolocation" in navigator)) {
        if (status) status.textContent = "This browser can't share a location, so weather isn't available here.";
        return;
      }
      enable.disabled = true;
      if (status) status.textContent = "Looking up your weather…";
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            const weather = await fetchCurrentWeather(position.coords.latitude, position.coords.longitude);
            if (!weather) throw new Error("empty-response");
            writeWeatherCache(weather);
            renderWeatherCard(weather);
            enable.textContent = "Refresh";
            if (status) status.textContent = "Updated just now.";
          } catch {
            if (status) status.textContent = "Couldn't load the weather right now. Try again in a moment.";
          } finally {
            enable.disabled = false;
          }
        },
        (error) => {
          enable.disabled = false;
          if (status) {
            status.textContent = error && error.code === 1
              ? "Location permission was blocked. Allow location for this site to see the weather."
              : "Couldn't get your location. Check your browser settings and try again.";
          }
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: WEATHER_CACHE_TTL }
      );
    });
  }

  initWeather();

  document.addEventListener("click", (event) => {
    const target = event.target.closest("button");
    if (!target) return;
    if (target.dataset.applyRoutine) {
      applyRoutineTemplate(routineById(target.dataset.applyRoutine));
      return;
    }
    if (target.dataset.deleteRoutine) {
      const routine = routineById(target.dataset.deleteRoutine);
      if (!routine || !window.confirm(`Delete "${routine.name}"? This will not delete workout history.`)) return;
      state.routineTemplates = state.routineTemplates.filter((item) => item.id !== routine.id);
      if (state.activeRoutineId === routine.id) state.activeRoutineId = null;
      saveState();
      renderAll();
      showToast(`"${routine.name}" deleted.`);
      return;
    }
    if (target.dataset.calendarNav) {
      calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + Number(target.dataset.calendarNav), 1);
      selectedCalendarDate = toDateKey(calendarMonth);
      renderProgressCalendar();
      return;
    }
    if (target.dataset.calendarDate) {
      selectedCalendarDate = target.dataset.calendarDate;
      renderProgressCalendar();
      return;
    }
    if (target.dataset.deleteWorkout !== undefined) {
      removeWorkout(Number(target.dataset.deleteWorkout));
      return;
    }
    if (target.id === "clear-history") {
      clearWorkoutHistory();
      return;
    }
    if (target.id === "toggle-history") {
      historyExpanded = !historyExpanded;
      renderTracking();
      return;
    }
    if (target.id === "clear-account-data") {
      void deleteAllAccountData();
      return;
    }
    if (target.id === "show-release-notes" || target.id === "show-release-notes-visible") {
      renderReleaseNotes();
      document.getElementById("release-notes-dialog").showModal();
      return;
    }
    if (target.id === "refresh-feedback") {
      void loadFeedback(true);
      return;
    }
    if (target.id === "feedback-load-more") {
      void loadFeedback(false);
      return;
    }
    if (target.hasAttribute("data-save-feedback-review")) {
      void saveFeedbackReview(target);
      return;
    }
    if (target.id === "export-progress") {
      downloadProgress();
      return;
    }
    if (target.dataset.adminRefreshDeploys !== undefined) {
      deployRuns = null;
      void loadDeployRuns(true);
      return;
    }
    if (target.dataset.adminFlagToggle) {
      const key = target.dataset.adminFlagToggle;
      const next = !(featureFlags.has(key) ? featureFlags.get(key).enabled === true : true);
      void runAdminAction(() => adminRepository.saveFeatureFlag({ key, enabled: next }));
      return;
    }
    if (target.dataset.adminSetFlagToggle) {
      const value = target.dataset.adminSetFlagToggle;
      const separator = value.lastIndexOf("|");
      const key = value.slice(0, separator);
      const setId = value.slice(separator + 1);
      const setSetting = setFlags.get(setFlagMapKey(key, setId));
      const effective = setSetting
        ? setSetting.enabled === true
        : (featureFlags.has(key) ? featureFlags.get(key).enabled === true : true);
      void runAdminAction(() => adminRepository.saveSetFlag({ key, setId, enabled: !effective }));
      return;
    }
    if (target.dataset.adminSetFlagClear) {
      const value = target.dataset.adminSetFlagClear;
      const separator = value.lastIndexOf("|");
      void runAdminAction(() => adminRepository.deleteSetFlag({
        key: value.slice(0, separator),
        setId: value.slice(separator + 1),
      }));
      return;
    }
    if (target.dataset.adminMemberSave) {
      const key = target.dataset.adminMemberSave;
      const emailInput = document.querySelector(`[data-admin-member-email="${key}"]`);
      const enabledSelect = document.querySelector(`[data-admin-member-enabled="${key}"]`);
      void runAdminAction(async () => {
        const email = String(emailInput ? emailInput.value : "").trim().toLowerCase();
        const lookup = await adminRepository.findUserIdByEmail(email);
        if (lookup.error) throw lookup.error;
        const userId = lookup.data;
        if (!userId) throw new Error("No signed-up member was found with that email. They need an account first.");
        const saved = await adminRepository.saveFeatureOverride({ key, userId, enabled: enabledSelect ? enabledSelect.value === "true" : true });
        if (saved.error) throw saved.error;
        overrideEmails.set(featureOverrideId(userId, key), email);
      });
      return;
    }
    if (target.dataset.adminOverrideDelete) {
      const overrideId = target.dataset.adminOverrideDelete;
      const separator = overrideId.lastIndexOf("|");
      void runAdminAction(() => adminRepository.deleteFeatureOverride({
        key: overrideId.slice(0, separator),
        userId: overrideId.slice(separator + 1),
      }));
      return;
    }
    if (target.dataset.adminSetMembers) {
      const setId = target.dataset.adminSetMembers;
      if (adminSetMembersOpen.has(setId)) {
        adminSetMembersOpen.delete(setId);
      } else {
        adminSetMembersOpen.add(setId);
        if (!setMembersCache.has(setId)) {
          setMembersCache.set(setId, null);
          void adminRepository.listSetMembers(setId).then((result) => {
            setMembersCache.set(setId, result.error ? [] : (result.data || []));
            renderAdmin();
          });
        }
      }
      renderAdmin();
      return;
    }
    if (target.dataset.adminMemberAdd) {
      const setId = target.dataset.adminMemberAdd;
      const emailInput = document.querySelector(`[data-admin-add-email="${setId}"]`);
      void runAdminAction(async () => {
        const added = await adminRepository.addMemberToSet({ setId, email: String(emailInput ? emailInput.value : "").trim() });
        if (added.error) throw added.error;
        const members = await adminRepository.listSetMembers(setId);
        setMembersCache.set(setId, members.error ? [] : (members.data || []));
      });
      return;
    }
    if (target.dataset.adminMemberRemove) {
      const value = target.dataset.adminMemberRemove;
      const separator = value.lastIndexOf("|");
      const setId = value.slice(0, separator);
      void runAdminAction(async () => {
        const removed = await adminRepository.removeMemberFromSet({ setId, userId: value.slice(separator + 1) });
        if (removed.error) throw removed.error;
        const members = await adminRepository.listSetMembers(setId);
        setMembersCache.set(setId, members.error ? [] : (members.data || []));
      });
      return;
    }
    if (target.dataset.adminSetDelete) {
      if (target.dataset.confirm !== "1") {
        target.dataset.confirm = "1";
        target.textContent = "Confirm delete";
        return;
      }
      const setId = target.dataset.adminSetDelete;
      void runAdminAction(async () => {
        const deleted = await adminRepository.deleteUserSet({ id: setId });
        if (deleted.error) throw deleted.error;
        adminSetMembersOpen.delete(setId);
        setMembersCache.delete(setId);
      });
      return;
    }
    if (target.id === "admin-set-save") {
      void runAdminAction(() => adminRepository.saveUserSet({
        name: document.getElementById("admin-set-name").value,
        description: document.getElementById("admin-set-description").value,
      }));
      return;
    }
    if (target.dataset.adminLinkDelete) {
      void runAdminAction(() => adminRepository.deleteCuratedLink({ id: target.dataset.adminLinkDelete }));
      return;
    }
    if (target.id === "admin-link-save") {
      void runAdminAction(() => adminRepository.saveCuratedLink({
        section: document.getElementById("admin-link-section").value,
        url: document.getElementById("admin-link-url").value,
        label: document.getElementById("admin-link-label").value,
        sortOrder: Number(document.getElementById("admin-link-sort").value) || 0,
      }));
      return;
    }
    if (target.dataset.view) {
      showView(target.dataset.view);
      return;
    }
    if (target.hasAttribute("data-open-exercise-picker")) {
      renderExercisePicker();
      document.getElementById("exercise-picker-dialog").showModal();
      return;
    }
    if (target.dataset.libraryFilter) {
      libraryFilter = target.dataset.libraryFilter;
      applyLibrarySearch();
      document.querySelectorAll("[data-library-filter]").forEach((button) => {
        const selected = button.dataset.libraryFilter === libraryFilter;
        button.classList.toggle("selected", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      return;
    }
    if (target.dataset.libraryMuscle !== undefined) {
      libraryMuscleFilter = target.dataset.libraryMuscle;
      renderLibrary();
      return;
    }
    if (target.dataset.pickerMuscle !== undefined) {
      pickerMuscleFilter = target.dataset.pickerMuscle;
      renderExercisePicker();
      return;
    }
    if (target.dataset.toggleExercise) {
      const id = target.dataset.toggleExercise;
      const exists = state.addedExerciseIds.includes(id);
      toggleAddOnSelection(id, !exists);
      state.activeRoutineId = null;
      saveState();
      renderAll();
      showToast(exists ? "Removed from your plan." : "Added to your plan. You can change this anytime.");
      return;
    }
    if (target.dataset.libraryPlan) {
      if (target.dataset.libraryPlan === "boxercise") state.trainingStyle = "boxercise";
      else if (target.dataset.libraryPlan === "bodyweight") state.trainingStyle = "bodyweight";
      else {
        state.trainingStyle = "strength";
        if (target.dataset.libraryPlan === "strength-gym") state.trainingLocation = "gym";
      }
      syncRecommendedAddOns();
      libraryFilter = "all";
      selectedPlanDay = getSchedule()[0];
      saveState();
      showView("plan");
      showToast(`Your ${getTrainingStyleLabel()} plan is ready.`);
      return;
    }
    if (target.id === "open-settings") {
          showView("plan");
          return;
        }
        if (target.id === "edit-goals" || target.id === "account-settings") {
      openSettings();
      return;
    }
    if (target.id === "open-safety" || target.id === "open-safety-dialog-btn") {
      document.getElementById("safety-dialog").showModal();
      return;
    }
    if (target.id === "start-workout") {
      startWorkout(getNextSession().session);
      return;
    }
    if (target.dataset.target) {
      state.target = Number(target.dataset.target) === 4 ? 4 : 3;
      state.activeRoutineId = null;
      selectedPlanDay = getSchedule()[0];
      saveState();
      renderAll();
      return;
    }
    if (target.dataset.trainingLocation) {
      state.trainingLocation = target.dataset.trainingLocation === "home" ? "home" : "gym";
      state.excludedExerciseIds = [];
      state.exerciseMetrics = {};
      state.activeRoutineId = null;
      syncRecommendedAddOns();
      libraryFilter = "all";
      selectedPlanDay = getSchedule()[0];
      saveState();
      renderAll();
      showToast(`Your ${state.trainingLocation} plan is ready.`);
      return;
    }
    if (target.dataset.trainingStyle) {
      state.trainingStyle = ["bodyweight", "boxercise"].includes(target.dataset.trainingStyle) ? target.dataset.trainingStyle : "strength";
      state.excludedExerciseIds = [];
      state.exerciseMetrics = {};
      state.activeRoutineId = null;
      syncRecommendedAddOns();
      libraryFilter = "all";
      selectedPlanDay = getSchedule()[0];
      saveState();
      renderAll();
      showToast(`Your ${getTrainingStyleLabel()} plan is ready.`);
      return;
    }
    if (target.dataset.planDay !== undefined) {
      selectedPlanDay = Number(target.dataset.planDay);
      renderPlan();
      return;
    }
    if (target.dataset.startSession) {
      startWorkout(target.dataset.startSession);
      return;
    }
    if (target.dataset.plannerWeekToday !== undefined) {
      plannerWeekOffset = 0;
      renderPlanner();
      return;
    }
    if (target.dataset.plannerWeek !== undefined) {
      plannerWeekOffset = Math.max(-4, Math.min(8, plannerWeekOffset + Number(target.dataset.plannerWeek)));
      renderPlanner();
      return;
    }
    if (target.dataset.plannerToggle) {
      setPlannedSession(target.dataset.plannerToggle, target.dataset.plannerSession);
      return;
    }
    if (target.dataset.plannerRemove) {
      state.plannedSessions = state.plannedSessions.filter((entry) => entry.id !== target.dataset.plannerRemove);
      saveState();
      renderPlan();
      return;
    }
    if (target.dataset.plannerLog) {
      startWorkout(target.dataset.plannerLogSession);
      return;
    }
    if (target.hasAttribute("data-start-guided")) {
      if (!activeWorkout) return;
      activeWorkout.mode = "guided";
      activeWorkout.index = 0;
      renderWorkout();
      return;
    }
    if (target.hasAttribute("data-finish-focus")) {
      finishWorkout();
      return;
    }
    if (target.hasAttribute("data-mark-all-done")) {
      document.querySelectorAll("[data-quick-complete]").forEach((checkbox) => {
        checkbox.checked = true;
        checkbox.closest(".quick-log-exercise").querySelectorAll(".quick-log-fields input").forEach((input) => { input.disabled = false; });
      });
      return;
    }
    if (target.dataset.next !== undefined) {
      nextStep();
      return;
    }
    if (target.dataset.prev !== undefined) {
      previousStep();
      return;
    }
    if (target.dataset.finish !== undefined) {
      finishWorkout();
      return;
    }
    if (target.dataset.completeWorkout !== undefined) {
      persistWorkout();
      return;
    }
    if (target.id === "save-workout-early") {
      persistWorkout();
      return;
    }
    if (target.dataset.timer !== undefined) {
      if (timerInterval) {
        window.clearInterval(timerInterval);
        timerInterval = null;
        target.textContent = "Resume";
      } else {
        const duration = timerRemaining > 0 ? timerRemaining : Number(document.getElementById("timer-duration") && document.getElementById("timer-duration").value) || Number(target.dataset.timer);
        startTimer(duration);
      }
      return;
    }
    if (target.id === "exit-workout") {
      const message = activeWorkout?.mode === "review"
        ? "Leave this workout review? You will need to start again before your session."
        : activeWorkout?.mode === "focus"
        ? "Leave this unfinished session? It will not be saved."
        : activeWorkout?.mode === "quick-log"
          ? "Discard this session log? It will not be saved."
          : "Leave your current workout? Your checked sets won't be saved until you finish.";
      const leave = window.confirm(message);
      if (leave) {
        activeWorkout = null;
        stopTimer();
        showView("dashboard");
      }
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "/" || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select, button, a, [role='button']"))) return;
    const search = document.getElementById("library-search");
    if (!search || document.getElementById("app-shell").hidden) return;
    event.preventDefault();
    showView("library");
    if (document.getElementById("library-view").classList.contains("active")) search.focus();
  });

  document.addEventListener("input", (event) => {
    if (event.target.id === "library-search") {
      librarySearch = event.target.value;
      applyLibrarySearch();
      return;
    }
    if (event.target.id === "picker-search") {
      pickerSearch = event.target.value;
      renderExercisePicker();
      return;
    }
    if (event.target.id === "profile-age") {
      updateProfileSafetyNote();
      return;
    }
    handleSetChange(event);
  });
  document.addEventListener("change", (event) => {
    if (event.target.matches("[data-quick-complete]")) {
      event.target.closest(".quick-log-exercise").querySelectorAll(".quick-log-fields input").forEach((input) => { input.disabled = !event.target.checked; });
      return;
    }
    if (event.target.id === "video-level-filter") {
      videoExperienceLevel = ["beginner", "intermediate", "experienced"].includes(event.target.value)
        ? event.target.value
        : "beginner";
      renderLibrary();
      return;
    }
    if (event.target.id === "feedback-status-filter" || event.target.id === "feedback-category-filter") {
      void loadFeedback(true);
      return;
    }
    if (event.target.id === "settings-experience-level" || event.target.id === "settings-training-location") {
      updateRecommendationPreview();
      return;
    }
    if (event.target.matches("[data-health-consideration]")) {
      const selectedId = event.target.dataset.healthConsideration;
      if (event.target.checked && selectedId === "none") {
        document.querySelectorAll("[data-health-consideration]").forEach((input) => { if (input !== event.target) input.checked = false; });
      } else if (event.target.checked) {
        const noneOption = document.querySelector('[data-health-consideration="none"]');
        if (noneOption) noneOption.checked = false;
      }
      updateProfileSafetyNote();
      return;
    }
    if (event.target.matches("[data-picker-exercise]")) {
      const id = event.target.dataset.pickerExercise;
      toggleAddOnSelection(id, event.target.checked);
      state.activeRoutineId = null;
      saveState();
      const option = event.target.closest(".picker-option");
      option.classList.toggle("selected", event.target.checked);
      option.querySelector(".picker-option-check").textContent = event.target.checked ? "✓" : "+";
      const count = getAvailableLibraryExercises().filter((exercise) => state.addedExerciseIds.includes(exercise.id)).length;
      document.getElementById("picker-selected-count").textContent = `${count} ${count === 1 ? "movement" : "movements"} selected`;
      renderDashboard();
      renderPlan();
      renderTracking();
      renderLibrary();
      if (activeWorkout && activeWorkout.index < 2) {
        activeWorkout.exercises = getWorkoutExercises();
        renderWorkout();
      }
      showToast(event.target.checked ? "Added to your plan." : "Removed from your plan.");
      return;
    }
    if (event.target.matches("[data-picker-core-exercise]")) {
      const id = event.target.dataset.pickerCoreExercise;
      if (event.target.checked) {
        state.excludedExerciseIds = state.excludedExerciseIds.filter((existing) => existing !== id);
      } else {
        if (!state.excludedExerciseIds.includes(id)) state.excludedExerciseIds.push(id);
      }
      state.activeRoutineId = null;
      saveState();
      renderExercisePicker();
      renderDashboard();
      renderPlan();
      renderTracking();
      renderLibrary();
      if (activeWorkout && activeWorkout.index < 2) {
        activeWorkout.exercises = getWorkoutExercises();
        renderWorkout();
      }
      return;
    }
    handleSetChange(event);
  });

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (form.id === "create-routine-form") {
      event.preventDefault();
      saveCurrentAsRoutine(form.elements.name.value);
      return;
    }
    if (form.matches("[data-edit-routine]")) {
      event.preventDefault();
      updateRoutineFromForm(form);
    }
    if (form.matches("[data-planner-note]")) {
      event.preventDefault();
      const entry = state.plannedSessions.find((item) => item.id === form.dataset.plannerNote);
      if (entry) {
        entry.note = String(form.elements.note.value || "").trim().slice(0, 200);
        saveState();
        renderPlanner();
        showToast(entry.note ? "Note saved for this session." : "Note cleared.");
      }
    }
  });

  document.getElementById("settings-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const ageValue = document.getElementById("profile-age").value.trim();
    const weightValue = document.getElementById("profile-weight").value.trim();
    const age = ageValue ? Number(ageValue) : null;
    const weight = weightValue ? Number(weightValue) : null;
    if (age !== null && (!Number.isInteger(age) || age < 1 || age > 120)) {
      showToast("Enter an age from 1 to 120, or leave it blank.");
      return;
    }
    if (weight !== null && (!Number.isFinite(weight) || weight <= 0 || weight > 1100)) {
      showToast("Enter a positive weight up to 1,100, or leave it blank.");
      return;
    }
    themePreference = document.getElementById("app-theme").value;
    applySelectedTheme();
    const themeSaved = persistTheme(themePreference);
    state.goal = document.getElementById("goal-select").value;
    state.customGoal = document.getElementById("goal-custom").value.trim().slice(0, 100);
    state.target = Number(document.getElementById("weekly-target").value) === 4 ? 4 : 3;
    state.displayName = document.getElementById("profile-display-name").value.trim().slice(0, 80);
    state.age = age;
    state.weight = weight;
    state.weightUnit = document.getElementById("profile-weight-unit").value === "lb" ? "lb" : "kg";
    state.healthConsiderations = [...document.querySelectorAll("[data-health-consideration]:checked")].map((input) => input.dataset.healthConsideration);
    state.experienceLevel = sanitizeExperienceLevel(document.getElementById("settings-experience-level").value);
    state.trainingLocation = sanitizeTrainingLocation(document.getElementById("settings-training-location").value);
    syncRecommendedAddOns();
    selectedPlanDay = getSchedule()[0];
    saveState();
    document.getElementById("settings-dialog").close();
    renderAll();
    showToast(themeSaved ? "Your plan and appearance have been updated." : "Your plan was saved; the theme is active but could not be saved on this device.");
  });

  document.getElementById("feedback-form").addEventListener("submit", (event) => {
    event.preventDefault();
    void submitFeedback(event.currentTarget);
  });

  function fillFeedbackSelect(select, entries, placeholder, selectedValue?) {
    select.innerHTML = `<option value="">${esc(placeholder)}</option>`
      + entries.map((entry) => `<option value="${esc(entry.id)}"${entry.id === selectedValue ? " selected" : ""}>${esc(entry.label)}</option>`).join("");
  }

  function syncFeedbackLocationSelects() {
    const sectionSelect = document.getElementById("feedback-section");
    const subsectionSelect = document.getElementById("feedback-subsection");
    const elementSelect = document.getElementById("feedback-element");
    const section = FEEDBACK_SECTIONS.find((entry) => entry.id === sectionSelect.value) || null;
    if (!section) {
      fillFeedbackSelect(subsectionSelect, [], "Choose a section first…");
      subsectionSelect.disabled = true;
      fillFeedbackSelect(elementSelect, [], "Choose an element (optional)…");
      elementSelect.disabled = true;
      return;
    }
    subsectionSelect.disabled = false;
    fillFeedbackSelect(
      subsectionSelect,
      [{ id: ANY_AREA_ID, label: "Any part of this section" }, ...section.subsections],
      "Choose an area…",
      subsectionSelect.value
    );
    const subsection = section.subsections.find((entry) => subsectionSelect.value !== ANY_AREA_ID && entry.id === subsectionSelect.value) || null;
    if (subsectionSelect.value !== ANY_AREA_ID && !subsection) {
      fillFeedbackSelect(elementSelect, [], "Choose an element (optional)…");
      elementSelect.disabled = true;
      return;
    }
    elementSelect.disabled = false;
    const elements = subsection
      ? subsection.elements.map((label) => ({ id: label, label }))
      : [];
    fillFeedbackSelect(
      elementSelect,
      [{ id: GENERAL_ELEMENT_LABEL, label: GENERAL_ELEMENT_LABEL }, ...elements],
      "Choose an element (optional)…",
      elementSelect.value
    );
  }

  document.getElementById("feedback-section").addEventListener("change", () => {
    document.getElementById("feedback-subsection").value = "";
    document.getElementById("feedback-element").value = "";
    syncFeedbackLocationSelects();
  });
  document.getElementById("feedback-subsection").addEventListener("change", () => {
    document.getElementById("feedback-element").value = "";
    syncFeedbackLocationSelects();
  });
  fillFeedbackSelect(document.getElementById("feedback-section"), FEEDBACK_SECTIONS, "Choose a section…");

  document.getElementById("settings-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  document.getElementById("exercise-picker-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  document.getElementById("safety-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  document.getElementById("release-notes-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });

    document.addEventListener("click", (event) => {
      const accountMenu = document.getElementById("account-menu");
      if (accountMenu && accountMenu.open && !accountMenu.contains(event.target as Node)) {
        accountMenu.open = false;
      }
    });
  window.addEventListener("offline", () => {
    showConnectionNotice("Your device is offline. Sign-in and progress sync may be unavailable; avoid refreshing or signing out until changes are saved.");
  });
  window.addEventListener("online", () => {
    void handleConnectionRestored();
  });
  [["session-name-a", "A"], ["session-name-b", "B"]].forEach(([id, session]) => {
    const input = document.getElementById(id);
    if (!input) return;
    input.addEventListener("change", () => {
      if (!state.sessionNames) state.sessionNames = { A: "", B: "" };
      state.sessionNames[session] = input.value.trim().slice(0, 40);
      input.value = state.sessionNames[session];
      saveState();
      renderPlan();
      showToast(state.sessionNames[session] ? "Session name saved." : "Session name cleared — back to the default label.");
    });
  });
  setAuthenticated(false);
  if (window.navigator.onLine === false) {
    showConnectionNotice("Your device is offline. Sign-in and progress sync may be unavailable.");
  }
  void initializeAuthentication();
})();
