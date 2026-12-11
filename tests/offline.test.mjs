import assert from "node:assert/strict";
import { sentences, stats, basicSummary, hasWebGPU, progressTracker, cacheStatus, removeModel, MODEL_REPO } from "../public/js/offline.js";
import { esc, md } from "../public/js/md.js";
assert.deepEqual(sentences("Hi there. How are you? Fine!"), ["Hi there.", "How are you?", "Fine!"]);
assert.equal(sentences("یہ ایک جملہ ہے۔ یہ دوسرا ہے۔").length, 2);
const s = stats("Cats are great. Cats sleep. Dogs bark.\n\nNew para here.");
assert.equal(s.paragraphs, 2); assert.equal(s.top[0][0], "cats"); assert.ok(s.words >= 9);
const t = "Solar power is growing fast. Solar panels are cheaper each year. Many homes now use solar power. The weather today is nice. Lunch was good. Solar energy helps the planet.";
const sum = basicSummary(t, 2); assert.equal(sum.length, 2); assert.ok(sum.every((x) => /solar/i.test(x)));
assert.deepEqual(basicSummary("One. Two.", 3), ["One.", "Two."]);
assert.equal(basicSummary("", 3).length, 0);
assert.equal(hasWebGPU(), false);
assert.ok(!md("<script>alert(1)</script>").includes("<script>"));
assert.ok(md("[x](javascript:alert(1))").indexOf("href") < 0);
assert.ok(md("```js\nlet a=1\n```").includes('data-a="cpcode"'));
assert.equal(esc('<"&\'>'), "&lt;&quot;&amp;&#39;&gt;");

// progress is combined across files and never exceeds 100%
{ const seen = []; const t = progressTracker((x) => seen.push(x));
  t({ status: "progress", file: "a", loaded: 5, total: 10 }); t({ status: "progress", file: "b", loaded: 0, total: 90 }); t({ status: "done", file: "a" });
  const last = seen[seen.length - 1]; assert.equal(last.total, 100); assert.equal(last.loaded, 10); assert.ok(last.progress > 0.09 && last.progress <= 1);
  t({ status: "done", file: "b" }); assert.equal(seen[seen.length - 1].progress, 1); t({ status: "initiate" }); }
// cache status and removal use the browser cache as the source of truth
{ const store = new Map(); const mk = (u, n) => [u, { url: u, headers: { get: () => String(n) } }];
  globalThis.caches = { open: async () => ({ keys: async () => [...store.values()].map((x) => ({ url: x.url })), match: async (r) => store.get(r.url), delete: async (r) => store.delete(r.url) }) };
  assert.equal((await cacheStatus()).present, false);
  for (const f of ["config.json", "tokenizer.json", "onnx/model_q4.onnx"]) { const [u, v] = mk(`https://huggingface.co/${MODEL_REPO}/resolve/main/${f}`, 100); store.set(u, v); }
  let st = await cacheStatus(); assert.equal(st.present, true); assert.equal(st.bytes, 300);
  store.delete(`https://huggingface.co/${MODEL_REPO}/resolve/main/onnx/model_q4.onnx`); assert.equal((await cacheStatus()).present, false, "missing weights = not installed");
  assert.equal(await removeModel(), 2); assert.equal((await cacheStatus()).files, 0); delete globalThis.caches; }

console.log("offline + md unit checks passed");
