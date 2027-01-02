/* Ambient declarations for the pragmatic TypeScript migration.
   The app stays dependency-free vanilla ES modules; these describe the
   browser-only global config and the CDN module import that tsc cannot
   resolve on its own. */

interface GymFormConfig {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  captchaProvider?: string;
  captchaSiteKey?: string;
  [key: string]: unknown;
}

interface Window {
  FORM_CONFIG?: GymFormConfig;
}

/* Migration escape hatch: the pre-migration JavaScript read dynamic DOM
   properties (form values, dataset keys, dialog controls) with no type
   information. Keep that behaviour untyped rather than rewriting every call
   site; runtime behaviour is unchanged. */
interface Element {
  [dynamicDomProperty: string]: any;
}

interface EventTarget {
  [dynamicDomProperty: string]: any;
}

declare module "https://esm.sh/@supabase/supabase-js@2.121.0" {
  export function createClient(url: string, key: string, options?: Record<string, unknown>): any;
}