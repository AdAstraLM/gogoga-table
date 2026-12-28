import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CLICK_EDIT_SKIP_SELECTOR,
  handleInternalLinkAuxClick,
  handleInternalLinkClick,
  internalLinkHref,
  type LinkLikeElement,
  shouldSkipClickEdit,
} from "../../src/editor/internal-link";
import { openLinkIfNonEmpty } from "../../src/obsidian/open-link";

function makeLink(opts: { datasetHref?: string; attrHref?: string | null; inCell?: boolean }): LinkLikeElement {
  const link: LinkLikeElement = {
    dataset: opts.datasetHref !== undefined ? { href: opts.datasetHref } : {},
    getAttribute(name: string) {
      if (name === "href") return opts.attrHref ?? null;
      return null;
    },
    closest(selector: string) {
      if (selector === "a.internal-link") return link;
      if (selector === ".ggt-cell") return opts.inCell ? {} : null;
      if (selector === CLICK_EDIT_SKIP_SELECTOR) return link;
      return null;
    },
  };
  return link;
}

function makeChildOfLink(link: LinkLikeElement, inCell: boolean) {
  return {
    closest(selector: string) {
      if (selector === "a.internal-link") return link;
      if (selector === ".ggt-cell") return inCell ? {} : null;
      if (selector === CLICK_EDIT_SKIP_SELECTOR) return link;
      return null;
    },
  };
}

function makeEvent(target: unknown, button = 0) {
  let prevented = 0;
  let stopped = 0;
  return {
    target,
    button,
    preventDefault() {
      prevented += 1;
    },
    stopPropagation() {
      stopped += 1;
    },
    get prevented() {
      return prevented;
    },
    get stopped() {
      return stopped;
    },
  };
}

test("internalLinkHref：无属性/空串/空白返回空串，非空值去空白且保留页内锚点", () => {
  assert.equal(internalLinkHref(null), "");
  assert.equal(internalLinkHref(undefined), "");
  assert.equal(internalLinkHref(makeLink({})), "");
  assert.equal(internalLinkHref(makeLink({ attrHref: "" })), "");
  assert.equal(internalLinkHref(makeLink({ attrHref: "   \t\n" })), "");
  assert.equal(internalLinkHref(makeLink({ datasetHref: "" })), "");
  assert.equal(internalLinkHref(makeLink({ datasetHref: "   " })), "");
  assert.equal(internalLinkHref(makeLink({ datasetHref: "  ", attrHref: "TargetNote" })), "");

  assert.equal(internalLinkHref(makeLink({ attrHref: "NoteA" })), "NoteA");
  assert.equal(internalLinkHref(makeLink({ datasetHref: "  NoteB  " })), "NoteB");
  assert.equal(internalLinkHref(makeLink({ datasetHref: "#heading" })), "#heading");
  assert.equal(internalLinkHref(makeLink({ attrHref: " #^blockid " })), "#^blockid");
  assert.equal(internalLinkHref(makeLink({ datasetHref: "Note#Section" })), "Note#Section");
});

test("表格格子 click：无 href / 空 href / 空白 href / 空 data-href（含子元素）全部放行，正常与锚点链接照常拦截", () => {
  const emptyCases = [
    makeLink({ inCell: true }),
    makeLink({ attrHref: "", inCell: true }),
    makeLink({ attrHref: "   \t", inCell: true }),
    makeLink({ datasetHref: "", attrHref: "Ignored", inCell: true }),
    makeLink({ datasetHref: "   ", inCell: true }),
  ];

  for (const link of emptyCases) {
    for (const target of [link, makeChildOfLink(link, true)]) {
      const ev = makeEvent(target);
      const calls: string[] = [];
      const res = handleInternalLinkClick(ev, (href) => calls.push(href), { requireCell: true });
      assert.equal(res, "passthrough");
      assert.equal(ev.prevented, 0);
      assert.equal(ev.stopped, 0);
      assert.deepEqual(calls, []);
    }
  }

  // 不在 .ggt-cell 内：返回 none
  const outside = makeLink({ attrHref: "Target", inCell: false });
  const evOutside = makeEvent(outside);
  const callsOutside: string[] = [];
  assert.equal(handleInternalLinkClick(evOutside, (href) => callsOutside.push(href), { requireCell: true }), "none");
  assert.equal(evOutside.prevented, 0);
  assert.equal(evOutside.stopped, 0);
  assert.deepEqual(callsOutside, []);

  // 正常链接、#heading、#^blockid：拦截并调用 openLink
  for (const href of ["TargetNote", "#heading", "#^blockid", "  Note#Sec  "]) {
    const link = makeLink({ datasetHref: href, inCell: true });
    const ev = makeEvent(makeChildOfLink(link, true));
    const calls: string[] = [];
    const res = handleInternalLinkClick(ev, (h) => calls.push(h), { requireCell: true });
    assert.equal(res, "handled");
    assert.equal(ev.prevented, 1);
    assert.equal(ev.stopped, 1);
    assert.deepEqual(calls, [href.trim()]);
  }
});

test("表格与卡片 auxclick：空链接放行，仅 button===1 的非空链接调用 openLink", () => {
  const emptyCases = [
    makeLink({ inCell: true }),
    makeLink({ attrHref: "", inCell: false }),
    makeLink({ attrHref: "  ", inCell: false }),
    makeLink({ datasetHref: " ", inCell: true }),
  ];

  for (const link of emptyCases) {
    const ev = makeEvent(makeChildOfLink(link, true), 1);
    const calls: string[] = [];
    const res = handleInternalLinkAuxClick(ev, (h) => calls.push(h));
    assert.equal(res, "passthrough");
    assert.equal(ev.prevented, 0);
    assert.equal(ev.stopped, 0);
    assert.deepEqual(calls, []);
  }

  // 非中键忽略
  const evRight = makeEvent(makeLink({ datasetHref: "NoteA" }), 2);
  const callsRight: string[] = [];
  assert.equal(handleInternalLinkAuxClick(evRight, (h) => callsRight.push(h)), "none");
  assert.equal(evRight.prevented, 0);
  assert.deepEqual(callsRight, []);

  // 中键正常链接与页内锚点
  for (const href of ["NoteA", "#heading", "#^blockid"]) {
    const ev = makeEvent(makeLink({ attrHref: href }), 1);
    const calls: string[] = [];
    const res = handleInternalLinkAuxClick(ev, (h) => calls.push(h));
    assert.equal(res, "handled");
    assert.equal(ev.prevented, 1);
    assert.equal(ev.stopped, 0);
    assert.deepEqual(calls, [href]);
  }
});

test("卡片视图 click（无 requireCell）：无 href 返回 passthrough（不等于 none），不误落入灯箱", () => {
  const emptyCardLink = makeLink({ inCell: false });
  const evEmpty = makeEvent(makeChildOfLink(emptyCardLink, false));
  const callsEmpty: string[] = [];
  const resEmpty = handleInternalLinkClick(evEmpty, (h) => callsEmpty.push(h));
  assert.equal(resEmpty, "passthrough");
  assert.notEqual(resEmpty, "none");
  assert.equal(evEmpty.prevented, 0);
  assert.equal(evEmpty.stopped, 0);
  assert.deepEqual(callsEmpty, []);

  const normalCardLink = makeLink({ datasetHref: "CardTarget", inCell: false });
  const evNormal = makeEvent(normalCardLink);
  const callsNormal: string[] = [];
  const resNormal = handleInternalLinkClick(evNormal, (h) => callsNormal.push(h));
  assert.equal(resNormal, "handled");
  assert.equal(evNormal.prevented, 1);
  assert.equal(evNormal.stopped, 1);
  assert.deepEqual(callsNormal, ["CardTarget"]);

  // 没有 openLink 回调时也放行，不 preventDefault / stopPropagation
  const evNoHost = makeEvent(normalCardLink);
  assert.equal(handleInternalLinkClick(evNoHost, undefined), "passthrough");
  assert.equal(evNoHost.prevented, 0);
  assert.equal(evNoHost.stopped, 0);

  // 普通文本元素返回 none（允许卡片灯箱/其他监听继续处理）
  const plain = { closest: () => null };
  const evPlain = makeEvent(plain);
  assert.equal(handleInternalLinkClick(evPlain, (h) => callsNormal.push(h)), "none");
});

test("shouldSkipClickEdit：无 href / 空 href / 正常链接及子元素跳过 clickEdit，普通文本不跳过", () => {
  const noHref = makeLink({ inCell: true });
  const emptyHref = makeLink({ attrHref: "", inCell: true });
  const normal = makeLink({ datasetHref: "NoteA", inCell: true });
  assert.equal(shouldSkipClickEdit(noHref), true);
  assert.equal(shouldSkipClickEdit(makeChildOfLink(noHref, true)), true);
  assert.equal(shouldSkipClickEdit(emptyHref), true);
  assert.equal(shouldSkipClickEdit(normal), true);
  assert.equal(shouldSkipClickEdit({ closest: () => null }), false);
  assert.equal(shouldSkipClickEdit(null), false);
});

test("openLinkIfNonEmpty：空串/空白不调用 openLinkText、sourcePath、isModEvent，非空值透传", () => {
  for (const blank of ["", "   ", "\t\n"]) {
    let called = 0;
    const ok = openLinkIfNonEmpty(
      blank,
      { mod: true },
      () => {
        called += 1;
      },
      () => {
        called += 1;
        return "src.md";
      },
      () => {
        called += 1;
        return true;
      },
    );
    assert.equal(ok, false);
    assert.equal(called, 0);
  }

  for (const raw of ["NoteA", "  #heading  ", "#^blockid"]) {
    const seen: unknown[] = [];
    const ok = openLinkIfNonEmpty(
      raw,
      { mod: "tab" },
      (linktext, sourcePath, newLeaf) => {
        seen.push([linktext, sourcePath, newLeaf]);
      },
      () => "current.md",
      (ev) => ev.mod,
    );
    assert.equal(ok, true);
    assert.deepEqual(seen, [[raw.trim(), "current.md", "tab"]]);
  }
});

test("源码接线：editor.ts 四处链接拦截与 host.ts openLink 均已走统一封装", () => {
  const editorSrc = readFileSync("src/editor/editor.ts", "utf8");
  const hostSrc = readFileSync("src/obsidian/host.ts", "utf8");

  assert.equal(editorSrc.includes("handleInternalLinkClick(ev, this.host.openLink ? (h, e) => this.host.openLink?.(h, e) : undefined) !== \"none\""), true);
  assert.equal(editorSrc.includes("handleInternalLinkClick(ev, this.host.openLink ? (h, e) => this.host.openLink?.(h, e) : undefined, { requireCell: true })"), true);
  assert.equal((editorSrc.match(/handleInternalLinkAuxClick\(ev, this\.host\.openLink \? \(h, e\) => this\.host\.openLink\?\.\(h, e\) : undefined\)/g) ?? []).length, 2);
  assert.equal(editorSrc.includes("shouldSkipClickEdit(target)"), true);
  assert.equal(editorSrc.includes("this.host.openLink(href(link)"), false);
  assert.equal(editorSrc.includes("this.host.openLink(link.dataset.href"), false);
  assert.equal(hostSrc.includes("openLinkIfNonEmpty("), true);
});
