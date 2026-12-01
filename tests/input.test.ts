import { test } from "node:test";
import assert from "node:assert/strict";
import { Input } from "../src/player/input.ts";
import { SHOT_KEYS } from "../src/game/balance.ts";
import { StrokeControl, shotSource } from "../src/game/stroke.ts";

test("every shot key starts on keydown and releases once on keyup; repeats never fire strokes", () => {
  class Surface extends EventTarget {
    matches() {
      return false;
    }
  }
  const documentSurface = new Surface(),
    windowSurface = new Surface(),
    canvas = new Surface();
  const previousDocument = Object.getOwnPropertyDescriptor(
    globalThis,
    "document",
  );
  const previousListener = Object.getOwnPropertyDescriptor(
    globalThis,
    "addEventListener",
  );
  Object.defineProperty(globalThis, "document", {
    value: documentSurface,
    configurable: true,
  });
  Object.defineProperty(globalThis, "addEventListener", {
    value: windowSurface.addEventListener.bind(windowSurface),
    configurable: true,
  });
  try {
    const input = new Input(canvas as unknown as HTMLCanvasElement),
      calls: string[] = [];
    input.active = true;
    input.onCharge = (source) => calls.push(`down:${source}`);
    input.onRelease = (source) => calls.push(`up:${source}`);
    input.onShot = () =>
      assert.fail("keydown must never invoke an immediate shot");
    const key = (type: string, code: string, repeat = false) => {
      const event = new Event(type, { cancelable: true });
      Object.defineProperties(event, {
        code: { value: code },
        repeat: { value: repeat },
      });
      documentSurface.dispatchEvent(event);
    };
    for (const [code, recipe] of Object.entries(SHOT_KEYS)) {
      calls.length = 0;
      key("keydown", code);
      key("keydown", code, true);
      key("keydown", code, true);
      assert.deepEqual(calls, [`down:${shotSource(recipe)}`]);
      key("keyup", code);
      key("keyup", code);
      assert.deepEqual(calls, [
        `down:${shotSource(recipe)}`,
        `up:${shotSource(recipe)}`,
      ]);
    }
    calls.length = 0;
    let focused = 0;
    input.onFocus = () => focused++;
    key("keydown", "KeyZ");
    key("keydown", "KeyZ", true);
    key("keyup", "KeyZ");
    assert.equal(focused, 1, "Z triggers Focus once, not a Snake stroke");
    assert.deepEqual(calls, []);
    key("keydown", "Space");
    input.pause();
    input.active = true;
    key("keyup", "Space");
    assert.deepEqual(
      calls,
      ["down:space"],
      "releasing a key after pause cannot fire a stroke",
    );
  } finally {
    if (previousDocument)
      Object.defineProperty(globalThis, "document", previousDocument);
    else Reflect.deleteProperty(globalThis, "document");
    if (previousListener)
      Object.defineProperty(globalThis, "addEventListener", previousListener);
    else Reflect.deleteProperty(globalThis, "addEventListener");
  }
});

test("holding each shot source increases recipe power and creates no shot until release", () => {
  const aim = { yaw: 0, pitch: -0.28, x: 0 };
  for (const recipe of Object.values(SHOT_KEYS)) {
    const quick = new StrokeControl(),
      held = new StrokeControl(),
      source = shotSource(recipe);
    for (const c of [quick, held]) {
      c.recipe = recipe;
      c.begin(0, source);
    }
    const tap = quick.release(0.03, source, aim)!;
    assert.equal(held.shot, null, `${recipe} must not fire on press`);
    assert.ok(held.power(0.7) > tap.power, `${recipe} charges`);
    assert.equal(
      held.release(0.7, "right", aim),
      null,
      "another source cannot release this shot",
    );
    const shot = held.release(0.7, source, aim)!;
    assert.equal(shot.recipe, recipe);
    assert.equal(shot.kind, "power");
    assert.ok(
      shot.power > tap.power,
      `${recipe}: charged ${shot.power} must exceed tap ${tap.power}`,
    );
    assert.equal(
      held.release(0.8, source, aim),
      null,
      "only one stroke per release",
    );
  }
});
