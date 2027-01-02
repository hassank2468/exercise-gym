const FEATURE_KEY_PATTERN = /^[a-z0-9][a-z0-9-]{1,59}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const YOUTUBE_URL_PATTERN = /^https:\/\/(www\.youtube\.com|youtu\.be)\/\S+$/;

const FLAG_COLUMNS = "feature_key, enabled, description, updated_at";
const OVERRIDE_COLUMNS = "feature_key, user_id, enabled, updated_at";
const LINK_COLUMNS = "id, section, url, label, sort_order, created_at";

function requireFeatureKey(value) {
  const key = String(value || "").trim();
  if (!FEATURE_KEY_PATTERN.test(key)) {
    throw new RangeError("Feature keys use lowercase letters, digits and hyphens.");
  }
  return key;
}

function requireBoolean(value) {
  if (typeof value !== "boolean") {
    throw new RangeError("Feature settings must be true or false.");
  }
  return value;
}

function requireUserId(value) {
  const userId = String(value || "").trim();
  if (!UUID_PATTERN.test(userId)) {
    throw new RangeError("Choose a signed-up member account for the override.");
  }
  return userId;
}

function requireText(value, field, max) {
  const text = String(value || "").trim();
  if (text.length > max) {
    throw new RangeError(`${field} must be ${max} characters or fewer.`);
  }
  return text;
}

function requireYoutubeUrl(value) {
  const url = String(value || "").trim();
  if (!YOUTUBE_URL_PATTERN.test(url)) {
    throw new RangeError("Links must be https:// URLs on youtube.com or youtu.be.");
  }
  return url;
}

function requireSortOrder(value) {
  const order = Number(value);
  if (!Number.isInteger(order) || order < 0 || order > 999) {
    throw new RangeError("Sort order must be a whole number from 0 to 999.");
  }
  return order;
}

export function createAdminRepository(client) {
  return Object.freeze({
    listFeatureFlags() {
      return client.from("admin_feature_flags").select(FLAG_COLUMNS).order("feature_key");
    },
    saveFeatureFlag({ key, enabled, description }) {
      const row: Record<string, unknown> = {
        feature_key: requireFeatureKey(key),
        enabled: requireBoolean(enabled),
        updated_at: new Date().toISOString(),
      };
      // Omit description to keep whatever an administrator wrote earlier.
      if (description !== undefined) row.description = requireText(description, "Description", 300);
      return client.from("admin_feature_flags").upsert(row, { onConflict: "feature_key" }).select(FLAG_COLUMNS).maybeSingle();
    },
    deleteFeatureFlag({ key }) {
      return client.from("admin_feature_flags").delete().eq("feature_key", requireFeatureKey(key));
    },
    listFeatureOverrides() {
      return client.from("admin_feature_overrides").select(OVERRIDE_COLUMNS)
        .order("feature_key").order("user_id");
    },
    saveFeatureOverride({ key, userId, enabled }) {
      const row = {
        feature_key: requireFeatureKey(key),
        user_id: requireUserId(userId),
        enabled: requireBoolean(enabled),
        updated_at: new Date().toISOString(),
      };
      return client.from("admin_feature_overrides").upsert(row, { onConflict: "feature_key,user_id" })
        .select(OVERRIDE_COLUMNS).maybeSingle();
    },
    deleteFeatureOverride({ key, userId }) {
      return client.from("admin_feature_overrides").delete()
        .eq("feature_key", requireFeatureKey(key))
        .eq("user_id", requireUserId(userId));
    },
    listCuratedLinks() {
      return client.from("admin_curated_links").select(LINK_COLUMNS)
        .order("sort_order").order("id");
    },
    saveCuratedLink({ section, url, label = "", sortOrder = 0 }) {
      const sectionText = requireText(section, "Section", 80);
      if (sectionText.length < 2) {
        throw new RangeError("Give the link a section, for example exercise:lat-pulldown.");
      }
      const row = {
        section: sectionText,
        url: requireYoutubeUrl(url),
        label: requireText(label, "Label", 120),
        sort_order: requireSortOrder(sortOrder),
      };
      return client.from("admin_curated_links").insert(row).select(LINK_COLUMNS).maybeSingle();
    },
    deleteCuratedLink({ id }) {
      const linkId = String(id || "").trim();
      if (!UUID_PATTERN.test(linkId)) {
        throw new RangeError("That link cannot be found.");
      }
      return client.from("admin_curated_links").delete().eq("id", linkId);
    },
  });
}