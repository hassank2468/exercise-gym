import assert from "node:assert/strict";
import test from "node:test";
import { escapeHtml } from "../src/lib/html.js";

test("escapes all HTML-significant characters before interpolation", () => {
  assert.equal(escapeHtml(`<script src="x">&'`), "&lt;script src=&quot;x&quot;&gt;&amp;&#39;");
});

test("converts nullish input to safe text", () => {
  assert.equal(escapeHtml(null), "null");
});
