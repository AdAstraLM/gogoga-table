/**
 * 设置「表格居中」时，表标题、表注跟着表格的左右边框走（B 站 ZhangLe 2026-12-07：字从表格左边框开始，长的在右边框处换行）。
 * 标题、表注是笔记里的普通字（实时预览的 .cm-line、阅读视图的一段），和表格不在一个元素里，只能量出表格的位置、
 * 给那几行加左右内边距（--ggt-cap-l / --ggt-cap-r，styles.css；实时预览里 Obsidian 把每行的外边距钉死成 0）。不居中、撑满页面宽度、表格比正文宽（退回靠左）时边距是 0。
 * 什么时候量：表格挂上或改设置时（host.ts 的 style）、表格大小变了（拖列宽、窗口变宽窄）、实时预览里改了字（标题、表注的行会换）、
 * 阅读视图里标题、表注那一段画出来时。
 *
 * 表注字号跟随对应表格（B 站 ZhangLe 2026-12-28）：表注字号按对应表格的基础字号（--ggt-tsize × --ggt-fs）乘以 CAP_NOTE_SCALE，
 * 写进 --ggt-cap-size（px），不跟单个格子的 --ggt-fz 走，确保表注始终严格小于表格基础字号。
 * 表注悬挂缩进（B 站 ZhangLe 2026-12-17）：表注写了好几行、第一行以「注:」「注：」（或 Note: / Notes:，大小写不论）开头时，
 * 第二行起（连同第一行折下来的部分）从「注:」后面开始，和冒号后面的字对齐。宽度按「注:」连同后面的空格实际画出来的宽度量
 * （--ggt-cap-hang），不写死字数；只有一行、不以「注」开头的照旧。笔记里的字不动
 */

import { RangeSetBuilder, StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView } from "@codemirror/view";
import { hangPrefixLength } from "../core/caption";

const CAP = ".ggt-cap-title, .ggt-cap-note";
const HOLDER = ".ggt-lp, .ggt-reading";

/** 表注字号相对表格基础字号（--ggt-tsize × --ggt-fs）的比例，与 Obsidian --font-smaller（0.875em）一致 */
export const CAP_NOTE_SCALE = 0.875;

/** 解析 CSS px 长度为正有限数值；非 px 或无效值返回 0 */
export function parsePx(raw: string | null | undefined): number {
  const s = (raw ?? "").trim();
  if (!s.endsWith("px")) return 0;
  const v = parseFloat(s);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

/** 按表格基础字号（--ggt-tsize、--ggt-fs，必要时回退到 .ggt-table 计算字号）算出表注字号（px），保证严格小于基础字号 */
export function capNoteFontSize(rawTsize: string, rawFs: string, fallbackTableFontSize = ""): number {
  const tsize = parsePx(rawTsize) || parsePx(fallbackTableFontSize);
  if (!tsize) return 0;
  const parsedFs = parseFloat((rawFs ?? "").trim());
  const fs = Number.isFinite(parsedFs) && parsedFs > 0 ? parsedFs : 1;
  const base = tsize * fs;
  const note = Math.round(base * CAP_NOTE_SCALE * 100) / 100;
  return note < base ? note : Math.max(0.01, Math.floor(base * 100 - 1) / 100);
}

/** 标题、表注所在的那一块（实时预览是 .cm-content 的一行，阅读视图是 .markdown-preview-section / .markdown-rendered / scope 下面的一段） */
function blockOf(e: HTMLElement, scope?: HTMLElement | null): HTMLElement | null {
  if (e.matches(".cm-line")) return e;
  let b: HTMLElement | null = e;
  while (b && b.parentElement !== scope && !b.parentElement?.matches(".markdown-preview-section, .markdown-rendered")) b = b.parentElement;
  return b;
}

/** 这块里（或它本身）的表格外层 */
function holderIn(b: Element): HTMLElement | null {
  return b.matches(HOLDER) ? (b as HTMLElement) : b.querySelector<HTMLElement>(HOLDER);
}

/** 标题往下找、表注往上找这张表：中间只隔空行、被藏起来的注释行和别的表注行 */
function tableFor(e: HTMLElement, scope?: HTMLElement | null): HTMLElement | null {
  const b = blockOf(e, scope);
  if (!b) return null;
  const down = e.matches(".ggt-cap-title");
  let n = down ? b.nextElementSibling : b.previousElementSibling;
  for (let i = 0; n && i < 60; i++) {
    const h = holderIn(n);
    if (h) return h;
    const skip = !n.textContent?.trim() || (!down && n.matches(CAP)) || (!down && n.querySelector(CAP));
    if (!skip) return null;
    n = down ? n.nextElementSibling : n.previousElementSibling;
  }
  return null;
}

/** 表注字号（px）：按对应表格的基础字号（--ggt-tsize × --ggt-fs）算，不耦合单个格子的 --ggt-fz */
function noteSizeOf(holder: HTMLElement): number {
  const root = holder.querySelector<HTMLElement>(".ggt");
  if (!root || !root.isConnected) return 0;
  const win = root.win;
  const cs = win.getComputedStyle(root);
  const rawTsize = cs.getPropertyValue("--ggt-tsize");
  const rawFs = cs.getPropertyValue("--ggt-fs");
  let fallback = "";
  if (!parsePx(rawTsize)) {
    const tableEl = root.querySelector<HTMLElement>(".ggt-table");
    if (tableEl) fallback = win.getComputedStyle(tableEl).fontSize;
  }
  return capNoteFontSize(rawTsize, rawFs, fallback);
}

/** 这一块字里前 n 个字（不算开头的空白文字节点）画出来有多宽：第 n 个字的左边减第一个字的左边，同一排上量 */
function prefixWidth(e: HTMLElement, n: number): number {
  const w = e.doc.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  const r = e.doc.createRange();
  let first: DOMRect | null = null;
  let seen = 0;
  for (let t = w.nextNode() as Text | null; t; t = w.nextNode() as Text | null) {
    for (let i = 0; i < t.data.length; i++, seen++) {
      if (seen !== 0 && seen !== n) continue;
      r.setStart(t, i);
      r.setEnd(t, i + 1);
      const b = r.getClientRects()[0];
      if (!b) return 0;
      if (seen === 0) first = b;
      else return first && Math.abs(b.top - first.top) < b.height / 2 ? Math.max(0, Math.round((b.left - first.left) * 100) / 100) : 0;
    }
  }
  return 0;
}

/** 阅读视图里表注那一段的 <p>（标记可能加在外面那层上，也可能加在 <p> 本身上） */
const paraOf = (e: HTMLElement): HTMLElement | null => (e.matches("p") ? e : e.querySelector<HTMLElement>(":scope > p"));

/**
 * 实时预览：表注第一行要缩进多少（0 是不缩进）。表注每行一个 .cm-line，前后挨着的都是表注行；
 * 第一行是前面不挨着表注行的那一行，后面还挨着表注行才算多行
 */
function lpHang(first: HTMLElement): number {
  if (!first.nextElementSibling?.matches(".ggt-cap-note")) return 0;
  const n = hangPrefixLength(first.textContent ?? "");
  return n ? prefixWidth(first, n) : 0;
}

/** 阅读视图：多行（中间有换行）的表注，第一行以「注:」开头时要缩进多少 */
function readingHang(e: HTMLElement): number {
  const p = paraOf(e);
  if (!p || !p.querySelector("br")) return 0;
  const n = hangPrefixLength(p.textContent ?? "");
  return n ? prefixWidth(p, n) : 0;
}

/** 这一行要加的左右边距：表格边框和这一行字的左右边的差 */
function insets(e: HTMLElement, holder: HTMLElement): [number, number] {
  const root = holder.querySelector<HTMLElement>(".ggt");
  const t = root?.querySelector("table");
  // 表标题居中（设置「表标题对齐」，body 上的 ggt-cap-title-center）：表格靠左时也量，标题在表格宽度里居中
  const capCenter = e.matches(".ggt-cap-title") && e.doc.body.classList.contains("ggt-cap-title-center");
  if ((!holder.classList.contains("ggt-center-host") && !capCenter) || !root || !t || root.classList.contains("is-full")) return [0, 0];
  // 边距是内边距、整个换掉这一行原来的左右内边距（styles.css），所以直接拿这一行的外框和表格比
  const er = e.getBoundingClientRect(), tr = t.getBoundingClientRect();
  if (!er.width || !tr.width) return [0, 0];
  const left = er.left, right = er.right;
  return [Math.max(0, Math.round(tr.left - left)), Math.max(0, Math.round(right - tr.right))];
}

/**
 * 实时预览：.cm-line 的属性归 CodeMirror 管（直接改 style 会在下次重画时被清掉），边距要走行装饰的 attributes。
 * 这里单独一个字段，只放「第几行加多少边距」，量好了发一个 effect 换掉；改字时跟着改动挪位置，接着再量一遍
 */
/** h：表注悬挂缩进的宽度（这段表注每一行都有）；sz：表注字号（px）；first：表注第一行（第一行用负的首行缩进把「注:」拉回来）；base：这一行原来的左内边距 */
type Inset = { pos: number; l: number; r: number; h: number; sz: number; first: boolean; base: number };
const setInsets = StateEffect.define<Inset[]>();
function insetDeco(it: Inset): Decoration {
  const style: string[] = [];
  if (it.l || it.r) style.push(`--ggt-cap-l: ${it.l}px; --ggt-cap-r: ${it.r}px`);
  if (it.sz) style.push(`--ggt-cap-size: ${it.sz}px`);
  if (it.h) style.push(`--ggt-cap-base: ${it.base}px; --ggt-cap-hang: ${it.h}px`);
  return Decoration.line({ attributes: { style: style.join("; "), ...(it.h && it.first ? { class: "ggt-cap-hang-first" } : {}) } });
}
const insetField = StateField.define<{ list: Inset[]; deco: DecorationSet }>({
  create: () => ({ list: [], deco: Decoration.none }),
  update(v, tr) {
    for (const e of tr.effects) {
      if (!e.is(setInsets)) continue;
      const list = [...e.value].sort((a, b) => a.pos - b.pos);
      const b = new RangeSetBuilder<Decoration>();
      for (const it of list) b.add(it.pos, it.pos, insetDeco(it));
      return { list, deco: b.finish() };
    }
    if (!tr.docChanged || !v.list.length) return v;
    const list = v.list.map((it) => ({ ...it, pos: tr.changes.mapPos(it.pos) }));
    return { list, deco: v.deco.map(tr.changes) };
  },
  provide: (f) => EditorView.decorations.from(f, (v) => v.deco),
});
export const capInsetField = insetField;

/** 量好这一片里所有标题、表注，再一起写（先读后写，不来回触发排版） */
export function alignCaptionsIn(scope: HTMLElement | null, pass = 0): void {
  if (!scope) return;
  const caps = Array.from(scope.querySelectorAll<HTMLElement>(CAP));
  const view = scope.matches(".cm-content") ? EditorView.findFromDOM(scope) : null;
  if (view) {
    if (!view.state.field(insetField, false)) return;
    const list: Inset[] = [];
    // 一行普通字原来的左内边距（悬挂缩进加在它上面；主题可能改过，量一行没加过边距的）
    const plain = scope.querySelector<HTMLElement>(":scope > .cm-line:not(.ggt-cap-note):not(.ggt-cap-title)");
    const base = plain ? parseFloat(plain.win.getComputedStyle(plain).paddingInlineStart) || 0 : 0;
    let hang = 0;
    let sz = 0;
    let remeasureHang = false;
    for (const e of caps) {
      const h = tableFor(e, scope);
      const [l, r] = h ? insets(e, h) : [0, 0];
      const note = e.matches(".ggt-cap-note");
      const first = note && !e.previousElementSibling?.matches(".ggt-cap-note");
      if (!note) {
        hang = 0;
        sz = 0;
      } else if (first) {
        sz = h ? noteSizeOf(h) : 0;
        const hasHang = !!e.nextElementSibling?.matches(".ggt-cap-note") && hangPrefixLength(e.textContent ?? "") > 0;
        hang = hasHang ? lpHang(e) : 0;
        if (hasHang && parsePx(e.style.getPropertyValue("--ggt-cap-size")) !== sz) remeasureHang = true;
      }
      if (!l && !r && !hang && !sz) continue;
      let pos: number;
      try {
        pos = view.state.doc.lineAt(view.posAtDOM(e)).from;
      } catch {
        continue;
      }
      list.push({ pos, l, r, h: note ? hang : 0, sz: note ? sz : 0, first, base });
    }
    list.sort((a, b) => a.pos - b.pos);
    const cur = view.state.field(insetField).list;
    const same =
      cur.length === list.length &&
      cur.every(
        (c, i) =>
          c.pos === list[i].pos &&
          c.l === list[i].l &&
          c.r === list[i].r &&
          c.sz === list[i].sz &&
          (c.h === list[i].h || (c.h > 0 && list[i].h > 0 && Math.abs(c.h - list[i].h) < 0.1)) &&
          c.first === list[i].first &&
          c.base === list[i].base,
      );
    if (!same) {
      view.dispatch({ effects: setInsets.of(list) });
      // 首行 --ggt-cap-size 刚变：CM6 已同步更新 .cm-line 的 style，立即按新字号重测一次悬挂缩进（最多重测一次）
      if (pass === 0 && remeasureHang) alignCaptionsIn(scope, 1);
    }
    return;
  }
  if (!caps.length) return;
  // 先读后写：先同步 --ggt-cap-size / --ggt-cap-l / --ggt-cap-r，再按新字号实测悬挂缩进
  const todo = caps.map((e) => {
    const h = tableFor(e, scope);
    const note = e.matches(".ggt-cap-note");
    return [e, h ? insets(e, h) : ([0, 0] as [number, number]), note && h ? noteSizeOf(h) : 0, note] as const;
  });
  for (const [e, [l, r], sz] of todo) {
    if (sz) {
      const val = `${sz}px`;
      if (e.style.getPropertyValue("--ggt-cap-size") !== val) e.style.setProperty("--ggt-cap-size", val);
    } else if (e.style.getPropertyValue("--ggt-cap-size")) e.style.removeProperty("--ggt-cap-size");
    if (l || r) {
      const lv = `${l}px`, rv = `${r}px`;
      if (e.style.getPropertyValue("--ggt-cap-l") !== lv) e.style.setProperty("--ggt-cap-l", lv);
      if (e.style.getPropertyValue("--ggt-cap-r") !== rv) e.style.setProperty("--ggt-cap-r", rv);
    } else {
      if (e.style.getPropertyValue("--ggt-cap-l")) e.style.removeProperty("--ggt-cap-l");
      if (e.style.getPropertyValue("--ggt-cap-r")) e.style.removeProperty("--ggt-cap-r");
    }
  }
  const hangs = todo.map(([e, , , note]) => [e, note ? readingHang(e) : 0] as const);
  for (const [e, hang] of hangs) {
    if (hang) {
      const cur = parsePx(e.style.getPropertyValue("--ggt-cap-hang"));
      if (!cur || Math.abs(cur - hang) >= 0.1) e.style.setProperty("--ggt-cap-hang", `${hang}px`);
    } else if (e.style.getPropertyValue("--ggt-cap-hang")) e.style.removeProperty("--ggt-cap-hang");
  }
}

/** 表格所在的那一片（整篇的内容区） */
const scopeOf = (el: Element) => el.closest<HTMLElement>(".cm-content, .markdown-preview-sizer, .markdown-rendered");

const pending = new Set<HTMLElement>();
/** 下一帧量这一片（同一帧里多次只量一次） */
export function queueAlign(el: Element | null): void {
  const s = el && scopeOf(el);
  if (!s || pending.has(s)) return;
  pending.add(s);
  window.requestAnimationFrame(() => {
    pending.delete(s);
    alignCaptionsIn(s);
  });
}

/** 刚画出来、还没挂到页面上的（阅读视图的后处理）：等挂上了再量 */
export function queueAlignAttached(el: HTMLElement, tries = 10): void {
  if (el.isConnected) queueAlign(el);
  else if (tries > 0) window.requestAnimationFrame(() => queueAlignAttached(el, tries - 1));
}

let ro: ResizeObserver | null = null;
const watched = new WeakSet<Element>();
const shown = new WeakSet<Element>();
/** 表格大小、所在区域宽窄变了就重新量 */
export function watchTable(holder: HTMLElement): void {
  queueAlign(holder);
  const root = holder.querySelector(".ggt");
  ro ??= new ResizeObserver((entries) => {
    for (const en of entries) {
      // 表格挂上过、又被拿掉了（关笔记、重画）：不再看它。刚开始看时多半还没挂上（实时预览的部件先画好再放进去），那次不算
      if (en.target.isConnected) {
        shown.add(en.target);
        queueAlign(en.target);
      } else if (shown.has(en.target)) ro!.unobserve(en.target);
    }
  });
  for (const el of [holder, root]) {
    if (el && !watched.has(el)) {
      watched.add(el);
      ro.observe(el);
    }
  }
}
