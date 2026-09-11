import { JSDOM } from "jsdom";
import { readFileSync } from "fs";

const bundle = readFileSync("/tmp/bundle.js", "utf8");

const dom = new JSDOM(`<!DOCTYPE html><html><body><div id="root"></div></body></html>`, {
  url: "http://localhost:8091/",
  pretendToBeVisual: true,
  runScripts: "outside-only",
});

const { window } = dom;

// Forward Node globals the Metro/RNW bundle expects
window.fetch = globalThis.fetch.bind(globalThis);
window.WebSocket = globalThis.WebSocket;
window.Headers = globalThis.Headers;
window.Request = globalThis.Request;
window.Response = globalThis.Response;
window.AbortController = globalThis.AbortController;
window.console = console;

const errors = [];
window.addEventListener("error", (e) => {
  errors.push("window.error: " + (e.error?.stack || e.message));
});
process.on("unhandledRejection", (r) => {
  errors.push("unhandledRejection: " + (r?.stack || r));
});

const origError = console.error;
console.error = (...args) => {
  errors.push("console.error: " + args.map(a => String(a?.stack || a)).join(" ").slice(0, 2000));
  origError(...args);
};

try {
  window.eval(bundle);
  console.log("BUNDLE EVAL OK");
} catch (e) {
  console.log("EVAL THROW:", e?.stack?.slice(0, 3000) || e);
}

setTimeout(() => {
  console.log("=== root HTML (first 500) ===");
  console.log(window.document.getElementById("root")?.innerHTML?.slice(0, 500) ?? "(empty)");
  console.log("=== errors (" + errors.length + ") ===");
  errors.slice(0, 10).forEach(e => console.log(e.slice(0, 1500) + "\n---"));
  process.exit(0);
}, 15000);
