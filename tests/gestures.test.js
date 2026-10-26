import { describe, it, expect } from 'vitest';
import { measureHand, classifyPose, toUserSpace, handFromLabel, HandGesture } from '../src/core/gestures.js';
import { makeHand } from '../src/debug/syntheticHand.js';
import { GESTURE } from '../src/config.js';

const userLm = (opts) => toUserSpace(makeHand(opts).worldLandmarks);
const poseOf = (opts) => classifyPose(measureHand(userLm(opts), opts.hand)).pose;

describe('handedness', () => {
  it('maps MediaPipe labels (mirrored assumption) to the real hand', () => {
    expect(handFromLabel(makeHand({ hand: 'left', pose: 'open' }).handedness[0].categoryName)).toBe('left');
    expect(handFromLabel(makeHand({ hand: 'right', pose: 'open' }).handedness[0].categoryName)).toBe('right');
  });
});

describe('poses', () => {
  for (const hand of ['left', 'right']) {
    for (const orient of ['facing', 'down', 'down-side', 'up']) {
      for (const pose of ['open', 'fist', 'victory', 'pinch-index', 'pinch-pinky']) {
        it(`${hand} ${pose} (${orient})`, () => {
          expect(poseOf({ hand, pose, orient })).toBe(pose);
        });
      }
    }
  }

  it('relaxed half-curled hand is not a power pose', () => {
    expect(poseOf({ hand: 'left', pose: 'relaxed' })).toBe('other');
  });

  it('is independent of hand size', () => {
    const lm = userLm({ hand: 'right', pose: 'pinch-index' }).map((p) => ({ x: p.x * 1.6, y: p.y * 1.6, z: p.z * 1.6 }));
    expect(classifyPose(measureHand(lm, 'right')).pose).toBe('pinch-index');
  });
});

describe('palm normal', () => {
  for (const hand of ['left', 'right']) {
    it(`${hand}: facing the camera points +Z`, () => {
      const m = measureHand(userLm({ hand, pose: 'open', orient: 'facing' }), hand);
      expect(m.palmNormal.z).toBeGreaterThan(0.9);
      expect(m.palmDown).toBe(false);
    });
    it(`${hand}: palm down is detected (both arm directions)`, () => {
      expect(measureHand(userLm({ hand, pose: 'open', orient: 'down' }), hand).palmDown).toBe(true);
      expect(measureHand(userLm({ hand, pose: 'open', orient: 'down-side' }), hand).palmDown).toBe(true);
    });
    it(`${hand}: palm up is NOT palm down`, () => {
      const m = measureHand(userLm({ hand, pose: 'open', orient: 'up' }), hand);
      expect(m.palmNormal.y).toBeGreaterThan(0.9);
      expect(m.palmDown).toBe(false);
    });
  }
});

describe('Amputate blade', () => {
  const blade = (hand, orient) => measureHand(userLm({ hand, pose: 'pinch-index', orient }), hand).bladeNormal;
  for (const hand of ['left', 'right']) {
    it(`${hand}: fingers up ⇒ vertical cut (normal along X, in the screen plane)`, () => {
      const n = blade(hand, 'facing');
      expect(Math.abs(n.x)).toBeGreaterThan(0.95);
      expect(n.z).toBeCloseTo(0);
    });
    it(`${hand}: fingers sideways ⇒ horizontal cut`, () => {
      expect(Math.abs(blade(hand, 'down-side').y)).toBeGreaterThan(0.95);
    });
    it(`${hand}: fingers pointing at the camera ⇒ falls back to the palm plane`, () => {
      expect(blade(hand, 'down').y).toBeLessThan(-0.9);
    });
  }
});

describe('HandGesture debounce + hysteresis', () => {
  it('only enters a pose after it is held for stableMs', () => {
    const g = new HandGesture('right');
    const open = userLm({ hand: 'right', pose: 'open' });
    expect(g.update(open, 0)).toBeNull();
    expect(g.update(open, GESTURE.stableMs - 1)).toBeNull();
    expect(g.update(open, GESTURE.stableMs)).toEqual({ entered: 'open', exited: 'none' });
    expect(g.update(open, GESTURE.stableMs + 50)).toBeNull();
  });

  it('ignores a single-frame flicker', () => {
    const g = new HandGesture('right');
    const open = userLm({ hand: 'right', pose: 'open' });
    const fist = userLm({ hand: 'right', pose: 'fist' });
    g.update(open, 0); g.update(open, 100);
    expect(g.update(fist, 133)).toBeNull();
    expect(g.update(open, 166)).toBeNull();
    expect(g.pose).toBe('open');
  });

  it('keeps a pinch while the fingers open slightly (hysteresis)', () => {
    const lm = userLm({ hand: 'right', pose: 'pinch-index' });
    const m = measureHand(lm, 'right');
    const between = { ...m, pinchIndexDist: (GESTURE.pinchOn + GESTURE.pinchOff) / 2, thumbOnIndexTip: false };
    expect(classifyPose(between).pinchIndex).toBe(false);
    expect(classifyPose(between, { pinchIndex: true, pinchPinky: false }).pinchIndex).toBe(true);
  });

  it('tolerates brief tracking loss, then exits to none', () => {
    const g = new HandGesture('left');
    const open = userLm({ hand: 'left', pose: 'open' });
    g.update(open, 0); g.update(open, 100);
    expect(g.miss(100 + GESTURE.lostMs - 1)).toBeNull();
    expect(g.miss(100 + GESTURE.lostMs + 1)).toEqual({ entered: 'none', exited: 'open' });
    expect(g.present).toBe(false);
  });
});
