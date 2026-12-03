import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaultBindings,
  normalizeBindings,
  bindingRows,
} from "../src/player/bindings.ts";

test("restored controls keep Space/E/Q/C/B/X, Focus Z and sound M", () => {
  assert.deepEqual(
    [
      defaultBindings.topspin,
      defaultBindings.smash,
      defaultBindings.chop,
      defaultBindings.drop,
      defaultBindings.block,
      defaultBindings.lob,
      defaultBindings.focus,
      defaultBindings.mute,
    ],
    ["Space", "KeyE", "KeyQ", "KeyC", "KeyB", "KeyX", "KeyZ", "KeyM"],
  );
});
test("migrates stock IJKLM/U without reverting intentional custom keys", () => {
  const old = {
    ...defaultBindings,
    smash: "KeyI",
    chop: "KeyJ",
    drop: "KeyK",
    block: "KeyL",
    lob: "KeyM",
    mute: "KeyU",
  };
  assert.deepEqual(normalizeBindings(old, true), defaultBindings);
  const result = normalizeBindings(
    { ...old, smash: "KeyX", lob: "KeyE" },
    true,
  );
  assert.equal(result.smash, "KeyX");
  assert.equal(result.lob, "KeyE");
  assert.equal(new Set(Object.values(result)).size, bindingRows.length);
});
test("custom assignments survive reload, corrupted/duplicate values cannot disable other actions", () => {
  const custom = normalizeBindings({
    ...defaultBindings,
    smash: "KeyQ",
    chop: "KeyE",
  });
  assert.deepEqual(normalizeBindings(custom), custom);
  for (const invalid of [
    null,
    [],
    8,
    { smash: "Escape", chop: "KeyX", lob: "KeyX" },
  ]) {
    assert.equal(
      new Set(Object.values(normalizeBindings(invalid))).size,
      bindingRows.length,
    );
  }
});

test("recognizes the old stock shot profile even when saved under the newer key", () => {
  const old = {
    ...defaultBindings,
    smash: "KeyI",
    chop: "KeyJ",
    drop: "KeyK",
    block: "KeyL",
    lob: "KeyM",
    mute: "KeyU",
  };
  assert.deepEqual(normalizeBindings(old), defaultBindings);
  const customMovement = normalizeBindings({
    ...old,
    spinTop: "ArrowUp",
    aimUp: "KeyW",
  });
  assert.equal(customMovement.lob, "KeyX");
  assert.equal(customMovement.smash, "KeyE");
  assert.equal(customMovement.spinTop, "ArrowUp");
  assert.equal(customMovement.aimUp, "KeyW");
  assert.equal(
    normalizeBindings({ ...defaultBindings, smash: "KeyI" }).smash,
    "KeyI",
  );
});
