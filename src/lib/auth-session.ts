export function isAnonymousSession(user, session) {
  if (user && user.is_anonymous === true) return true;
  try {
    const payload = typeof session?.access_token === "string" ? session.access_token.split(".")[1] : "";
    if (!payload) return false;
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(Array.from(atob(base64), (character) => `%${character.charCodeAt(0).toString(16).padStart(2, "0")}`).join(""));
    return JSON.parse(json).is_anonymous === true;
  } catch {
    return false;
  }
}
