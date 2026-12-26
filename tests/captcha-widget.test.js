import test from "node:test";
import assert from "node:assert/strict";
import { renderCaptchaWidget } from "../src/ui/captcha-widget.js";

for (const provider of ["hcaptcha", "turnstile"]) {
  test(`renders a ${provider} widget and exposes reset and remove`, async () => {
    const calls = [];
    const script = {};
    const api = {
      render(container, options) {
        calls.push({ type: "render", container, options });
        return "widget-id";
      },
      reset(widgetId) {
        calls.push({ type: "reset", widgetId });
      },
      remove(widgetId) {
        calls.push({ type: "remove", widgetId });
      }
    };
    const windowObject = {
      document: {
        createElement(tagName) {
          assert.equal(tagName, "script");
          return script;
        },
        head: {
          appendChild(addedScript) {
            assert.equal(addedScript, script);
            windowObject[provider] = api;
            addedScript.onload();
          }
        }
      }
    };
    const container = {};
    const onVerify = () => {};
    const onExpire = () => {};
    const onError = () => {};

    const widget = await renderCaptchaWidget({
      provider,
      siteKey: " public-site-key ",
      container,
      onVerify,
      onExpire,
      onError
    }, windowObject);

    assert.equal(script.async, true);
    assert.equal(script.defer, true);
    assert.match(script.src, provider === "hcaptcha" ? /hcaptcha\.com/ : /cloudflare\.com\/turnstile/);
    assert.deepEqual(calls[0], {
      type: "render",
      container,
      options: {
        sitekey: "public-site-key",
        callback: onVerify,
        "expired-callback": onExpire,
        "error-callback": onError
      }
    });

    widget.reset();
    widget.remove();
    assert.deepEqual(calls.slice(1), [
      { type: "reset", widgetId: "widget-id" },
      { type: "remove", widgetId: "widget-id" }
    ]);
  });
}

test("rejects a CAPTCHA provider that the app does not support", async () => {
  await assert.rejects(() => renderCaptchaWidget({
    provider: "unknown",
    siteKey: "public-site-key",
    container: {}
  }, { document: {} }), /Unsupported CAPTCHA provider/);
});
