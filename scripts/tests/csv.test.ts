import { test } from "node:test";
import assert from "node:assert/strict";
import { CSV_BOM, CSV_SECRET_MASK, csvPathParts, tableToCSV, tableToCSVGrid, toCSV } from "../../src/core/clipboard";
import { findTables } from "../../src/core/find";
import { mergeCells, setCalc, setColKind, setFormula, setHidden } from "../../src/core/ops";
import { emptyTable, parseMetaLine, parseTable, type Table } from "../../src/core/table";

const MELD_HIDDEN = "%%🔐γ AQNbYDdwa/E6/R+Z9zkkA8y4kQTme2rv4ZR/35XYJwd9qph7SG5PjAPVZ+lo3zaq7YrBJaP7fBwJxBNy1anV75DyvxXca4SR+jtcAI+NqA== 🔐%%";
const MELD_HINTED = "🔐γ 💡我的提示💡AQNbYCD/D9bzyIK9rrfkSfL5ro6U58tU929EiZQeTdPcNtDUa4vBmPWcJ890nLksjXTrawQ7 🔐";
const MELD_BETA = "%%🔐β DkPa6ND8ocaIJM3EO74TvUoSzDL7d/7njGHNvaT41n2JL5w31XHp3osoMcBtzCn8BCZWkwCPtBFnZhPThtZATw== 🔐%%";

function load(md: string): Table {
  const lines = md.split("\n");
  const b = findTables(lines)[0];
  assert.ok(b, "should find table");
  const t = parseTable(lines.slice(b.start, b.end), b.meta);
  assert.ok(t, "should parse table");
  return t;
}

test("toCSV：空数组返回空串（加 BOM 也是空串）", () => {
  assert.equal(toCSV([]), "");
  assert.equal(toCSV([], true), "");
});

test("toCSV：RFC 4180 转义中文、逗号、双引号、LF、CRLF、单独 CR、空格子", () => {
  const grid = [
    ["名称", "备注", "值"],
    ["含,逗号", '含"双引号"', ""],
    ["第一行\n第二行", "windows\r\n换行", "old\rline"],
    ['a,"b"\nc', "普通", "123"],
  ];
  const raw = toCSV(grid);
  assert.equal(
    raw,
    [
      "名称,备注,值",
      '"含,逗号","含""双引号""",',
      '"第一行\n第二行","windows\r\n换行","old\rline"',
      '"a,""b""\nc",普通,123',
    ].join("\r\n"),
  );
  assert.equal(toCSV(grid, true), CSV_BOM + raw);
});

test("tableToCSV：<br> 换行与转义竖线正确导出，默认带 UTF-8 BOM", () => {
  const t = load([
    "| 标题 | 说明 |",
    "| --- | --- |",
    "| A\\|B | 一<br>二<br/>三<br />四 |",
    '| C,D | "引号" |',
  ].join("\n"));
  const csv = tableToCSV(t);
  assert.ok(csv.startsWith(CSV_BOM));
  assert.equal(
    csv.slice(1),
    [
      "标题,说明",
      'A|B,"一\n二\n三\n四"',
      '"C,D","""引号"""',
    ].join("\r\n"),
  );
});

test("tableToCSV：空表与只有表头的表格", () => {
  assert.equal(tableToCSV(emptyTable(2, 2), false), ",\r\n,");
  const headerOnly = load("| 甲 | 乙 |\n| --- | --- |");
  assert.equal(tableToCSV(headerOnly, false), "甲,乙");
});

test("tableToCSV：合并单元格（横向、纵向、2×2、去重）仅左上角导出内容", () => {
  let t = load([
    "| 部门 | 项目 | 数量 |",
    "| --- | --- | --- |",
    "| 研发 | 后端 | 2 |",
    "| 研发 | 前端 | 3 |",
    "| 测试 | 集成 | 1 |",
    "| 汇总 | 说明 | 6 |",
  ].join("\n"));
  t = mergeCells(t, { r1: 1, c1: 0, r2: 2, c2: 0 }); // 纵向：研发 + 研发 去重
  t = mergeCells(t, { r1: 3, c1: 1, r2: 4, c2: 2 }); // 2×2：集成, 1, 说明, 6
  assert.deepEqual(tableToCSVGrid(t), [
    ["部门", "项目", "数量"],
    ["研发", "后端", "2"],
    ["", "前端", "3"],
    ["测试", "集成\n1\n说明\n6", ""],
    ["汇总", "", ""],
  ]);
});

test("tableToCSV：隐藏列仍完整导出", () => {
  const t = setHidden(
    load("| A | B | C |\n| --- | --- | --- |\n| 1 | 秘 | 3 |"),
    [1],
    true,
  );
  assert.equal(tableToCSV(t, false), "A,B,C\r\n1,秘,3");
});

test("tableToCSV：公式列与合计行导出计算后的显示值，不含 {列名} 公式", () => {
  let t = load([
    "| 品名 | 单价 | 数量 | 小计 |",
    "| --- | --- | --- | --- |",
    "| 苹果 | 3 | 4 |  |",
    "| 香蕉 | 2.5 | 2 |  |",
  ].join("\n"));
  t = setFormula(t, 3, "{单价} * {数量}");
  t = setCalc(t, 3, "sum");
  const csv = tableToCSV(t, false);
  assert.ok(!csv.includes("{单价}"));
  assert.equal(
    csv,
    [
      "品名,单价,数量,小计",
      "苹果,3,4,12",
      "香蕉,2.5,2,5",
      "合计,,,17",
    ].join("\r\n"),
  );
});

test("tableToCSV：加密格（γ/带提示 γ/β/合并密文/混明文）统一遮罩，普通含 🔐 文字保留", () => {
  let t = parseTable(
    [
      "| 类型 | 内容 |",
      "| --- | --- |",
      `| gamma | ${MELD_HIDDEN} |`,
      `| hinted | ${MELD_HINTED} |`,
      `| beta | ${MELD_BETA} |`,
      "| empty |  |",
      `| merged_enc | ${MELD_HIDDEN}<br>${MELD_BETA} |`,
      `| mixed | ${MELD_HIDDEN} 备注 |`,
      "| emoji | 安全🔐提示 |",
    ],
    parseMetaLine('<!-- gogoga-table: {"ty":[null,{"t":"enc"}]} -->'),
  )!;
  t = setColKind(t, 1, "enc");
  const grid = tableToCSVGrid(t);
  assert.deepEqual(grid, [
    ["类型", "内容"],
    ["gamma", CSV_SECRET_MASK],
    ["hinted", CSV_SECRET_MASK],
    ["beta", CSV_SECRET_MASK],
    ["empty", ""],
    ["merged_enc", CSV_SECRET_MASK],
    ["mixed", `${CSV_SECRET_MASK} 备注`],
    ["emoji", "安全🔐提示"],
  ]);
  const csv = tableToCSV(t, false);
  assert.ok(!csv.includes("AQNbY"));
  assert.ok(!csv.includes("p@ss"));
});

test("csvPathParts：根目录、多级目录、空路径与大写扩展名", () => {
  assert.deepEqual(csvPathParts("表格测试.md", "表格"), { dir: "", base: "表格测试" });
  assert.deepEqual(csvPathParts("导出测试目录/月度报表.MD", "表格"), { dir: "导出测试目录", base: "月度报表" });
  assert.deepEqual(csvPathParts("a\\b\\c.md", "table"), { dir: "a/b", base: "c" });
  assert.deepEqual(csvPathParts("", "表格"), { dir: "", base: "表格" });
  assert.deepEqual(csvPathParts("/.md", "table"), { dir: "", base: "table" });
});
