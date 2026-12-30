import assert from "node:assert/strict";
import test from "node:test";
import { RangeSetBuilder, Text } from "@codemirror/state";
import { Decoration, type DecorationSet, WidgetType } from "@codemirror/view";
import { blockAtPos, inFoldedRange, resolveCrossTable, targetPosOnLine } from "../../src/obsidian/arrow-across";

class DummyWidget extends WidgetType {
  constructor(readonly callout = false) {
    super();
  }
  toDOM(): HTMLElement {
    return document.createElement("div");
  }
}

type SpecItem =
  | { kind: "line"; line: number; cls: string }
  | { kind: "block"; startLine: number; endLine: number; widget?: boolean; callout?: boolean };

function buildDeco(doc: Text, items: SpecItem[]): DecorationSet {
  const b = new RangeSetBuilder<Decoration>();
  for (const it of items) {
    if (it.kind === "line") {
      const from = doc.line(it.line + 1).from;
      b.add(from, from, Decoration.line({ class: it.cls }));
    } else {
      const from = doc.line(it.startLine + 1).from;
      const to = doc.line(it.endLine + 1).to;
      if (it.widget) b.add(from, to, Decoration.replace({ block: true, widget: new DummyWidget(!!it.callout) }));
      else b.add(from, to, Decoration.replace({ block: true, callout: !!it.callout }));
    }
  }
  return b.finish();
}

function buildFold(ranges: [number, number][]): DecorationSet {
  const b = new RangeSetBuilder<Decoration>();
  for (const [a, c] of ranges) b.add(a, c, Decoration.replace({}));
  return b.finish();
}

function linePos(doc: Text, line: number, ch = 0): number {
  return doc.line(line + 1).from + ch;
}

test("blockAtPos 忽略 Decoration.line 并在部件和注释行上读取 callout", () => {
  const doc = Text.of(["表标题", "", "| a | b |", "| --- | --- |", "<!-- meta -->", "表注"]);
  const deco = buildDeco(doc, [
    { kind: "line", line: 0, cls: "ggt-cap-title" },
    { kind: "block", startLine: 2, endLine: 3, widget: true, callout: true },
    { kind: "block", startLine: 4, endLine: 4, widget: false, callout: true },
    { kind: "line", line: 5, cls: "ggt-cap-note" },
  ]);
  assert.equal(blockAtPos(deco, linePos(doc, 0, 0)), null);
  assert.equal(blockAtPos(deco, linePos(doc, 5, 0)), null);
  assert.deepEqual(blockAtPos(deco, linePos(doc, 2, 0)), {
    from: doc.line(3).from,
    to: doc.line(4).to,
    callout: true,
  });
  assert.deepEqual(blockAtPos(deco, linePos(doc, 4, 0)), {
    from: doc.line(5).from,
    to: doc.line(5).to,
    callout: true,
  });
});

test("普通表格：正下方 ↑ 与正上方 ↓ 对称跨过表格，第二行不误跳", () => {
  const doc = Text.of(["上面一行", "", "|     |     |", "| --- | --- |", "", "下面一行"]);
  const deco = buildDeco(doc, [{ kind: "block", startLine: 2, endLine: 3, widget: true }]);
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 4), -1), { kind: "move", pos: linePos(doc, 1) });
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 1), 1), { kind: "move", pos: linePos(doc, 4) });
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 5), -1), { kind: "pass" });
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 0), 1), { kind: "pass" });
});

test("表格 + 注释行：跨过相邻块并保留相对列偏移", () => {
  const doc = Text.of(["# 标题文字测试", "| a | b |", "| --- | --- |", "| 1 | 2 |", "<!-- meta -->", "下面文字测试"]);
  const deco = buildDeco(doc, [
    { kind: "block", startLine: 1, endLine: 3, widget: true },
    { kind: "block", startLine: 4, endLine: 4, widget: false },
  ]);
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 5, 3), -1), { kind: "move", pos: linePos(doc, 0, 3) });
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 0, 3), 1), { kind: "move", pos: linePos(doc, 5, 3) });
  // 目标行更短时钳制到行尾
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 5, 6), -1), { kind: "move", pos: linePos(doc, 0, 6) });
  const shortDoc = Text.of(["短", "| a | b |", "| --- | --- |", "<!-- meta -->", "很长的一行文字"]);
  const shortDeco = buildDeco(shortDoc, [
    { kind: "block", startLine: 1, endLine: 2, widget: true },
    { kind: "block", startLine: 3, endLine: 3, widget: false },
  ]);
  assert.deepEqual(resolveCrossTable(shortDoc, shortDeco, linePos(shortDoc, 4, 5), -1), { kind: "move", pos: linePos(shortDoc, 0, 1) });
});

test("折行段落：moveVertically 仍在当前逻辑行内时交还默认处理", () => {
  const doc = Text.of(["上", "| a | b |", "| --- | --- |", "这是一段折行的长段落文字"]);
  const deco = buildDeco(doc, [{ kind: "block", startLine: 1, endLine: 2, widget: true }]);
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 3, 10), -1, linePos(doc, 3, 4)), { kind: "pass" });
  // movedHead 等于 head（如文首/文末未移动）不视为折行内移动
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 3, 0), -1, linePos(doc, 3, 0)), { kind: "move", pos: linePos(doc, 0, 0) });
});

test("文首表格按 ↑ 和文末无换行表格按 ↓ 返回 stay", () => {
  const topDoc = Text.of(["| a | b |", "| --- | --- |", "<!-- meta -->", "", "下面"]);
  const topDeco = buildDeco(topDoc, [
    { kind: "block", startLine: 0, endLine: 1, widget: true },
    { kind: "block", startLine: 2, endLine: 2, widget: false },
  ]);
  assert.deepEqual(resolveCrossTable(topDoc, topDeco, linePos(topDoc, 3), -1), { kind: "stay" });

  const endDoc = Text.of(["上面", "", "| a | b |", "| --- | --- |", "<!-- meta -->"]);
  const endDeco = buildDeco(endDoc, [
    { kind: "block", startLine: 2, endLine: 3, widget: true },
    { kind: "block", startLine: 4, endLine: 4, widget: false },
  ]);
  assert.deepEqual(resolveCrossTable(endDoc, endDeco, linePos(endDoc, 1), 1), { kind: "stay" });
});

test("尾随 ^id、TBLFM、Linter 空行间隔均保持可达且不卡住", () => {
  const doc = Text.of(["上面", "", "| a | b |", "| --- | --- |", "^tbl", "", "<!-- meta -->", "下面"]);
  const deco = buildDeco(doc, [
    { kind: "block", startLine: 2, endLine: 3, widget: true },
    { kind: "block", startLine: 6, endLine: 6, widget: false },
  ]);
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 7), -1), { kind: "move", pos: linePos(doc, 5) });
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 5), -1), { kind: "pass" });
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 4), -1), { kind: "move", pos: linePos(doc, 1) });

  const tblfmDoc = Text.of(["上面", "", "| a | b |", "| --- | --- |", "<!-- TBLFM: $2=$1 -->", "<!-- meta -->", "下面"]);
  const tblfmDeco = buildDeco(tblfmDoc, [
    { kind: "block", startLine: 2, endLine: 3, widget: true },
    { kind: "block", startLine: 5, endLine: 5, widget: false },
  ]);
  assert.deepEqual(resolveCrossTable(tblfmDoc, tblfmDeco, linePos(tblfmDoc, 6), -1), { kind: "move", pos: linePos(tblfmDoc, 4) });
  assert.deepEqual(resolveCrossTable(tblfmDoc, tblfmDeco, linePos(tblfmDoc, 4), -1), { kind: "move", pos: linePos(tblfmDoc, 1) });
});

test("隐藏行导致 movedHead 直接落进装饰块时也跨过表格", () => {
  const doc = Text.of(["上面", "", "| a | b |", "| --- | --- |", "%% hidden %%", "", "下面"]);
  const deco = buildDeco(doc, [{ kind: "block", startLine: 2, endLine: 3, widget: true }]);
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 6), -1, linePos(doc, 3, 0)), { kind: "move", pos: linePos(doc, 1) });
});

test("折叠范围内的相邻或目标位置返回 pass", () => {
  const doc = Text.of(["# h", "| a | b |", "| --- | --- |", "<!-- meta -->", "下面"]);
  const deco = buildDeco(doc, [
    { kind: "block", startLine: 1, endLine: 2, widget: true },
    { kind: "block", startLine: 3, endLine: 3, widget: false },
  ]);
  const folded = buildFold([[doc.line(1).to, doc.line(4).to]]);
  assert.equal(inFoldedRange(folded, linePos(doc, 3, 2)), true);
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 4), -1, null, folded), { kind: "pass" });
  const foldedAbove = buildFold([[doc.line(1).from, doc.line(1).to]]);
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 4), -1, null, foldedAbove), { kind: "pass" });
});

test("相邻两张表格一次连续跨过", () => {
  const doc = Text.of(["前", "| a | b |", "| --- | --- |", "| c | d |", "| --- | --- |", "后"]);
  const deco = buildDeco(doc, [
    { kind: "block", startLine: 1, endLine: 2, widget: true },
    { kind: "block", startLine: 3, endLine: 4, widget: true },
  ]);
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 5), -1), { kind: "move", pos: linePos(doc, 0) });
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 0), 1), { kind: "move", pos: linePos(doc, 5) });
});

test("引用块、多层引用、callout：光标留在 > 后", () => {
  const doc = Text.of(["", "> 上面", ">", "> | a | b |", "> | --- | --- |", "> <!-- meta -->", ">", "> 下面"]);
  const deco = buildDeco(doc, [
    { kind: "block", startLine: 3, endLine: 4, widget: true },
    { kind: "block", startLine: 5, endLine: 5, widget: false },
  ]);
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 6, 1), -1), { kind: "move", pos: linePos(doc, 2, 1) });
  assert.deepEqual(resolveCrossTable(doc, deco, linePos(doc, 2, 1), 1), { kind: "move", pos: linePos(doc, 6, 1) });

  // callout 末尾从外部（无 >）按 ↑，留在 callout 内且在 > 后
  const cDoc = Text.of(["> [!note] 标题", ">", "> | a | b |", "> | --- | --- |", "> <!-- meta -->", "", "结尾"]);
  const cDeco = buildDeco(cDoc, [
    { kind: "block", startLine: 2, endLine: 3, widget: true, callout: true },
    { kind: "block", startLine: 4, endLine: 4, widget: false, callout: true },
  ]);
  assert.deepEqual(resolveCrossTable(cDoc, cDeco, linePos(cDoc, 5, 0), -1), { kind: "move", pos: linePos(cDoc, 1, 1) });

  // 多层引用相对列偏移
  const nestedDoc = Text.of(["> > 前文测试", "> > | a | b |", "> > | --- | --- |", "> > 后文测试"]);
  assert.equal(targetPosOnLine("> > 后文测试", 6, nestedDoc.line(1)), nestedDoc.line(1).from + 6);
  assert.equal(targetPosOnLine("外面", 0, nestedDoc.line(1)), nestedDoc.line(1).from + 4);
});
