const config = window.FORM_CONFIG || {};
let supabase = null;
let configurationError = null;

if (config.supabaseUrl && config.supabaseAnonKey) {
  try {
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.121.0");
    const url = new URL(config.supabaseUrl);
    if (url.protocol !== "https:" && url.hostname !== "localhost") {
      throw new Error("The authentication endpoint must use HTTPS.");
    }

    supabase = createClient(url.toString(), config.supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true
      }
    });
  } catch (error) {
    configurationError = error;
  }
}

export { configurationError, supabase };
