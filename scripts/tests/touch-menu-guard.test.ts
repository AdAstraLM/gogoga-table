import assert from "node:assert/strict";
import test from "node:test";
import { createTouchMenuGuard, handleAvoidBox, TOUCH_MENU_GUARD_MS } from "../../src/editor/touch-menu-guard";

test("touch menu guard blocks trailing clicks within the window until armed", () => {
  const guard = createTouchMenuGuard(1000);
  assert.equal(guard.shouldBlock(1000), true);
  assert.equal(guard.shouldBlock(1050), true);
  assert.equal(guard.shouldBlock(1000 + TOUCH_MENU_GUARD_MS - 1), true);
  assert.equal(guard.shouldBlock(1000 + TOUCH_MENU_GUARD_MS), false);
  assert.equal(guard.shouldBlock(1000 + TOUCH_MENU_GUARD_MS + 100), false);
});

test("touch menu guard allows fast second tap immediately after arm()", () => {
  const guard = createTouchMenuGuard(1000);
  assert.equal(guard.shouldBlock(1010), true);
  guard.arm();
  assert.equal(guard.shouldBlock(1010), false);
  assert.equal(guard.shouldBlock(1100), false);
});

test("touch menu guard respects custom windowMs", () => {
  const guard = createTouchMenuGuard(500, 120);
  assert.equal(guard.shouldBlock(619), true);
  assert.equal(guard.shouldBlock(620), false);
});

test("handleAvoidBox returns rect only when visible and sized", () => {
  assert.deepEqual(handleAvoidBox({ top: 100, bottom: 124, width: 36, height: 24 }, 0, 700), { top: 100, bottom: 124 });
  assert.equal(handleAvoidBox({ top: 100, bottom: 124, width: 0, height: 24 }, 0, 700), undefined);
  assert.equal(handleAvoidBox({ top: 100, bottom: 100, width: 36, height: 0 }, 0, 700), undefined);
  assert.equal(handleAvoidBox({ top: -30, bottom: 0, width: 36, height: 30 }, 0, 700), undefined);
  assert.equal(handleAvoidBox({ top: 700, bottom: 724, width: 36, height: 24 }, 0, 700), undefined);
  assert.deepEqual(handleAvoidBox({ top: -10, bottom: 14, width: 36, height: 24 }, 0, 700), { top: -10, bottom: 14 });
  assert.deepEqual(handleAvoidBox({ top: 690, bottom: 714, width: 36, height: 24 }, 0, 700), { top: 690, bottom: 714 });
});
