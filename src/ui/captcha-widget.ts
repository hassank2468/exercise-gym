const CAPTCHA_PROVIDERS = Object.freeze({
  hcaptcha: {
    apiName: "hcaptcha",
    scriptUrl: "https://js.hcaptcha.com/1/api.js?render=explicit"
  },
  turnstile: {
    apiName: "turnstile",
    scriptUrl: "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
  }
});

const scriptPromises = new WeakMap();

function getProviderApi(provider, windowObject) {
  const providerConfig = CAPTCHA_PROVIDERS[provider];
  if (!providerConfig) throw new Error("Unsupported CAPTCHA provider.");
  if (windowObject[providerConfig.apiName]) return Promise.resolve(windowObject[providerConfig.apiName]);

  let providerPromises = scriptPromises.get(windowObject);
  if (!providerPromises) {
    providerPromises = new Map();
    scriptPromises.set(windowObject, providerPromises);
  }
  if (providerPromises.has(provider)) return providerPromises.get(provider);

  const promise = new Promise((resolve, reject) => {
    const script = windowObject.document.createElement("script");
    script.src = providerConfig.scriptUrl;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      const api = windowObject[providerConfig.apiName];
      if (api) resolve(api);
      else reject(new Error("CAPTCHA provider script loaded without its API."));
    };
    script.onerror = () => reject(new Error("CAPTCHA provider script failed to load."));
    windowObject.document.head.appendChild(script);
  });
  providerPromises.set(provider, promise);
  promise.catch(() => providerPromises.delete(provider));
  return promise;
}

export async function renderCaptchaWidget({
  provider,
  siteKey,
  container,
  onVerify,
  onExpire,
  onError
}, windowObject = globalThis.window) {
  if (!windowObject || !container) throw new Error("CAPTCHA widget requires a browser window and container.");
  if (!siteKey || !siteKey.trim()) throw new Error("CAPTCHA site key is missing.");

  const api = await getProviderApi(provider, windowObject);
  const widgetId = api.render(container, {
    sitekey: siteKey.trim(),
    callback: onVerify,
    "expired-callback": onExpire,
    "error-callback": onError
  });

  return Object.freeze({
    reset() {
      api.reset(widgetId);
    },
    remove() {
      api.remove(widgetId);
    }
  });
}
