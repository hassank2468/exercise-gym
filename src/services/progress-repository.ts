function requireUserId(userId) {
  if (typeof userId !== "string" || !userId.trim()) throw new TypeError("A signed-in user is required.");
  return userId;
}

export function createProgressRepository(client) {
  if (!client || typeof client.from !== "function") {
    throw new TypeError("A Supabase client is required.");
  }

  return Object.freeze({
    load(userId) {
      return client.from("user_progress")
        .select("data")
        .eq("user_id", requireUserId(userId))
        .maybeSingle();
    },

    save(userId, data, updatedAt) {
      requireUserId(userId);
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new TypeError("Progress data must be a JSON object.");
      }
      if (typeof updatedAt !== "string" || !Number.isFinite(Date.parse(updatedAt))) {
        throw new TypeError("A valid progress timestamp is required.");
      }
      return client.from("user_progress").upsert({
        user_id: userId,
        data,
        updated_at: updatedAt
      }, { onConflict: "user_id" });
    },

    delete(userId) {
      return client.from("user_progress").delete().eq("user_id", requireUserId(userId));
    }
  });
}
