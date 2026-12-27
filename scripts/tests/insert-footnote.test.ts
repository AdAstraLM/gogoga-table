import assert from "node:assert/strict";
import test from "node:test";
import { type InsertFootnoteCommand, patchCommandCallbacks } from "../../src/obsidian/insert-footnote-patch";

type MockEditor = { id: string };
type MockCtx = { id: string };

const EDITOR: MockEditor = { id: "ed" };
const CTX: MockCtx = { id: "ctx" };

test("只有 editorCallback（旧版 Obsidian）：表格内拦截、表格外放行、handle 失败回退、cleanup 完整还原", () => {
  const calls: string[] = [];
  let can = true;
  let ok = true;
  let seenThis: unknown;

  const origEditor = function (this: unknown, ed: MockEditor, ctx: MockCtx) {
    seenThis = this;
    calls.push(`origEditor:${ed.id}:${ctx.id}`);
    return "orig-result";
  };
  const cmd: InsertFootnoteCommand<MockEditor, MockCtx> = { editorCallback: origEditor };
  const cleanup = patchCommandCallbacks(cmd, {
    canHandle: () => can,
    handle: (ed, ctx) => {
      calls.push(`handle:${ed.id}:${ctx.id}`);
      return ok;
    },
    resolveContext: () => ({ editor: EDITOR, ctx: CTX }),
  });

  // 表格内成功拦截
  assert.equal(cmd.editorCallback!(EDITOR, CTX), undefined);
  assert.deepEqual(calls, ["handle:ed:ctx"]);

  // 表格外放行，保留 this 和返回值
  calls.length = 0;
  can = false;
  assert.equal(cmd.editorCallback!(EDITOR, CTX), "orig-result");
  assert.equal(seenThis, cmd);
  assert.deepEqual(calls, ["origEditor:ed:ctx"]);

  // 表格内但 handle 返回 false：回退原回调
  calls.length = 0;
  can = true;
  ok = false;
  assert.equal(cmd.editorCallback!(EDITOR, CTX), "orig-result");
  assert.deepEqual(calls, ["handle:ed:ctx", "origEditor:ed:ctx"]);

  // cleanup 还原原属性且不新增多余属性
  cleanup();
  assert.equal(cmd.editorCallback, origEditor);
  assert.equal("editorCheckCallback" in cmd, false);
  assert.equal("checkCallback" in cmd, false);
});

test("editorCheckCallback + checkCallback（Obsidian 1.16+）：checking、拦截、放行、无上下文与 cleanup", () => {
  const calls: string[] = [];
  let can = true;
  let ok = true;
  let resolved: { editor: MockEditor; ctx: MockCtx } | null = { editor: EDITOR, ctx: CTX };

  const origEditorCheck = function (this: unknown, checking: boolean, ed: MockEditor, ctx: MockCtx): boolean | void {
    assert.equal(this, cmd);
    calls.push(`origEditorCheck:${checking}:${ed.id}:${ctx.id}`);
    return checking ? true : false;
  };
  // 模拟 Obsidian 1.16 addPluginCommand 合成的 checkCallback（无上下文时运行时返回 null）
  const origCheck = function (this: unknown, checking: boolean): boolean | void {
    assert.equal(this, cmd);
    calls.push(`origCheck:${checking}`);
    return resolved ? cmd.editorCheckCallback!(checking, resolved.editor, resolved.ctx) : (null as unknown as boolean);
  };
  const cmd: InsertFootnoteCommand<MockEditor, MockCtx> = {
    editorCheckCallback: origEditorCheck,
    checkCallback: origCheck,
  };
  const cleanup = patchCommandCallbacks(cmd, {
    canHandle: (ed, ctx) => {
      calls.push(`canHandle:${ed.id}:${ctx.id}`);
      return can;
    },
    handle: (ed, ctx) => {
      calls.push(`handle:${ed.id}:${ctx.id}`);
      return ok;
    },
    resolveContext: () => resolved,
  });

  // checkCallback(true) 表格内：返回 true，不触发 handle 或原回调
  assert.equal(cmd.checkCallback!(true), true);
  assert.deepEqual(calls, ["canHandle:ed:ctx"]);

  // checkCallback(false) 表格内：执行一次 handle，返回 true，不触发原回调
  calls.length = 0;
  assert.equal(cmd.checkCallback!(false), true);
  assert.deepEqual(calls, ["canHandle:ed:ctx", "handle:ed:ctx"]);

  // checkCallback(true / false) 表格外：各只调用原链一次，保留返回值
  calls.length = 0;
  can = false;
  assert.equal(cmd.checkCallback!(true), true);
  assert.deepEqual(calls, ["canHandle:ed:ctx", "origCheck:true", "origEditorCheck:true:ed:ctx"]);

  calls.length = 0;
  assert.equal(cmd.checkCallback!(false), false);
  assert.deepEqual(calls, ["canHandle:ed:ctx", "origCheck:false", "origEditorCheck:false:ed:ctx"]);

  // 直接调用 editorCheckCallback：表格内 vs 表格外
  calls.length = 0;
  can = true;
  assert.equal(cmd.editorCheckCallback!(true, EDITOR, CTX), true);
  assert.deepEqual(calls, ["canHandle:ed:ctx"]);

  calls.length = 0;
  assert.equal(cmd.editorCheckCallback!(false, EDITOR, CTX), true);
  assert.deepEqual(calls, ["canHandle:ed:ctx", "handle:ed:ctx"]);

  calls.length = 0;
  can = false;
  assert.equal(cmd.editorCheckCallback!(true, EDITOR, CTX), true);
  assert.equal(cmd.editorCheckCallback!(false, EDITOR, CTX), false);
  assert.deepEqual(calls, [
    "canHandle:ed:ctx",
    "origEditorCheck:true:ed:ctx",
    "canHandle:ed:ctx",
    "origEditorCheck:false:ed:ctx",
  ]);

  // resolveContext() 为 null 且原 checkCallback 返回 null（如预览模式或焦点在标题）
  calls.length = 0;
  can = true;
  resolved = null;
  assert.equal(cmd.checkCallback!(false), null);
  assert.deepEqual(calls, ["origCheck:false"]);

  // resolveContext() 为 null 但非标准 origCheck 仍转调 editorCheckCallback：内层包装仍能拦截一次
  const customOrigCheck = (checking: boolean) => {
    calls.push(`customOrigCheck:${checking}`);
    return cmd2.editorCheckCallback!(checking, EDITOR, CTX);
  };
  const cmd2: InsertFootnoteCommand<MockEditor, MockCtx> = {
    editorCheckCallback: origEditorCheck,
    checkCallback: customOrigCheck,
  };
  const cleanup2 = patchCommandCallbacks(cmd2, {
    canHandle: () => true,
    handle: (ed, ctx) => {
      calls.push(`handle2:${ed.id}:${ctx.id}`);
      return true;
    },
    resolveContext: () => null,
  });
  calls.length = 0;
  assert.equal(cmd2.checkCallback!(false), true);
  assert.deepEqual(calls, ["customOrigCheck:false", "handle2:ed:ctx"]);
  cleanup2();
  assert.equal(cmd2.checkCallback, customOrigCheck);
  assert.equal(cmd2.editorCheckCallback, origEditorCheck);

  // cleanup 还原两个属性；如果期间被他人再次替换，不覆盖对方的包装
  const thirdParty = () => false;
  cmd.checkCallback = thirdParty;
  cleanup();
  assert.equal(cmd.editorCheckCallback, origEditorCheck);
  assert.equal(cmd.checkCallback, thirdParty);

  // 正常 cleanup 同时还原两个属性
  const cmd3: InsertFootnoteCommand<MockEditor, MockCtx> = {
    editorCheckCallback: origEditorCheck,
    checkCallback: origCheck,
  };
  const cleanup3 = patchCommandCallbacks(cmd3, {
    canHandle: () => true,
    handle: () => ok,
    resolveContext: () => ({ editor: EDITOR, ctx: CTX }),
  });
  ok = true;
  cleanup3();
  assert.equal(cmd3.editorCheckCallback, origEditorCheck);
  assert.equal(cmd3.checkCallback, origCheck);
  assert.equal("editorCallback" in cmd3, false);
});

test("只有 checkCallback：checking 返回 true、执行时拦截、表格外放行、cleanup 还原", () => {
  const calls: string[] = [];
  let can = true;
  const origCheck = (checking: boolean): boolean | void => {
    calls.push(`origCheck:${checking}`);
    return checking ? false : undefined;
  };
  const cmd: InsertFootnoteCommand<MockEditor, MockCtx> = { checkCallback: origCheck };
  const cleanup = patchCommandCallbacks(cmd, {
    canHandle: () => can,
    handle: () => {
      calls.push("handle");
      return true;
    },
    resolveContext: () => ({ editor: EDITOR, ctx: CTX }),
  });

  assert.equal(cmd.checkCallback!(true), true);
  assert.deepEqual(calls, []);

  assert.equal(cmd.checkCallback!(false), true);
  assert.deepEqual(calls, ["handle"]);

  calls.length = 0;
  can = false;
  assert.equal(cmd.checkCallback!(true), false);
  assert.equal(cmd.checkCallback!(false), undefined);
  assert.deepEqual(calls, ["origCheck:true", "origCheck:false"]);

  cleanup();
  assert.equal(cmd.checkCallback, origCheck);
  assert.equal("editorCheckCallback" in cmd, false);
  assert.equal("editorCallback" in cmd, false);
});

test("三者并存：checkCallback -> editorCheckCallback -> editorCallback 不会重复触发", () => {
  const calls: string[] = [];
  let can = true;
  let ok = true;

  const origEditor = (ed: MockEditor, ctx: MockCtx) => {
    calls.push(`origEditor:${ed.id}:${ctx.id}`);
    return false;
  };
  const origEditorCheck = (checking: boolean, ed: MockEditor, ctx: MockCtx): boolean | void => {
    calls.push(`origEditorCheck:${checking}:${ed.id}:${ctx.id}`);
    if (checking) return true;
    return cmd.editorCallback!(ed, ctx) as boolean | void;
  };
  const origCheck = (checking: boolean): boolean | void => {
    calls.push(`origCheck:${checking}`);
    return cmd.editorCheckCallback!(checking, EDITOR, CTX);
  };
  const cmd: InsertFootnoteCommand<MockEditor, MockCtx> = {
    checkCallback: origCheck,
    editorCheckCallback: origEditorCheck,
    editorCallback: origEditor,
  };
  const cleanup = patchCommandCallbacks(cmd, {
    canHandle: () => can,
    handle: () => {
      calls.push("handle");
      return ok;
    },
    resolveContext: () => ({ editor: EDITOR, ctx: CTX }),
  });

  // 表格内经由 checkCallback(false)：只执行一次 handle，不碰任何原回调
  assert.equal(cmd.checkCallback!(false), true);
  assert.deepEqual(calls, ["handle"]);

  // 表格内 handle 返回 false：只试一次 handle，原链逐层各跑一次
  calls.length = 0;
  ok = false;
  assert.equal(cmd.checkCallback!(false), false);
  assert.deepEqual(calls, ["handle", "origCheck:false", "origEditorCheck:false:ed:ctx", "origEditor:ed:ctx"]);

  // 表格外经由 checkCallback(false)：不触发 handle，原链各跑一次
  calls.length = 0;
  can = false;
  ok = true;
  assert.equal(cmd.checkCallback!(false), false);
  assert.deepEqual(calls, ["origCheck:false", "origEditorCheck:false:ed:ctx", "origEditor:ed:ctx"]);

  // 直接调用 editorCheckCallback(false)：handle=true 仅一次；handle=false 也仅一次
  calls.length = 0;
  can = true;
  ok = true;
  assert.equal(cmd.editorCheckCallback!(false, EDITOR, CTX), true);
  assert.deepEqual(calls, ["handle"]);

  calls.length = 0;
  ok = false;
  assert.equal(cmd.editorCheckCallback!(false, EDITOR, CTX), false);
  assert.deepEqual(calls, ["handle", "origEditorCheck:false:ed:ctx", "origEditor:ed:ctx"]);

  // cleanup 还原全部三个属性
  cleanup();
  assert.equal(cmd.checkCallback, origCheck);
  assert.equal(cmd.editorCheckCallback, origEditorCheck);
  assert.equal(cmd.editorCallback, origEditor);
});

test("命令为空或没有任何函数回调：返回空 cleanup 且不修改对象", () => {
  const noop1 = patchCommandCallbacks(undefined, {
    canHandle: () => true,
    handle: () => true,
    resolveContext: () => ({ editor: EDITOR, ctx: CTX }),
  });
  noop1();

  const empty: InsertFootnoteCommand<MockEditor, MockCtx> = {};
  const noop2 = patchCommandCallbacks(empty, {
    canHandle: () => true,
    handle: () => true,
    resolveContext: () => ({ editor: EDITOR, ctx: CTX }),
  });
  noop2();
  assert.deepEqual(Object.keys(empty), []);
});
