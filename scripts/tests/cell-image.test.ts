import assert from "node:assert/strict";
import test from "node:test";
import { cellEmbeds, setEmbedWidth, widestEmbed } from "../../src/core/cell-image";
import { editCell } from "../../src/core/ops";
import { parseTable, serializeTable } from "../../src/core/table";

test("没写过宽度：接上；写过：换掉；null：去掉", () => {
  assert.equal(setEmbedWidth("![[图.png]]", 0, 200), "![[图.png|200]]");
  assert.equal(setEmbedWidth("![[图.png|200]]", 0, 350.4), "![[图.png|350]]");
  assert.equal(setEmbedWidth("![[图.png|200]]", 0, null), "![[图.png]]");
  assert.equal(setEmbedWidth("![[图.png]]", 0, null), "![[图.png]]");
});

test("别名留着；宽高都写了的按比例", () => {
  assert.equal(setEmbedWidth("![[图.png|说明|200]]", 0, 100), "![[图.png|说明|100]]");
  assert.equal(setEmbedWidth("![[图.png|说明]]", 0, 100), "![[图.png|说明|100]]");
  assert.equal(setEmbedWidth("![[图.png|200|center]]", 0, 100), "![[图.png|100|center]]");
  assert.equal(setEmbedWidth("![[图.png|200x100]]", 0, 300), "![[图.png|300x150]]");
});

test("网络图片", () => {
  assert.equal(setEmbedWidth("![](https://a.b/c.png)", 0, 200), "![200](https://a.b/c.png)");
  assert.equal(setEmbedWidth("![200](https://a.b/c.png)", 0, 90), "![90](https://a.b/c.png)");
  assert.equal(setEmbedWidth("![猫|200](https://a.b/c(1).png \"标题\")", 0, 90), "![猫|90](https://a.b/c(1).png \"标题\")");
  assert.equal(setEmbedWidth("![猫](<a b.png>)", 0, 90), "![猫|90](<a b.png>)");
  assert.equal(setEmbedWidth("![猫|90](x.png)", 0, null), "![猫](x.png)");
});

test("一格多张：只改那一张；前后的字、换行不动；太小有下限", () => {
  const md = "前 ![[a.png]]\n![[a.png|80]] 后 ![](https://x/y.png)";
  assert.equal(setEmbedWidth(md, 1, 120), "前 ![[a.png]]\n![[a.png|120]] 后 ![](https://x/y.png)");
  assert.equal(setEmbedWidth(md, 2, 3), "前 ![[a.png]]\n![[a.png|80]] 后 ![24](https://x/y.png)");
  assert.equal(setEmbedWidth(md, 3, 100), md);
});

test("行内代码、转义的不算；带链接的图片算", () => {
  assert.deepEqual(cellEmbeds("`![[a.png]]` \\![[b.png]] ![[c.png|9]] [![](d.png)](https://e)").map((e) => e.link), ["c.png", "d.png"]);
  assert.deepEqual(cellEmbeds("``a ` ![[a.png]]`` ![[b.png]]").map((e) => e.link), ["b.png"]);
});

test("格子里写着的最大宽度", () => {
  assert.equal(widestEmbed("没有图"), 0);
  assert.equal(widestEmbed("![[a.png]]"), 0);
  assert.equal(widestEmbed("![[a.png|80]] ![猫|300x20](b.png) ![120](c.png) `![[d.png|900]]`"), 300);
});

test("写回笔记：竖线转义，再读回来一样", () => {
  const t = parseTable(["| a | b |", "| --- | --- |", "| ![[图.png\\|50]] | x |"])!;
  const n = editCell(t, 1, 0, setEmbedWidth(t.cells[1][0], 0, 200));
  const src = serializeTable(n);
  assert.ok(String(src).includes("![[图.png\\|200]]"), String(src));
  assert.ok(String(src).includes("| x"));
});
