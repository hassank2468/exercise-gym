const config = window.FORM_CONFIG || {};
const captchaConfig = Object.freeze({
  provider: typeof config.captchaProvider === "string" ? config.captchaProvider.trim().toLowerCase() : "",
  siteKey: typeof config.captchaSiteKey === "string" ? config.captchaSiteKey.trim() : ""
});
let supabase = null;
let configurationError = null;

const supabaseInitialization = config.supabaseUrl && config.supabaseAnonKey
  ? import("https://esm.sh/@supabase/supabase-js@2.121.0")
    .then(({ createClient }) => {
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
      return supabase;
    })
    .catch((error) => {
      configurationError = error;
      return null;
    })
  : Promise.resolve(null);

export { captchaConfig, configurationError, supabase, supabaseInitialization };
