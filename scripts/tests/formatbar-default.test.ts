import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_FORMAT_BAR,
  FORMAT_HIGHLIGHT_COLORS,
  FORMAT_TEXT_COLORS,
  resolveFormatColors,
} from "../../src/obsidian/format-bar-config";

test("formatBar 默认开启，且合并旧配置时尊重显式保存的 false", () => {
  assert.equal(DEFAULT_FORMAT_BAR, true);
  const savedFresh: Partial<{ formatBar: boolean }> = {};
  const savedLegacy: Partial<{ formatBar: boolean }> = { formatBar: false };
  assert.equal(({ formatBar: DEFAULT_FORMAT_BAR, ...savedFresh }).formatBar, true);
  assert.equal(({ formatBar: DEFAULT_FORMAT_BAR, ...savedLegacy }).formatBar, false);
});

test("resolveFormatColors 按设置开关与脑图备注上下文决定是否返回色板", () => {
  assert.deepEqual(resolveFormatColors(DEFAULT_FORMAT_BAR, false), {
    text: FORMAT_TEXT_COLORS,
    highlight: FORMAT_HIGHLIGHT_COLORS,
  });
  assert.equal(resolveFormatColors(false, false), null);
  assert.deepEqual(resolveFormatColors(false, true), {
    text: FORMAT_TEXT_COLORS,
    highlight: FORMAT_HIGHLIGHT_COLORS,
  });
});

test("源码接线：host.ts 与 main.ts 使用默认开启并同步注释和文案", () => {
  const hostSrc = readFileSync("src/obsidian/host.ts", "utf8");
  const mainSrc = readFileSync("src/main.ts", "utf8");

  assert.equal(hostSrc.includes("formatBar: DEFAULT_FORMAT_BAR"), true);
  assert.equal(hostSrc.includes('resolveFormatColors(settings().formatBar, !!root?.closest(".mm-note-live"))'), true);
  assert.equal(hostSrc.includes("/** 编辑格子时选中文字浮出格式栏（加粗、颜色、荧光笔……）；默认开 */"), true);
  assert.equal(hostSrc.includes("/** 编辑格子时选中文字浮出格式栏（加粗、颜色、荧光笔……）；默认关 */"), false);
  assert.equal(mainSrc.includes("关掉后也能用快捷键"), true);
  assert.equal(mainSrc.includes("When off, you can still use the shortcuts:"), true);
});
