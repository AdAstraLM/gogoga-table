import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { mountFullscreenLayer, type FullscreenLayerDoc, type FullscreenLayerEl } from "../../src/editor/fullscreen-layer";

function makeDoc(opts: { mobile: boolean; matchesEditable: boolean }) {
  const events: string[] = [];
  let snapshotOnAppend: {
    className: string;
    tabIndex: number;
    coversNativeChrome: string | undefined;
    ignoreSwipe: string | undefined;
  } | null = null;
  let blurCount = 0;
  let lastSelector = "";
  const doc: FullscreenLayerDoc<FullscreenLayerEl> = {
    body: {
      classList: { contains: (token) => token === "is-mobile" && opts.mobile },
      appendChild(node) {
        events.push("append");
        snapshotOnAppend = {
          className: node.className,
          tabIndex: node.tabIndex,
          coversNativeChrome: node.dataset.coversNativeChrome,
          ignoreSwipe: node.dataset.ignoreSwipe,
        };
        return node;
      },
    },
    activeElement: {
      matches(selector) {
        lastSelector = selector;
        return opts.matchesEditable;
      },
      blur() {
        blurCount += 1;
        events.push("blur");
      },
    },
    createElement() {
      return { className: "", tabIndex: 0, dataset: {} };
    },
  };
  return {
    doc,
    events,
    getSnapshot: () => snapshotOnAppend,
    getBlurCount: () => blurCount,
    getLastSelector: () => lastSelector,
  };
}

test("插入 body 前已设置 className、tabIndex、coversNativeChrome 与 ignoreSwipe", () => {
  const h = makeDoc({ mobile: true, matchesEditable: false });
  const layer = mountFullscreenLayer(h.doc);
  assert.deepEqual(h.getSnapshot(), {
    className: "ggt-fs-layer",
    tabIndex: -1,
    coversNativeChrome: "true",
    ignoreSwipe: "true",
  });
  assert.equal(layer.dataset.coversNativeChrome, "true");
  assert.equal(layer.dataset.ignoreSwipe, "true");
});

test("移动端打开全屏前先 blur 可编辑元素，桌面端与非编辑元素不 blur", () => {
  const mobileEditable = makeDoc({ mobile: true, matchesEditable: true });
  mountFullscreenLayer(mobileEditable.doc);
  assert.equal(mobileEditable.getBlurCount(), 1);
  assert.equal(mobileEditable.getLastSelector(), "input, textarea, [contenteditable='true']");
  assert.deepEqual(mobileEditable.events, ["blur", "append"]);

  const mobilePlain = makeDoc({ mobile: true, matchesEditable: false });
  mountFullscreenLayer(mobilePlain.doc);
  assert.equal(mobilePlain.getBlurCount(), 0);
  assert.deepEqual(mobilePlain.events, ["append"]);

  const desktopEditable = makeDoc({ mobile: false, matchesEditable: true });
  mountFullscreenLayer(desktopEditable.doc);
  assert.equal(desktopEditable.getBlurCount(), 0);
  assert.deepEqual(desktopEditable.events, ["append"]);
});

test("styles.css 全屏层与移动端顶栏避让 overlay 变量和安全区", () => {
  const css = readFileSync("styles.css", "utf8");
  const layerRule = css.match(/^\.ggt-fs-layer\s*\{[^}]+\}/m)?.[0] ?? "";
  assert.match(layerRule, /inset:\s*var\(--overlay-top,\s*0px\)\s+0\s+0\s+0/);
  assert.match(layerRule, /max\(4vh,\s*var\(--overlay-controls-top,\s*0px\)\)/);

  const mobileBarRule = css.match(/^\.is-mobile \.ggt-fs-bar\s*\{[^}]+\}/m)?.[0] ?? "";
  assert.match(mobileBarRule, /var\(--overlay-controls-top,\s*0px\)/);
  assert.match(mobileBarRule, /--safe-area-inset-top/);
  assert.match(mobileBarRule, /--safe-area-inset-right/);
  assert.match(mobileBarRule, /--safe-area-inset-left/);
});
