import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES } from "../data/app-data.js";

const FEEDBACK_COLUMNS = "id,user_id,title,category,body,location,status,owner_response,created_at";
const MAX_LOCATION_LENGTH = 160;
const FEEDBACK_STATUS_VALUES = new Set(FEEDBACK_STATUSES.map(({ value }) => value));
const FEEDBACK_CATEGORY_VALUES = new Set(Object.keys(FEEDBACK_CATEGORIES));
const MAX_PAGE_SIZE = 100;

function requireText(value, field, minimum, maximum) {
  if (typeof value !== "string") throw new TypeError(`${field} must be text.`);
  const normalized = value.trim();
  if (normalized.length < minimum || normalized.length > maximum) {
    throw new RangeError(`${field} must be between ${minimum} and ${maximum} characters.`);
  }
  return normalized;
}

export function createFeedbackRepository(client) {
  if (!client || typeof client.from !== "function") {
    throw new TypeError("A Supabase client is required.");
  }

  return Object.freeze({
    list({ offset, pageSize, status = "all", category = "all" }) {
      if (!Number.isInteger(offset) || offset < 0) throw new RangeError("Feedback offset must be a non-negative integer.");
      if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_PAGE_SIZE) {
        throw new RangeError(`Feedback page size must be between 1 and ${MAX_PAGE_SIZE}.`);
      }
      if (status !== "all" && !FEEDBACK_STATUS_VALUES.has(status)) {
        throw new RangeError("Feedback status is not supported.");
      }
      if (category !== "all" && !FEEDBACK_CATEGORY_VALUES.has(category)) {
        throw new RangeError("Feedback category is not supported.");
      }

      let query = client.from("app_feedback")
        .select(FEEDBACK_COLUMNS, { count: "exact" })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false });
      if (status !== "all") query = query.eq("status", status);
      if (category !== "all") query = query.eq("category", category);
      return query.range(offset, offset + pageSize - 1);
    },

    submit({ userId, title, category, body, location }) {
      if (typeof userId !== "string" || !userId.trim()) throw new TypeError("A signed-in user is required.");
      if (!FEEDBACK_CATEGORY_VALUES.has(category)) throw new RangeError("Feedback category is not supported.");
      let normalizedLocation = null;
      if (typeof location === "string" && location.trim()) {
        normalizedLocation = location.trim();
        if (normalizedLocation.length > MAX_LOCATION_LENGTH) {
          throw new RangeError(`Feedback location cannot exceed ${MAX_LOCATION_LENGTH} characters.`);
        }
      }
      return client.from("app_feedback").insert({
        user_id: userId,
        title: requireText(title, "Feedback title", 4, 120),
        category,
        body: requireText(body, "Feedback body", 10, 2000),
        ...(normalizedLocation ? { location: normalizedLocation } : {})
      });
    },

    updateReview({ feedbackId, status, ownerResponse, reviewedAt }) {
      if (typeof feedbackId !== "string" || !feedbackId.trim()) throw new TypeError("A feedback ID is required.");
      if (!FEEDBACK_STATUS_VALUES.has(status)) throw new RangeError("Feedback status is not supported.");
      if (typeof reviewedAt !== "string" || !Number.isFinite(Date.parse(reviewedAt))) {
        throw new TypeError("A valid review timestamp is required.");
      }
      const response = typeof ownerResponse === "string" ? ownerResponse.trim() : "";
      if (response.length > 2000) throw new RangeError("Owner response cannot exceed 2000 characters.");

      return client.from("app_feedback")
        .update({ status, owner_response: response, reviewed_at: reviewedAt })
        .eq("id", feedbackId)
        .select("id")
        .maybeSingle();
    }
  });
}
