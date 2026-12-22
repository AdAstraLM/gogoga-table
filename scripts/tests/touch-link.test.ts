import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyCellPointerDown,
  shouldShowTouchEditCell,
  shouldSuppressPostLongPress,
  shouldSuppressTouchContextMenu,
  TOUCH_LINK_SELECTOR,
} from "../../src/editor/touch-link";

test("TOUCH_LINK_SELECTOR 仅匹配普通链接，排除标签与脚注链接", () => {
  assert.equal(TOUCH_LINK_SELECTOR, "a:not(.tag):not(.footnote-link)");
});

test("classifyCellPointerDown：交互元素、链接、普通格按设备类型分流", () => {
  // 交互元素（.tag / checkbox / footnote）任何指针类型都忽略
  assert.equal(classifyCellPointerDown({ pointerType: "touch", inLink: false, inInteractive: true }), "ignore");
  assert.equal(classifyCellPointerDown({ pointerType: "touch", inLink: true, inInteractive: true }), "ignore");
  assert.equal(classifyCellPointerDown({ pointerType: "mouse", inLink: false, inInteractive: true }), "ignore");

  // 链接：仅触屏走 touch-link，鼠标和手写笔保持忽略
  assert.equal(classifyCellPointerDown({ pointerType: "touch", inLink: true, inInteractive: false }), "touch-link");
  assert.equal(classifyCellPointerDown({ pointerType: "mouse", inLink: true, inInteractive: false }), "ignore");
  assert.equal(classifyCellPointerDown({ pointerType: "pen", inLink: true, inInteractive: false }), "ignore");

  // 普通格子区域
  assert.equal(classifyCellPointerDown({ pointerType: "touch", inLink: false, inInteractive: false }), "touch-cell");
  assert.equal(classifyCellPointerDown({ pointerType: "mouse", inLink: false, inInteractive: false }), "pointer-cell");
  assert.equal(classifyCellPointerDown({ pointerType: "pen", inLink: false, inInteractive: false }), "pointer-cell");
});

test("shouldSuppressTouchContextMenu：仅拦截触屏按下期间或长按短窗口内的菜单，不拦鼠标右键", () => {
  assert.equal(shouldSuppressTouchContextMenu(1000, true, -Infinity, "touch"), true);
  assert.equal(shouldSuppressTouchContextMenu(1000, true, -Infinity, ""), true);
  assert.equal(shouldSuppressTouchContextMenu(1000, true, -Infinity, undefined), true);
  assert.equal(shouldSuppressTouchContextMenu(1500, false, 1000, "touch"), true);
  assert.equal(shouldSuppressTouchContextMenu(1999, false, 1000, undefined), true);
  assert.equal(shouldSuppressTouchContextMenu(2000, false, 1000, "touch"), false);
  assert.equal(shouldSuppressTouchContextMenu(1000, false, -Infinity, "touch"), false);
  // 鼠标右键一律不拦
  assert.equal(shouldSuppressTouchContextMenu(1000, true, 1000, "mouse"), false);
  assert.equal(shouldSuppressTouchContextMenu(1100, false, 1000, "mouse"), false);
  // 自定义窗口
  assert.equal(shouldSuppressTouchContextMenu(1250, false, 1000, "touch", 300), true);
  assert.equal(shouldSuppressTouchContextMenu(1300, false, 1000, "touch", 300), false);
});

test("shouldSuppressPostLongPress：长按激活中或松手短窗口内拦截", () => {
  assert.equal(shouldSuppressPostLongPress(500, true, -Infinity), true);
  assert.equal(shouldSuppressPostLongPress(500, false, 580), true);
  assert.equal(shouldSuppressPostLongPress(580, false, 580), false);
  assert.equal(shouldSuppressPostLongPress(500, false, -Infinity), false);
});

test("shouldShowTouchEditCell：仅触屏单格、可编辑、非计算列且落在或包含链接时显示", () => {
  const base = { touched: true, multi: false, readonly: false, fx: false, onLink: true, cellHasLink: false };
  assert.equal(shouldShowTouchEditCell(base), true);
  assert.equal(shouldShowTouchEditCell({ ...base, onLink: false, cellHasLink: true }), true);
  assert.equal(shouldShowTouchEditCell({ ...base, onLink: false, cellHasLink: false }), false);
  assert.equal(shouldShowTouchEditCell({ ...base, touched: false }), false);
  assert.equal(shouldShowTouchEditCell({ ...base, multi: true }), false);
  assert.equal(shouldShowTouchEditCell({ ...base, readonly: true }), false);
  assert.equal(shouldShowTouchEditCell({ ...base, fx: true }), false);
});
