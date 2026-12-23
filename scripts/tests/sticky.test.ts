import test from "node:test";
import assert from "node:assert/strict";
import {
  canUseScrollDriven,
  isScrollDrivenBroken,
  pickOuterScroller,
  shouldRebindOuter,
  stickyTopInset,
} from "../../src/editor/sticky";

test("pickOuterScroller: 空列表返回 -1", () => {
  assert.equal(pickOuterScroller([]), -1);
});

test("pickOuterScroller: 跳过仅横向滚动且带轻微纵向溢出的包装层", () => {
  const idx = pickOuterScroller([
    { scrollHeight: 516, clientHeight: 500, scrollWidth: 1200, clientWidth: 360 },
    { scrollHeight: 2400, clientHeight: 700, scrollWidth: 360, clientWidth: 360, primary: true },
  ]);
  assert.equal(idx, 1);
});

test("pickOuterScroller: 脑图节点等真正能上下滚动的内层容器优先保留", () => {
  const idx = pickOuterScroller([
    { scrollHeight: 900, clientHeight: 480, scrollWidth: 900, clientWidth: 640 },
    { scrollHeight: 3000, clientHeight: 800, scrollWidth: 1200, clientWidth: 800 },
  ]);
  assert.equal(idx, 0);
});

test("pickOuterScroller: 都不能明显上下滚动时优先选主容器，否则选保底或首个", () => {
  assert.equal(
    pickOuterScroller([
      { scrollHeight: 400, clientHeight: 400, scrollWidth: 800, clientWidth: 360 },
      { scrollHeight: 600, clientHeight: 600, scrollWidth: 360, clientWidth: 360, primary: true },
    ]),
    1,
  );
  assert.equal(
    pickOuterScroller([
      { scrollHeight: 410, clientHeight: 400, scrollWidth: 800, clientWidth: 360 },
      { scrollHeight: 600, clientHeight: 600, scrollWidth: 360, clientWidth: 360, primary: true },
    ]),
    0,
  );
  assert.equal(
    pickOuterScroller([
      { scrollHeight: 400, clientHeight: 400, scrollWidth: 360, clientWidth: 360 },
      { scrollHeight: 600, clientHeight: 600, scrollWidth: 360, clientWidth: 360 },
    ]),
    0,
  );
});

test("shouldRebindOuter: 空或纵向溢出不超过 24px 时允许重新绑定", () => {
  assert.equal(shouldRebindOuter(null), true);
  assert.equal(shouldRebindOuter({ scrollHeight: 700, clientHeight: 700, scrollWidth: 390, clientWidth: 390 }), true);
  assert.equal(shouldRebindOuter({ scrollHeight: 724, clientHeight: 700, scrollWidth: 390, clientWidth: 390 }), true);
  assert.equal(shouldRebindOuter({ scrollHeight: 725, clientHeight: 700, scrollWidth: 390, clientWidth: 390 }), false);
});

test("canUseScrollDriven: 仅桌面端、非减弱动画且三项特性都支持时启用", () => {
  const ok = {
    mobile: false,
    reducedMotion: false,
    supportsAnimTimeline: true,
    supportsScrollTimeline: true,
    supportsAnimRangePx: true,
  };
  assert.equal(canUseScrollDriven(ok), true);
  assert.equal(canUseScrollDriven({ ...ok, mobile: true }), false);
  assert.equal(canUseScrollDriven({ ...ok, reducedMotion: true }), false);
  assert.equal(canUseScrollDriven({ ...ok, supportsAnimTimeline: false }), false);
  assert.equal(canUseScrollDriven({ ...ok, supportsScrollTimeline: false }), false);
  assert.equal(canUseScrollDriven({ ...ok, supportsAnimRangePx: false }), false);
});

test("isScrollDrivenBroken: 滚出 24px 以上但位移明显不足时判定失效", () => {
  assert.equal(isScrollDrivenBroken(0, 0), false);
  assert.equal(isScrollDrivenBroken(20, 0), false);
  assert.equal(isScrollDrivenBroken(24, 0), true);
  assert.equal(isScrollDrivenBroken(24, 5.9), true);
  assert.equal(isScrollDrivenBroken(24, 6), false);
  assert.equal(isScrollDrivenBroken(400, 0), true);
  assert.equal(isScrollDrivenBroken(400, 7.9), true);
  assert.equal(isScrollDrivenBroken(400, 8), false);
  assert.equal(isScrollDrivenBroken(400, 390), false);
});

test("stickyTopInset: 仅移动端且容器伸入安全区时返回避让距离并限幅", () => {
  assert.equal(stickyTopInset(false, 0, 700, 59), 0);
  assert.equal(stickyTopInset(true, 0, 0, 59), 0);
  assert.equal(stickyTopInset(true, -10, 700, 59), 0);
  assert.equal(stickyTopInset(true, 0, 700, 59), 59);
  assert.equal(stickyTopInset(true, 20, 700, 59), 39);
  assert.equal(stickyTopInset(true, 80, 700, 59), 0);
  assert.equal(stickyTopInset(true, 0, 700, 0), 0);
  assert.equal(stickyTopInset(true, 0, 700, -10), 0);
  assert.equal(stickyTopInset(true, 0, 700, Number.NaN), 0);
  assert.equal(stickyTopInset(true, 0, 700, 200), 120);
});
