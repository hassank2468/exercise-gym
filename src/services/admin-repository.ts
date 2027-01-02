const FEATURE_KEY_PATTERN = /^[a-z0-9][a-z0-9-]{1,59}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const YOUTUBE_URL_PATTERN = /^https:\/\/(www\.youtube\.com|youtu\.be)\/\S+$/;

const FLAG_COLUMNS = "feature_key, enabled, description, updated_at";
const OVERRIDE_COLUMNS = "feature_key, user_id, enabled, updated_at";
const LINK_COLUMNS = "id, section, url, label, sort_order, created_at";
const SET_COLUMNS = "id, name, description, membership_mode, created_at";
const SET_FLAG_COLUMNS = "feature_key, set_id, enabled, updated_at";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

function requireSetId(value) {
  const setId = String(value || "").trim();
  if (!UUID_PATTERN.test(setId)) {
    throw new RangeError("That user set cannot be found.");
  }
  return setId;
}

function requireSetName(value) {
  const name = String(value || "").trim();
  if (name.length < 2 || name.length > 60) {
    throw new RangeError("Set names must be 2–60 characters.");
  }
  return name;
}

function requireEmail(value) {
  const email = String(value || "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    throw new RangeError("Enter the member's full email address.");
  }
  return email;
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
    listMySetIds(userId) {
      return client.from("admin_user_set_members").select("set_id").eq("user_id", requireUserId(userId));
    },
    listUserSets() {
      return client.from("admin_user_sets").select(SET_COLUMNS).order("created_at");
    },
    saveUserSet({ id, name, description = "", membershipMode = "manual" }) {
      const mode = membershipMode === "all_admins" ? "all_admins" : "manual";
      const row: Record<string, unknown> = {
        name: requireSetName(name),
        description: requireText(description, "Description", 200),
        membership_mode: mode,
      };
      if (id !== undefined && id !== null && String(id).trim() !== "") row.id = requireSetId(id);
      return client.from("admin_user_sets").upsert(row).select(SET_COLUMNS).maybeSingle();
    },
    deleteUserSet({ id }) {
      return client.from("admin_user_sets").delete().eq("id", requireSetId(id));
    },
    listSetFlags() {
      return client.from("admin_feature_set_flags").select(SET_FLAG_COLUMNS)
        .order("feature_key").order("set_id");
    },
    saveSetFlag({ key, setId, enabled }) {
      const row = {
        feature_key: requireFeatureKey(key),
        set_id: requireSetId(setId),
        enabled: requireBoolean(enabled),
        updated_at: new Date().toISOString(),
      };
      return client.from("admin_feature_set_flags").upsert(row, { onConflict: "feature_key,set_id" })
        .select(SET_FLAG_COLUMNS).maybeSingle();
    },
    deleteSetFlag({ key, setId }) {
      return client.from("admin_feature_set_flags").delete()
        .eq("feature_key", requireFeatureKey(key))
        .eq("set_id", requireSetId(setId));
    },
    findUserIdByEmail(email) {
      return client.rpc("find_user_id_by_email", { p_email: requireEmail(email) });
    },
    listSetMembers(setId) {
      return client.rpc("set_member_list", { p_set_id: requireSetId(setId) });
    },
    addMemberToSet({ setId, email }) {
      return client.rpc("add_user_to_set", { p_set_id: requireSetId(setId), p_email: requireEmail(email) });
    },
    removeMemberFromSet({ setId, userId }) {
      return client.rpc("remove_user_from_set", { p_set_id: requireSetId(setId), p_user_id: requireUserId(userId) });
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