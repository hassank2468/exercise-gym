import { captchaConfig, configurationError, supabase, supabaseInitialization } from "./auth.js";
import * as appData from "./src/data/app-data.js";
import { APP_VERSION, RELEASE_HISTORY } from "./src/data/release-history.js";
import { formatDate, formatDateTime, formatTimestamp, getUserTimeZone, toDateKey } from "./src/lib/date-time.js";
import { escapeHtml as esc } from "./src/lib/html.js";
import { renderCardioDemo, renderMobilityDemo, renderExerciseDemo, initDemoEngine } from "./src/ui/exercise-demos.js";
import { createFeedbackRepository } from "./src/services/feedback-repository.js";
import { ANY_AREA_ID, FEEDBACK_SECTIONS, GENERAL_ELEMENT_LABEL, formatFeedbackLocation } from "./src/data/feedback-sections.js";
import { createProgressRepository } from "./src/services/progress-repository.js";
import { applyTheme, getThemePreference, resolveTheme, saveThemePreference, THEME_OPTIONS } from "./src/lib/theme.js";
import { isAnonymousSession } from "./src/lib/auth-session.js";
import { renderCaptchaWidget } from "./src/ui/captcha-widget.js";
import { sanitizeExperienceLevel, sanitizeTrainingLocation, getDefaultTrainingStyle, getPlanRecommendation } from "./src/lib/plan-recommendations.js";
import { fetchCurrentWeather, classifyWeather, describeWeatherCode } from "./src/services/weather.js";

(() => {
  "use strict";

  const {
    DAY_NAMES, DAY_SHORT, CALENDAR_DAY_NAMES, PREFERENCE_GOALS,
    HEALTH_CONSIDERATIONS, EXERCISES, LIBRARY_EXERCISES, HOME_CORE_EXERCISES,
    BODYWEIGHT_CORE_EXERCISES, BODYWEIGHT_LIBRARY_EXERCISES, BOXERCISE_CORE_EXERCISES, BOXERCISE_LIBRARY_EXERCISES,
    ALL_LIBRARY_EXERCISES, LIBRARY_CATALOG, CARDIO, JOINT_SAFETY_COPY,
    SCHEDULE_3, SCHEDULE_4, FEEDBACK_PAGE_SIZE, FEEDBACK_STATUSES,
    FEEDBACK_CATEGORIES,
  } = appData;
  let feedbackRepository = null;
  let progressRepository = null;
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
  let selectedPlanDay = (state.target === 4 ? SCHEDULE_4 : SCHEDULE_3)[0];
  let activeWorkout = null;
  let libraryFilter = "all";
  let librarySearch = "";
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
      addedExerciseIds: [], dismissedAddOnIds: [],
      experienceLevel: "beginner", trainingLocation: "gym", trainingStyle: "strength", displayName: "", age: null, weight: null, weightUnit: "kg", healthConsiderations: []
    };
    state.addedExerciseIds = getSuggestedOptionalAddOns(state.experienceLevel, state.trainingLocation, state.trainingStyle);
    return state;
  }

  function loadState(saved) {
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return createDefaultState();
    return {
      target: saved.target === 4 ? 4 : 3,
      goal: Object.prototype.hasOwnProperty.call(PREFERENCE_GOALS, saved.goal) ? saved.goal : "feel",
      customGoal: typeof saved.customGoal === "string" ? saved.customGoal.slice(0, 100) : "",
      workouts: Array.isArray(saved.workouts) ? saved.workouts.map(sanitizeWorkout).filter(Boolean).slice(-200) : [],
      addedExerciseIds: Array.isArray(saved.addedExerciseIds) ? [...new Set(saved.addedExerciseIds.filter((id) => ALL_LIBRARY_EXERCISES.some((exercise) => exercise.id === id)))] : [],
      dismissedAddOnIds: Array.isArray(saved.dismissedAddOnIds) ? [...new Set(saved.dismissedAddOnIds.filter((id) => ALL_LIBRARY_EXERCISES.some((exercise) => exercise.id === id)))] : [],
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
      notes: typeof workout.notes === "string" ? workout.notes.slice(0, 500) : "",
      completedSets: Math.max(0, Number(workout.completedSets) || 0),
      exercises: workout.exercises.filter((exercise) => exercise && typeof exercise.name === "string" && Array.isArray(exercise.sets)).map((exercise) => ({
        name: exercise.name.slice(0, 100),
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

  function saveState(immediate) {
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
      feedbackOffset = 0;
      feedbackHasMore = false;
      feedbackLoading = false;
      feedbackError = "";
      activeWorkout = null;
      state = createDefaultState();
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
    feedbackOffset = 0;
    feedbackHasMore = false;
    feedbackLoading = false;
    feedbackError = "";
    activeWorkout = null;
    state = createDefaultState();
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
  }

  async function initializeAuthentication() {
    await supabaseInitialization;
    if (supabase) {
      feedbackRepository = createFeedbackRepository(supabase);
      progressRepository = createProgressRepository(supabase);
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
        const options = { redirectTo: getRedirectUrl() };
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

    if (!feedbackItems.length) {
      list.innerHTML = feedbackLoading || feedbackError
        ? ""
        : '<div class="card feedback-empty"><strong>No feedback yet.</strong><p>Be the first to share an idea or something that could work better.</p></div>';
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
        <div class="feedback-item-top"><span class="feedback-category">${esc(category)}</span>${location}<span class="feedback-status status-${esc(status.value)}">${esc(status.label)}</span></div>
        <h3>${esc(item.title)}</h3>
        <p class="feedback-body">${esc(item.body)}</p>
        <div class="feedback-meta"><span>${item.user_id === currentUser.id ? "Your feedback" : "Community member"}</span><time datetime="${esc(item.created_at)}">${esc(formatDateTime(item.created_at))}</time></div>
        ${ownerReview}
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
    feedbackLoading = true;
    feedbackError = "";
    renderFeedback();
    try {
      const { data, error } = await feedbackRepository.list({
        offset,
        pageSize: FEEDBACK_PAGE_SIZE,
        status: statusFilter
      });
      if (error) throw error;
      if (request !== feedbackRequestGeneration || currentUser?.id !== userId) return;
      const rows = Array.isArray(data) ? data : [];
      feedbackItems = reset ? rows : feedbackItems.concat(rows);
      feedbackOffset = offset + rows.length;
      feedbackHasMore = rows.length === FEEDBACK_PAGE_SIZE;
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

  function getTrainingLocation(style) {
    return (style || state.trainingStyle) === "strength" ? state.trainingLocation : "home";
  }

  function getTrainingStyleLabel(style, location) {
    const selectedStyle = style || state.trainingStyle;
    if (selectedStyle === "bodyweight") return "Bodyweight";
    if (selectedStyle === "boxercise") return "Boxercise";
    return (location || state.trainingLocation) === "home" ? "Home strength" : "Gym strength";
  }

  function getCoreExercises(location, style) {
    const selectedStyle = style || state.trainingStyle;
    if (selectedStyle === "bodyweight") return BODYWEIGHT_CORE_EXERCISES;
    if (selectedStyle === "boxercise") return BOXERCISE_CORE_EXERCISES;
    return (location || state.trainingLocation) === "home" ? HOME_CORE_EXERCISES : EXERCISES;
  }

  function getAvailableLibraryExercises(location, style) {
    const selectedStyle = style || state.trainingStyle;
    if (selectedStyle === "bodyweight") return BODYWEIGHT_LIBRARY_EXERCISES;
    if (selectedStyle === "boxercise") return BOXERCISE_LIBRARY_EXERCISES;
    if ((location || state.trainingLocation) === "home") {
      return [...LIBRARY_EXERCISES.filter((exercise) => exercise.category === "Free weights"), ...BODYWEIGHT_LIBRARY_EXERCISES];
    }
    return LIBRARY_EXERCISES;
  }

  function getCardio(session, location, style) {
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

  function getWorkoutExercises(location, style) {
    const selected = new Set(state.addedExerciseIds);
    const coreExercises = getCoreExercises(location, style);
    return [...coreExercises, ...getAvailableLibraryExercises(location, style).filter((exercise) => selected.has(exercise.id))];
  }

  function renderVideoSearchLink(exerciseName) {
    const searchLevel = videoExperienceLevel === "experienced" ? "advanced" : videoExperienceLevel;
    const levelLabel = videoExperienceLevel.charAt(0).toUpperCase() + videoExperienceLevel.slice(1);
    const query = encodeURIComponent(`${exerciseName} exercise demonstration ${searchLevel} proper form`);
    return `<a class="video-search-link" href="https://www.youtube.com/results?search_query=${query}" target="_blank" rel="noopener noreferrer" aria-label="Search YouTube for a ${esc(levelLabel.toLowerCase())}-level demonstration of ${esc(exerciseName)}">Find a ${esc(levelLabel.toLowerCase())} demo on YouTube <span aria-hidden="true">↗</span></a>`;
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
    if (guide) guide.hidden = !showGuide;
    let visible = 0;
    cards.forEach((card) => {
      const matches = (libraryFilter === "all" || card.dataset.category === libraryFilter) &&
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
    const selected = new Set(state.addedExerciseIds);
    const suggested = new Set(getSuggestedOptionalAddOns(state.experienceLevel, state.trainingLocation, state.trainingStyle));
    const activeCount = availableToAdd.size ? [...availableToAdd].filter((id) => selected.has(id)).length : 0;
    const planLabel = getTrainingStyleLabel();
    document.getElementById("selected-exercise-count").textContent = activeCount
      ? `${activeCount} optional ${activeCount === 1 ? "movement" : "movements"} in your ${planLabel} plan`
      : `No optional movements in your ${planLabel} plan`;
    document.getElementById("library-grid").innerHTML = availableExercises.map((exercise) => {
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
      const searchText = `${exercise.name} ${exercise.category} ${exercise.machine} ${exercise.cues.join(" ")}`.toLocaleLowerCase();
      return `<article class="card library-card" data-category="${esc(exercise.category)}" data-search="${esc(searchText)}">
        <div class="library-card-heading"><div><span class="library-category">${esc(exercise.category)}</span>${suggested.has(exercise.id) ? '<span class="suggested">Suggested</span>' : ""}<h2>${esc(exercise.name)}</h2></div><span class="library-prescription">${getSetCount(exercise)} × ${esc(exercise.repLabel)}</span></div>
        <div class="exercise-demo library-demo">${renderExerciseDemo(exercise.demo)}<span class="demo-caption">START · MOVE · RETURN SLOWLY</span></div>
        ${renderJointComfortCue()}
        <p class="library-equipment">${esc(exercise.machine)}</p>
        <p class="library-load${exercise.warning ? " warning" : ""}">${esc(exercise.load)}</p>
        <details class="library-instructions"><summary>Setup &amp; form cues</summary><ul class="cue-list">${exercise.cues.map((cue) => `<li>${esc(cue)}</li>`).join("")}</ul><p class="breath-tip"><strong>Breathing:</strong> ${esc(exercise.breath)}</p>${renderGripReminder(exercise)}</details>
        ${renderVideoSearchLink(exercise.name)}
        ${action}
      </article>`;
    }).join("");
    applyLibrarySearch();
  }

  function renderExercisePicker() {
    const options = document.getElementById("exercise-picker-options");
    if (!options) return;
    const intro = {
      bodyweight: "Your five-movement bodyweight routine is included. Add optional floor-based variations if they feel comfortable.",
      boxercise: "Your non-contact, low-impact boxercise drills are included. Add a gentle footwork variation if you want; no bag or weights are used.",
      strength: state.trainingLocation === "home"
        ? "Your three bodyweight movements are included. Add optional free-weight or bodyweight exercises that match your space and equipment."
        : "Your five core machines are included. Add optional movements that match your equipment; start with one or two."
    }[state.trainingStyle];
    document.getElementById("exercise-picker-intro").textContent = intro;
    const availableExercises = getAvailableLibraryExercises();
    const selected = new Set(state.addedExerciseIds);
    const suggested = new Set(getSuggestedOptionalAddOns(state.experienceLevel, state.trainingLocation, state.trainingStyle));
    const activeCount = availableExercises.filter((exercise) => selected.has(exercise.id)).length;
    document.getElementById("picker-selected-count").textContent = `${activeCount} ${activeCount === 1 ? "movement" : "movements"} selected`;
    options.innerHTML = availableExercises.map((exercise) => `
      <label class="picker-option${selected.has(exercise.id) ? " selected" : ""}">
        <input type="checkbox" data-picker-exercise="${esc(exercise.id)}" ${selected.has(exercise.id) ? "checked" : ""}>
        <span class="picker-option-copy"><strong>${esc(exercise.name)}</strong>${suggested.has(exercise.id) ? '<span class="picker-option-badge">Suggested</span>' : ""}<small>${esc(exercise.category)} · ${getSetCount(exercise)} sets of ${esc(exercise.repLabel)}</small></span>
        <span class="picker-option-check" aria-hidden="true">${selected.has(exercise.id) ? "✓" : "+"}</span>
      </label>`).join("");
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
    const email = currentUser && currentUser.email ? currentUser.email : "";
    const isGuest = isGuestUser();
    const displayName = state.displayName || getProviderDisplayName().trim() || email || (isGuest ? "Guest session" : "Your account");
    document.getElementById("account-name").textContent = displayName;
    document.getElementById("account-email").textContent = isGuest ? "Guest · no email linked" : (email && email !== displayName ? email : "");
    document.getElementById("account-avatar").textContent = displayName.charAt(0).toUpperCase();
    document.querySelector(".account-summary").setAttribute("aria-label", `${displayName} account and privacy controls`);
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
    document.getElementById("next-session-tag").textContent = `${getTrainingStyleLabel()} · SESSION ${next.session}`;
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

  function renderPlan() {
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
        <span class="schedule-session"><strong>${planned ? `Session ${session} · ${cardio.name}` : "Rest & recover"}</strong><span>${planned ? `${cardio.duration} warm-up · ${workoutType}` : "Light movement if you feel like it"}</span></span>
        <span class="schedule-status">${completed ? "Done ✓" : planned ? "Planned" : "Rest day"}</span>
      </button>`;
    }).join("");
    planList.innerHTML = `<div class="schedule-head"><span>DAY</span><span>YOUR PLAN</span><span>STATUS</span></div>${rows}`;
    renderPlanDetail(selectedPlanDay);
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
    const coreExercises = getCoreExercises(location);
    const addOns = getWorkoutExercises(location).slice(coreExercises.length);
    const suggested = new Set(getSuggestedOptionalAddOns(state.experienceLevel, state.trainingLocation, state.trainingStyle));
    const addOnLine = addOns.length
      ? `${addOns.map((exercise) => `<li>${esc(exercise.name)} · ${getSetCount(exercise)} × ${esc(exercise.repLabel)}${suggested.has(exercise.id) ? ' <span class="suggested">Suggested</span>' : ""}</li>`).join("")}<li>Allow extra time for optional movements</li>`
      : "";
    const core = state.trainingStyle === "boxercise"
      ? `${coreExercises.length} non-contact boxercise drills · 2 sets each`
      : state.trainingStyle === "bodyweight"
        ? `${coreExercises.length} bodyweight movements · 2 × 8 each`
        : state.trainingLocation === "home" ? "3 bodyweight movements · 2 × 8 each" : "5 core machines · 3 × 10 each";
    const warmUp = `${cardio.duration} easy warm-up`;
    const safety = state.trainingStyle === "boxercise"
      ? "<li>Keep punches light and in the air; no contact, bag work, weights, or jumping</li>"
      : "";
    detail.innerHTML = `<span class="session-tag">${esc(getTrainingStyleLabel())} · SESSION ${session} · ${DAY_NAMES[day].toUpperCase()}</span><h2>${state.trainingStyle === "boxercise" ? "Boxercise & movement" : state.trainingStyle === "bodyweight" ? "Bodyweight training" : `${cardio.name} &amp; strength`}</h2><p>${cardio.cue}</p><ul class="detail-list"><li>${warmUp}</li><li>2–3 min of gentle mobility</li><li>${core}</li>${safety}${addOnLine}<li>~5 min relaxed cool-down stretches</li></ul><div class="session-detail-actions"><button class="button button-dark" data-start-session="${session}">Start session ${session} <span aria-hidden="true">↗</span></button><button class="text-button" data-open-exercise-picker>Choose exercises</button></div>`;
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
        const full = totalSets > 0 && doneSets === totalSets;
        return `<div class="history-row"><span class="history-symbol" aria-hidden="true">${full ? "✓" : "↗"}</span><div><strong>${esc(getTrainingStyleLabel(workout.trainingStyle, workout.location))} · Session ${workout.session} · ${getCardio(workout.session, workout.location, workout.trainingStyle).name}</strong><small>${formatDateTime(workout.date, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" })} · ${doneSets}/${totalSets} sets logged${workout.notes ? ` · ${esc(workout.notes)}` : ""}</small></div><span>${Number(workout.minutes) || 0} min</span><button class="history-delete-button" data-delete-workout="${index}" aria-label="Delete session from ${formatDate(workout.date, { month: "long", day: "numeric", year: "numeric" })}">×</button></div>`;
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
  }

  function showView(name) {
    if (activeWorkout && name !== "workout") {
      const leave = window.confirm("Leave your current workout? Your checked sets won't be saved until you finish.");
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
  }

  function startWorkout(session) {
    stopTimer();
    const trainingStyle = state.trainingStyle;
    const location = getTrainingLocation(trainingStyle);
    activeWorkout = { session: session || (state.workouts.length % 2 === 0 ? "A" : "B"), location, trainingStyle, index: 0, exercises: getWorkoutExercises(location, trainingStyle), sets: {}, controlled: {}, startedAt: Date.now(), finished: false };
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
    if (activeWorkout.finished) {
      const doneSets = Object.values(activeWorkout.sets).flat().filter((set) => set.done).length;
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
      content.innerHTML = `<div class="workout-heading"><div><p class="eyebrow">YOUR WARM-UP · STEP 1 OF ${total}</p><h1>Easy does it.</h1></div><p class="welcome-copy">${cardio.cue}</p></div><div class="workout-progress"><span style="width:${percent}%"></span></div><div class="workout-layout"><article class="card exercise-panel"><div class="exercise-top"><span class="exercise-tag">CARDIO · ${cardio.duration}</span><span class="exercise-count"><strong>01</strong> / ${total}</span></div><h2>${cardio.name}</h2><p class="exercise-load"><strong>${cardio.details}</strong></p>${inclineControl}<div class="exercise-demo">${renderCardioDemo(session, activeWorkout.location)}<span class="demo-caption">EASY, CONVERSATIONAL PACE</span></div><div class="form-cues"><p class="eyebrow">A FEW GENTLE REMINDERS</p><ul class="cue-list"><li>Start slow and settle into a pace that feels comfortable.</li><li>You should be able to talk while you're moving.</li>${isTreadmill ? "<li>Start flat; use a safe walking alternative if you don't have a treadmill.</li>" : "<li>Keep the resistance easy while you learn the machine.</li>"}</ul></div></article><aside class="workout-side"><article class="card mobility-panel"><p class="eyebrow">NEXT UP · 2–3 MIN</p><h2>Wake up gently.</h2><p>Move through these at an easy pace. Keep every movement comfortable and pain-free.</p><div class="mobility-moves"><span>Arm circles</span><span>Shoulder rolls</span><span>Torso twists</span><span>Shallow hip hinges</span><span>Easy knee bends</span></div></article><article class="card finish-card"><span class="finish-symbol" aria-hidden="true">↗</span><h2>Ready to move on?</h2><p>Take your time. When your warm-up feels good, continue to the mobility check-in.</p><button class="button button-dark" data-next>Warm-up complete <span aria-hidden="true">→</span></button></article><div class="session-safety"><span class="safety-icon" aria-hidden="true">!</span><p><strong>Stop if you feel unwell.</strong> Pause for chest discomfort, dizziness, unusual breathlessness, or sharp pain.</p></div></aside></div>`;
      content.querySelector(".exercise-panel").insertAdjacentHTML("beforeend", renderVideoSearchLink(cardio.name));
      const profileReminder = renderProfileSafetyReminder();
      if (profileReminder) content.querySelector(".workout-side").insertAdjacentHTML("afterbegin", profileReminder);
      return;
    }
    if (index === 1) {
      const coreExercises = getCoreExercises(activeWorkout.location, activeWorkout.trainingStyle);
      const addOnCount = activeWorkout.exercises.length - coreExercises.length;
      const addOnMessage = addOnCount ? ` ${addOnCount} selected add-on${addOnCount === 1 ? " comes" : "s come"} after the core routine, at 2 sets of 8 each.` : "";
      const addOnChips = activeWorkout.exercises.slice(coreExercises.length).map((exercise) => `<span>${esc(exercise.name)}</span>`).join("");
      const coreDescription = activeWorkout.trainingStyle === "boxercise"
        ? `${coreExercises.length} low-impact, non-contact drills · 2 sets each.`
        : activeWorkout.trainingStyle === "bodyweight"
          ? `${coreExercises.length} bodyweight movements · 2 × 8.`
          : activeWorkout.location === "home" ? `${coreExercises.length} bodyweight movements · 2 × 8.` : `${coreExercises.length} machines · 3 × 10.`;
      const restDescription = activeWorkout.location === "home" ? "Rest 45–90 sec between sets and take 1.5–2 minutes between movements." : "Rest 45–60 sec between most sets, 60–90 sec on leg press, and 1.5–2 minutes between machines.";
      const equipmentPrompt = activeWorkout.trainingStyle === "boxercise"
        ? "<strong>Non-contact only:</strong> clear a non-slip space; use no bag, weights, sparring, jumping or forceful punches."
        : activeWorkout.location === "home" ? "<strong>Check your space:</strong> use a stable chair or bench and clear the floor before starting." : "<strong>First time on a machine?</strong> Ask a gym instructor to show you the seat, pin and safe range.";
      content.innerHTML = `<div class="workout-heading"><div><p class="eyebrow">MOBILITY · STEP 2 OF ${total}</p><h1>Find your range.</h1></div><p class="welcome-copy">A couple minutes is enough. These easy movements are a warm hello to your joints — not a stretch test.</p></div><div class="workout-progress"><span style="width:${percent}%"></span></div><div class="workout-layout"><article class="card exercise-panel"><div class="exercise-top"><span class="exercise-tag">GENTLE MOVEMENT · 2–3 MIN</span><span class="exercise-count"><strong>02</strong> / ${total}</span></div><h2>A little mobility.</h2><p class="exercise-load"><strong>Keep it shallow &amp; easy</strong></p><div class="exercise-demo">${renderMobilityDemo()}<span class="demo-caption">MOVE WITHOUT PAIN</span></div>${renderJointComfortCue()}<div class="form-cues"><p class="eyebrow">MOVE WITH EASE</p><ul class="cue-list"><li>Arm circles and shoulder rolls — small, relaxed movements.</li><li>Gentle torso twists without forcing your range.</li><li>Shallow hip hinges and knee bends, only as comfortable.</li></ul></div></article><aside class="workout-side"><article class="card mobility-panel"><p class="eyebrow">YOUR CORE ROUTINE</p><h2>${coreDescription}</h2><p>${restDescription} Use a comfortable, controlled pace.${esc(addOnMessage)}</p>${addOnChips ? `<div class="selected-exercise-chips">${addOnChips}</div>` : ""}<button class="text-button mobility-picker-button" data-open-exercise-picker>Choose exercises <span aria-hidden="true">↗</span></button></article><article class="card finish-card"><span class="finish-symbol" aria-hidden="true">✓</span><h2>You're ready.</h2><p>Choose a movement, check your setup and move through one exercise at a time.</p><button class="button button-dark" data-next>Start with ${esc(activeWorkout.exercises[0].name)} <span aria-hidden="true">→</span></button></article><div class="session-safety"><span class="safety-icon" aria-hidden="true">!</span><p>${equipmentPrompt}</p></div></aside></div>`;
      return;
    }
    if (index < total - 1) {
      renderExerciseStep(content, index, total);
      enhanceRestTimer(content);
      return;
    }
    const timing = activeWorkout.location === "home" ? "A short home session may take around 20–30 minutes, depending on your pace and rest. Add-ons take extra time." : "Plan roughly 35–40 minutes for the session in the gym; allow 50–60 minutes if setup and rests take longer.";
    const hygiene = activeWorkout.location === "home" ? "Keep your floor space clear and put weights down carefully." : "Drink water and wipe down machines before you leave.";
    content.innerHTML = `<div class="workout-heading"><div><p class="eyebrow">COOL-DOWN · STEP ${total} OF ${total}</p><h1>Ease back out.</h1></div><p class="welcome-copy">Finish with a few gentle stretches, a drink of water, and a moment to notice how you feel.</p></div><div class="workout-progress"><span style="width:${percent}%"></span></div><div class="workout-layout"><article class="card exercise-panel"><div class="exercise-top"><span class="exercise-tag">COOL-DOWN · ABOUT 5 MIN</span><span class="exercise-count"><strong>${String(total).padStart(2, "0")}</strong> / ${total}</span></div><h2>Leave some room to breathe.</h2><p class="exercise-load"><strong>Easy, comfortable stretches</strong></p><div class="exercise-demo">${renderMobilityDemo()}<span class="demo-caption">NO BOUNCING · NO PAIN</span></div>${renderJointComfortCue()}<div class="form-cues"><p class="eyebrow">A QUIET FINISH</p><ul class="cue-list"><li>Choose a few gentle stretches for the muscles you used.</li><li>Hold only to a comfortable, gentle stretch; never pull or force a joint farther.</li><li>Drink some water and notice how your body feels.</li></ul></div></article><aside class="workout-side"><article class="card mobility-panel"><p class="eyebrow">A NOTE ON TIMING</p><h2>You set the pace.</h2><p>${timing} A slower pace is completely fine.</p></article><article class="card finish-card"><span class="finish-symbol" aria-hidden="true">✳</span><h2>That's your session.</h2><p>Check off any stretches you did, then save your visit to your history.</p><button class="button button-dark" data-finish>Finish &amp; save <span aria-hidden="true">✓</span></button></article><div class="session-safety"><span class="safety-icon" aria-hidden="true">!</span><p><strong>${hygiene}</strong> Take care as you finish.</p></div></aside></div>`;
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
    content.innerHTML = `<div class="workout-heading"><div><p class="eyebrow">${styleLabel} · STEP ${index + 1} OF ${total}</p><h1>One rep at a time.</h1></div><p class="welcome-copy">${setCount} sets of ${esc(targetDescription)} at a comfortable pace. Take your time between sets and between exercises. You can always pause or stop.</p></div><div class="workout-progress"><span style="width:${index / total * 100}%"></span></div><div class="workout-layout"><article class="card exercise-panel"><div class="exercise-top"><span class="exercise-tag">${esc(equipment)} · ${setCount} × ${esc(targetDescription)}</span><span class="exercise-count"><strong>${String(exerciseIndex + 3).padStart(2, "0")}</strong> / ${total}</span></div><h2>${esc(exercise.name)}</h2><span class="exercise-load${exercise.warning ? " warning" : ""}"><strong>${esc(exercise.load)}</strong></span><div class="exercise-demo">${renderExerciseDemo(exercise.demo)}<span class="demo-caption">CONTROLLED · COMFORTABLE RANGE</span></div>${renderJointComfortCue()}<div class="form-cues"><p class="eyebrow">SET UP &amp; MOVE WELL</p><ul class="cue-list">${exercise.cues.map((cue) => `<li>${esc(cue)}</li>`).join("")}</ul><p class="breath-tip"><strong>Breathing &amp; tempo:</strong> ${esc(exercise.breath)} ${esc(formReminder)}</p>${renderVideoSearchLink(exercise.name)}</div></article><aside class="workout-side"><article class="card sets-panel"><div class="card-heading"><div><p class="eyebrow">YOUR SETS</p><h2>Log your reps.</h2></div><span class="exercise-count">${rows.filter((row) => row.done).length}/${setCount} ✓</span></div><p class="sets-help">Mark each completed set. RIR = reps you feel you could still do; aim to finish with 2 or more in reserve. ${esc(rest)}.</p><div class="set-labels${knownWeight === null ? "" : " has-weight"}"><span>SET</span><span>REPS</span><span>REPS LEFT</span>${knownWeight === null ? "" : "<span>KG</span>"}<span>✓</span></div>${rows.map((row, setIndex) => `<div class="set-row" data-set-row="${setIndex}"><span class="set-label">Set ${setIndex + 1}</span><label><span class="visually-hidden">Set ${setIndex + 1} reps</span><input type="number" min="0" max="99" inputmode="numeric" value="${esc(row.reps)}" data-set-field="reps" data-set-index="${setIndex}" aria-label="Set ${setIndex + 1} repetitions"></label><label><span class="visually-hidden">Set ${setIndex + 1} reps in reserve</span><input type="number" min="0" max="20" inputmode="numeric" value="${esc(row.rir)}" data-set-field="rir" data-set-index="${setIndex}" aria-label="Set ${setIndex + 1} reps left in reserve"></label>${knownWeight === null ? "" : `<label><span class="visually-hidden">Set ${setIndex + 1} load in kilograms</span><input class="set-weight" type="number" min="0" max="500" step="0.5" inputmode="decimal" value="${esc(row.weightKg)}" data-set-field="weightKg" data-set-index="${setIndex}" aria-label="Set ${setIndex + 1} load in kilograms"></label>`}<input class="set-done" type="checkbox" ${row.done ? "checked" : ""} data-set-field="done" data-set-index="${setIndex}" aria-label="Mark set ${setIndex + 1} completed"></div>`).join("")}<label class="controlled-check"><input type="checkbox" data-controlled-exercise="${esc(exercise.name)}" ${activeWorkout.controlled[exercise.name] ? "checked" : ""}><span>I kept all ${setCount} sets smooth and controlled.</span></label><div class="workout-actions"><button class="button button-outline" data-prev>Previous</button><button class="button button-dark" data-next>${exerciseIndex === activeWorkout.exercises.length - 1 ? "Cool down" : "Next exercise"} <span aria-hidden="true">→</span></button></div></article><article class="card timer-card"><div class="timer-copy"><p class="eyebrow">REST TIMER</p><p>1.5–2 min between exercises</p></div><span class="timer-readout" id="timer-readout">01:00</span><button class="button button-outline" data-timer="60">Start 1 min</button></article><div class="session-safety"><span class="safety-icon" aria-hidden="true">!</span><p><strong>Sharp pain, numbness or painful clicking?</strong> Stop that movement. Ask an instructor to check the setup before trying again.</p></div></aside></div>`;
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
    activeWorkout.finished = true;
    stopTimer();
    renderWorkout();
  }

  async function persistWorkout() {
    if (!activeWorkout) return;
    const exercises = activeWorkout.exercises.map((exercise) => ({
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
    const doneSets = exercises.reduce((total, exercise) => total + exercise.sets.filter((set) => set.done).length, 0);
    const totalSets = exercises.reduce((total, exercise) => total + exercise.sets.length, 0);
    const minutes = Math.max(1, Math.round((Date.now() - activeWorkout.startedAt) / 60000));
    state.workouts.push({ date: new Date().toISOString(), session: activeWorkout.session, location: activeWorkout.location, trainingStyle: activeWorkout.trainingStyle, minutes, exercises, completedSets: doneSets });
    state.workouts = state.workouts.slice(-200);
    activeWorkout = null;
    renderAll();
    showView("dashboard");
    const saved = await saveState(true);
    showToast(saved
      ? doneSets === totalSets ? "Session saved. You did it — take a moment to feel proud." : "Session saved. Every bit of movement counts."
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
    if (!window.confirm(`Delete the Session ${workout.session} workout from ${date}? This cannot be undone.`)) return;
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
    if (target.dataset.toggleExercise) {
      const id = target.dataset.toggleExercise;
      const exists = state.addedExerciseIds.includes(id);
      toggleAddOnSelection(id, !exists);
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
      selectedPlanDay = getSchedule()[0];
      saveState();
      renderAll();
      return;
    }
    if (target.dataset.trainingLocation) {
      state.trainingLocation = target.dataset.trainingLocation === "home" ? "home" : "gym";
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
      const leave = window.confirm("Leave your current workout? Your checked sets won't be saved until you finish.");
      if (leave) {
        activeWorkout = null;
        stopTimer();
        showView("dashboard");
      }
    }
  });

  document.addEventListener("input", (event) => {
    if (event.target.id === "library-search") {
      librarySearch = event.target.value;
      applyLibrarySearch();
      return;
    }
    if (event.target.id === "profile-age") {
      updateProfileSafetyNote();
      return;
    }
    handleSetChange(event);
  });
  document.addEventListener("change", (event) => {
    if (event.target.id === "video-level-filter") {
      videoExperienceLevel = ["beginner", "intermediate", "experienced"].includes(event.target.value)
        ? event.target.value
        : "beginner";
      renderLibrary();
      return;
    }
    if (event.target.id === "feedback-status-filter") {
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
    handleSetChange(event);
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

  function fillFeedbackSelect(select, entries, placeholder, selectedValue) {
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
      if (accountMenu && accountMenu.open && !accountMenu.contains(event.target)) {
        accountMenu.open = false;
      }
    });

  setAuthenticated(false);
  void initializeAuthentication();
})();
