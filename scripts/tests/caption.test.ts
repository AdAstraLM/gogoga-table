import { test } from "node:test";
import assert from "node:assert/strict";
import { capHash, captionLines, hangPrefixLength, setCaption } from "../../src/core/caption";
import { CAP_NOTE_SCALE, capNoteFontSize, parsePx } from "../../src/obsidian/cap-align";
import { findTables } from "../../src/core/find";

// 表标题、表注（ZhangLe、大脑袋范同学）：普通一行字 + 注释里记指纹
const L = (s: string) => s.split("\n");
const T = "| 月份 | 金额 |\n| --- | --- |\n| 1 月 | 100 |";
const first = (lines: string[]) => findTables(lines)[0];

test("加表标题：表格上面一行字、空一行，注释里记指纹；选中标题那一行", () => {
  const lines = L(`开头\n\n${T}\n\n正文`);
  const r = setCaption(lines, first(lines), "title", true, "表标题")!;
  assert.deepEqual(r.lines, L(`开头\n\n表标题\n\n${T}\n<!-- gogoga-table: {"title":"${capHash("表标题")}"} -->\n\n正文`));
  assert.equal(r.lines[r.select!], "表标题");
  assert.equal(captionLines(r.lines, first(r.lines)).title, 2);
});

test("表格紧贴在标题行下面：标题前面补空行", () => {
  const lines = L(`# 小节\n${T}`);
  const r = setCaption(lines, first(lines), "title", true, "表标题")!;
  assert.deepEqual(r.lines.slice(0, 4), ["# 小节", "", "表标题", ""]);
});

test("加表注：紧贴在注释下面；注释下面原来紧贴着字时表注后面空一行", () => {
  const lines = L(`${T}\n<!-- gogoga-table: {"w":[100]} -->\n紧贴的字`);
  const r = setCaption(lines, first(lines), "note", true, "表注")!;
  assert.deepEqual(r.lines, L(`${T}\n<!-- gogoga-table: {"w":[100],"note":"${capHash("表注")}"} -->\n表注\n\n紧贴的字`));
  assert.equal(r.lines[r.select!], "表注");
  assert.equal(captionLines(r.lines, first(r.lines)).note, 4);
});

test("去掉：连同那一行字删掉，另一种留着；都去掉时注释也去掉", () => {
  const h1 = capHash("表 1 销售"), h2 = capHash("来源：财务");
  const lines = L(`开头\n\n表 1 销售\n\n${T}\n<!-- gogoga-table: {"title":"${h1}","note":"${h2}"} -->\n来源：财务\n\n正文`);
  const a = setCaption(lines, first(lines), "title", false, "")!;
  assert.deepEqual(a.lines, L(`开头\n\n${T}\n<!-- gogoga-table: {"note":"${h2}"} -->\n来源：财务\n\n正文`));
  const b = setCaption(a.lines, first(a.lines), "note", false, "")!;
  assert.deepEqual(b.lines, L(`开头\n\n${T}\n\n正文`));
});

test("指纹对不上不算：标题那行连同空行被删了，上面的正文不会被当成标题、也不会被删", () => {
  const lines = L(`一段正文\n\n${T}\n<!-- gogoga-table: {"title":"${capHash("表标题")}"} -->`);
  assert.equal(captionLines(lines, first(lines)).title, null);
  assert.equal(setCaption(lines, first(lines), "title", false, ""), null);
});

test("标题那行上面紧贴着别的字（是一段话的最后一行）：不算", () => {
  const lines = L(`上一行\n表标题\n\n${T}\n<!-- gogoga-table: {"title":"${capHash("表标题")}"} -->`);
  assert.equal(captionLines(lines, first(lines)).title, null);
});

test("列表、引用里的表格不给加", () => {
  const lines = L(`- 一项\n\n\t${T.split("\n").join("\n\t")}`);
  const b = first(lines);
  assert.ok(b && b.owner !== null);
  assert.equal(setCaption(lines, b, "title", true, "表标题"), null);
});

// B 站 ZhangLe 2026-12-07：表注能写多行（紧贴注释下面的一整段），指纹记整段
test("多行表注：紧贴注释下面的一整段都算，noteEnd 是最后一行", () => {
  const h = capHash("来源：财务\n单位：万元");
  const lines = L(`${T}\n<!-- gogoga-table: {"note":"${h}"} -->\n来源：财务\n单位：万元\n\n正文`);
  const c = captionLines(lines, first(lines));
  assert.equal(c.note, 4);
  assert.equal(c.noteEnd, 5);
});

test("老笔记：表注下面紧贴着别的字，指纹只对得上第一行：只算第一行", () => {
  const lines = L(`${T}\n<!-- gogoga-table: {"note":"${capHash("来源：财务")}"} -->\n来源：财务\n紧贴的字`);
  const c = captionLines(lines, first(lines));
  assert.equal(c.note, 4);
  assert.equal(c.noteEnd, 4);
});

test("去掉多行表注：整段一起删", () => {
  const h = capHash("来源：财务\n单位：万元");
  const lines = L(`${T}\n<!-- gogoga-table: {"note":"${h}"} -->\n来源：财务\n单位：万元\n\n正文`);
  const r = setCaption(lines, first(lines), "note", false, "")!;
  assert.deepEqual(r.lines, L(`${T}\n\n正文`));
});

test("表注悬挂缩进：第一行以「注:」「注：」「Note(s):」开头时量到冒号和后面的空格为止", () => {
  assert.equal(hangPrefixLength("注:1 城镇道路的边缘是指道路红线；"), 2);
  assert.equal(hangPrefixLength("注：1 城镇道路"), 2);
  assert.equal(hangPrefixLength("注： 1 城镇道路"), 3);
  assert.equal(hangPrefixLength("注 : 1"), 4);
  assert.equal(hangPrefixLength("Note: a"), 6);
  assert.equal(hangPrefixLength("NOTES:a"), 6);
  assert.equal(hangPrefixLength("notes： a"), 7);
});

test("表注悬挂缩进：不以「注」开头、只有「注:」、注后面没冒号的不缩进", () => {
  assert.equal(hangPrefixLength("数据来源：财务部"), 0);
  assert.equal(hangPrefixLength("注意：别写错"), 0);
  assert.equal(hangPrefixLength("注:"), 0);
  assert.equal(hangPrefixLength("注：  "), 0);
  assert.equal(hangPrefixLength("备注：x"), 0);
  assert.equal(hangPrefixLength("Notebook: x"), 0);
  assert.equal(hangPrefixLength(""), 0);
});

test("parsePx 仅解析正有限 px 长度", () => {
  assert.equal(parsePx("15px"), 15);
  assert.equal(parsePx(" 13.995px "), 13.995);
  assert.equal(parsePx("0.93em"), 0);
  assert.equal(parsePx("inherit"), 0);
  assert.equal(parsePx("0px"), 0);
  assert.equal(parsePx("-4px"), 0);
  assert.equal(parsePx(""), 0);
  assert.equal(parsePx(null), 0);
});

test("capNoteFontSize 覆盖默认五档、极端值、主题回退与严格小于约束", () => {
  assert.equal(CAP_NOTE_SCALE, 0.875);
  for (const fs of [0.5, 0.75, 0.85, 1, 1.15, 1.3, 3]) {
    const base = 15 * fs;
    const note = capNoteFontSize("15px", fs === 1 ? "" : String(fs));
    assert.ok(note > 0 && note < base, `fs=${fs}: note=${note}, base=${base}`);
    assert.ok(Math.abs(note - base * 0.875) <= 0.01, `fs=${fs}: note=${note}, expected=${base * 0.875}`);
  }
  // 主题（如 Cupertino）按 13.995px、回退到 .ggt-table 计算字号（如 Catppuccin inherit 或不支持 @property）
  const cup = capNoteFontSize("13.995px", "0.75");
  assert.ok(cup > 0 && cup < 13.995 * 0.75);
  assert.equal(capNoteFontSize("0.93em", "0.85", "16px"), 11.9);
  assert.equal(capNoteFontSize("inherit", "1", "14px"), 12.25);
  // 离屏/空值返回 0；非法 fs 回退到 1
  assert.equal(capNoteFontSize("", "0.85"), 0);
  assert.equal(capNoteFontSize("0px", "1"), 0);
  assert.equal(capNoteFontSize("15px", "bad"), 13.13);
  assert.equal(capNoteFontSize("15px", "-2"), 13.13);
  // 极小正值也保持严格小于基础字号
  assert.ok(capNoteFontSize("0.02px", "1") < 0.02);
  assert.equal(capNoteFontSize("0.01px", "1"), 0.01);
});
