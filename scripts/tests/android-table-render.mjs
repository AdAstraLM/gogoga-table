// Run against a trusted Android test vault named gg-table-issue39 with only gogoga-table installed.
// Create Table.md with this table between blank lines: | Name | Count |, | --- | --- |, | Alpha | 42 |.
// Forward the Obsidian WebView DevTools socket with adb, then run:
// node scripts/tests/android-table-render.mjs http://localhost:9572
import assert from "node:assert/strict";
import { once } from "node:events";

const cdp = new URL(process.argv[2]);
assert.ok(["localhost", "127.0.0.1"].includes(cdp.hostname), "Use a local DevTools forward");
const targets = await (await fetch(new URL("/json/list", cdp))).json();
const page = targets.find((target) => target.type === "page" && target.url === "http://localhost/");
assert.ok(page?.webSocketDebuggerUrl, "Obsidian WebView target not found");
const socket = new WebSocket(page.webSocketDebuggerUrl);
const pending = new Map();
let nextId = 0;
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  } else if (message.method === "Runtime.exceptionThrown" || message.params?.type === "error") {
    console.error(JSON.stringify(message.params));
  }
});
await once(socket, "open");

function send(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

// A text node and positive cell dimensions alone do not prove the text was painted.
// Read the captured pixels over the actual text bounds, inside the cell's borders.
async function paintedText(png, bounds) {
  return evaluate(`(async () => {
    const img = new Image();
    img.src = "data:image/png;base64,${png}";
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    return ${JSON.stringify(bounds)}.map(([x, y, w, h]) => {
      const sx = img.width / innerWidth, sy = img.height / innerHeight;
      const { data } = ctx.getImageData(Math.floor(x * sx), Math.floor(y * sy), Math.ceil(w * sx), Math.ceil(h * sy));
      let min = 255, max = 0;
      for (let i = 0; i < data.length; i += 4) {
        const lightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
        min = Math.min(min, lightness);
        max = Math.max(max, lightness);
      }
      return max - min;
    });
  })()`);
}

try {
  await send("Runtime.enable");
  const environment = await evaluate(`({
    ua: navigator.userAgent, vault: app.vault.getName(), plugins: Object.keys(app.plugins.manifests)
  })`);
  console.log(environment);
  assert.match(environment.ua, /Android.+Chrome\/.+obsidian\//);
  assert.equal(environment.vault, "gg-table-issue39");
  assert.deepEqual(environment.plugins, ["gogoga-table"]);
  const failures = [];
  for (const enabled of [false, true]) {
    await evaluate(`(async () => {
      const id = "gogoga-table";
      if (!!app.plugins.plugins[id] !== ${enabled}) {
        await app.plugins[${enabled} ? "enablePluginAndSave" : "disablePluginAndSave"](id);
      }
      if (!!app.plugins.plugins[id] !== ${enabled}) throw new Error("Failed to toggle table plugin");
    })()`);
    for (const mode of ["source", "preview"]) {
      const label = `${mode === "source" ? "Live Preview" : "Reading View"}, plugin ${enabled ? "on" : "off"}`;
      await evaluate(`(async () => {
        const leaf = app.workspace.getLeaf();
        const file = app.vault.getAbstractFileByPath("Table.md");
        if (!file) throw new Error("Missing Table.md");
        const state = { mode: "${mode}", source: false };
        await leaf.openFile(file, { state });
        await leaf.setViewState({ ...leaf.getViewState(), state: { ...leaf.getViewState().state, ...state } });
        leaf.view.editor?.setCursor({ line: 0, ch: 0 });
      })()`);
      const bounds = await evaluate(`(async () => {
        const tableSelector = ${enabled} ? ".ggt-table" : "table:not(.ggt-table)";
        const viewSelector = "${mode}" === "source" ? ".markdown-source-view.is-live-preview" : ".markdown-preview-view";
        for (let i = 0; i < 60; i++) {
          const view = app.workspace.getLeaf().view.contentEl.querySelector(viewSelector);
          const table = [...(view?.querySelectorAll(tableSelector) ?? [])].find((el) => el.offsetWidth > 0);
          const cells = [...(table?.querySelectorAll("th, td") ?? [])];
          if (cells.map((cell) => cell.textContent.trim()).join("|") === "Name|Count|Alpha|42") {
            return cells.map((cell) => {
              const range = document.createRange();
              range.selectNodeContents(cell.querySelector(".ggt-content") ?? cell);
              const { x, y, width, height } = range.getBoundingClientRect();
              return [x, y, width, height];
            });
          }
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
        return null;
      })()`);
      if (!bounds || bounds.some(([, , w, h]) => w <= 0 || h <= 0)) {
        failures.push(`${label}: expected cells are missing or have no text bounds`);
        continue;
      }
      await new Promise((resolve) => setTimeout(resolve, 300));
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      const contrast = await paintedText(data, bounds);
      console.log(label, { bounds, contrast });
      if (contrast.some((value) => value < 45)) failures.push(`${label}: expected cell text was not painted`);
    }
  }
  assert.deepEqual(failures, []);
} finally {
  socket.close();
}
