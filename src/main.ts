import { SessionExperience } from "./ui/session-experience";
import { devSettings } from "./game/dev-settings";
import { CourtView } from "./arena/court-view";
import { SpinIndicator } from "./ui/spin-indicator";
import { applySpin, readSpin } from "./game/directional-spin";
import { restoreSettings } from "./ui/keybind-menu";
import type { Action } from "./player/bindings";
import { TargetTimingHUD } from "./ui/target-timing-hud";
import { TARGET_TIMING_CONFIG } from "./ui/target-timing-model";
import { resolveContactStroke } from "./game/contact-evaluation";
import {
  timingIndicatorAnchor,
  timingIndicatorScale,
  visibleContactIndicator,
} from "./ui/timing-indicator";
import { SHOT_TUNING } from "./game/balance";
import { inputSimulationTime } from "./game/timing";
import { shotSource } from "./game/stroke";
import { FocusShot } from "./game/focus";
import { FocusHUD } from "./ui/focus-hud";
import type { ShotRecipe } from "./game/balance";
import "./style.css";
import * as THREE from "three";
import { createRendering } from "./core/rendering";
import { state } from "./core/state";
import { PLAYER, PADDLE_CONTACT } from "./core/config";
import { createArena } from "./arena/arena";
import { createCharacter } from "./characters/character";
import {
  animateOpponent,
  animatePlayer,
  trackPaddle,
} from "./characters/animation";
import { createPaddle } from "./entities/paddle";
import { createBall } from "./entities/ball";
import { Input } from "./player/input";
import { PlayerController } from "./player/controller";
import { HUD } from "./ui/hud";
import { StrokeHUD } from "./ui/stroke-hud";
import { TrainingHUD } from "./ui/training";
import { reachSolution, selectStroke } from "./game/contact";
import {
  angularVelocity,
  aimTarget,
  recipeAim,
  strokeFlight,
  predictLanding,
  integrateFlight,
} from "./game/ball-physics";
import { Match } from "./game/match";
import type { PlayerFrame } from "./game/match";
import { StrokeControl } from "./game/stroke";
import { GameAudio } from "./game/audio";
import { createBallEffects } from "./game/ball-effects";
const app = document.querySelector<HTMLElement>("#app")!,
  hud = new HUD(state);
try {
  const { scene, camera, renderer, surface, prepare3D } = createRendering(app),
    arena = createArena(scene);
  const court = new CourtView(app);
  const spinIndicator = new SpinIndicator(hud.root);
  const player = createCharacter(true),
    opponent = createCharacter();
  scene.add(player.root, opponent.root);
  opponent.root.rotation.y = Math.PI;
  const paddle = createPaddle();
  player.arms.right.wrist.add(paddle);
  const opponentPaddle = createPaddle();
  opponent.arms.right.wrist.add(opponentPaddle);
  const ball = createBall();
  const ballAxis = new THREE.Vector3();
  scene.add(ball);
  const effects = createBallEffects(scene);
  const aimRing = new THREE.Mesh(
    new THREE.RingGeometry(0.055, 0.073, 32),
    new THREE.MeshBasicMaterial({
      color: 0x9ac9eb,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  );
  aimRing.rotation.x = -Math.PI / 2;
  aimRing.position.y = 0.764;
  scene.add(aimRing);
  const input = new Input(surface, hud.bindings),
    controller = new PlayerController(camera, input, state);
  const currentSpin = () => readSpin(input.keys, hud.bindings);
  const match = new Match(),
    stroke = new StrokeControl(),
    audio = new GameAudio(),
    strokeHUD = new StrokeHUD(hud.root),
    targetTimingHUD = new TargetTimingHUD(hud.root);
  let estimatedTargetLanding: ReturnType<typeof predictLanding> | null = null,
    targetPreviewClock = -Infinity;
  const frame: PlayerFrame = {
    x: 0,
    z: PLAYER.startZ,
    yaw: 0,
    pitch: -0.42,
    stroke: null,
  };
  const held = new THREE.Vector3(),
    target = new THREE.Vector3();
  let previous = performance.now(),
    fpsStart = previous,
    frameCount = 0,
    resumeDelay = 0,
    renderedOnce = false;
  const training = new TrainingHUD(hud.root, state);
  const focus = new FocusShot(),
    focusHUD = new FocusHUD(hud.root);
  let realTime = 0,
    lastRally = match.rallyId;
  const predictionRing = aimRing.clone();
  predictionRing.material = aimRing.material.clone();
  predictionRing.material.color.setHex(0xf2c484);
  scene.add(predictionRing);
  const pathGeometry = new THREE.BufferGeometry();
  const pathLine = new THREE.Line(
    pathGeometry,
    new THREE.LineBasicMaterial({
      color: 0x9ac9eb,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  );
  scene.add(pathLine);
  let pathClock = 0,
    lastFps = 0,
    paddleDistance = Infinity,
    animationState = "ready",
    seenContact = -1,
    seenRenderContact = -1,
    previousAiZ = match.aiZ,
    previousAiX = match.aiX;
  let inputRate = 1;
  const eventTime = (stamp?: number) =>
    inputSimulationTime(
      match.inputClock,
      previous,
      stamp ?? performance.now(),
      inputRate,
    );
  const paddleWorld = new THREE.Vector3();
  const experience = new SessionExperience(
    hud.root,
    new URLSearchParams(location.search).has("learn"),
    () => hud.key("topspin"),
  );
  const newMatch = () => {
    experience.reset();
    match.practice = state.practice;
    match.newMatch();
    controller.reset();
    stroke.cancel();
    frame.stroke = null;
    training.reset();
    focus.resetRally(match.rallyId);
    lastRally = match.rallyId;
    audio.setFocus(0);
    hud.updateMatch(match);
    experience.update(match, [], input.active);
  };
  experience.onRematch = () => {
    newMatch();
    hud.onEnter();
  };
  experience.onBeginMatch = () => {
    state.practice = false;
    newMatch();
    hud.onEnter();
  };
  const changeMode = () => {
    state.practice = !state.practice;
    newMatch();
    hud.notice(
      state.practice
        ? `Practice · click to return · ${hud.key("newMatch")} resets`
        : `Match · ${hud.key("topspin")} serves`,
    );
  };
  training.onMode = () => {
    changeMode();
    if (!input.active) hud.onEnter();
  };
  training.onReset = newMatch;
  training.onPattern = (pattern) => {
    match.practicePattern = pattern;
    newMatch();
  };
  training.onSpinScale = (scale) => {
    match.feedSpinScale = scale;
    newMatch();
  };
  hud.onEnter = () => {
    if (match.phase === "match") newMatch();
    hud.root.querySelector<HTMLButtonElement>("#enter")!.blur();
    audio.unlock();
    void input.lock();
  };
  input.onLock = (active) => {
    state.mode = active ? "active" : "paused";
    if (!active) {
      stroke.cancelCharge();
    } else resumeDelay = match.phase === "rally" ? 0.35 : 0;
    hud.setLocked(active);
  };
  input.onFallback = () =>
    hud.notice("Mouse places the shot · click to return · hold for power");
  hud.onPause = () => input.pause();
  input.onReset = () => controller.reset();
  hud.onReset = input.onReset;
  input.onNewMatch = newMatch;
  hud.onNewMatch = newMatch;
  input.onPractice = changeMode;
  input.onDebug = () => {
    state.debug = !state.debug;
    const box = hud.root.querySelector<HTMLInputElement>("#debug-toggle");
    if (box) box.checked = state.debug;
    hud.saveSettings();
  };
  input.onFps = () => hud.toggleFps();
  input.onHelp = () => hud.toggleHelp();
  input.onMute = () => hud.toggleSound();
  hud.onSound = (muted) => (audio.muted = muted);
  hud.onDifficulty = (difficulty) => (match.difficulty = difficulty);
  input.onSpin = (spin) => (stroke.selected = spin);
  input.onShot = (recipe: ShotRecipe) => {
    const source = shotSource(recipe);
    input.onCharge(source);
    input.onRelease(source);
  };
  strokeHUD.onShot = input.onShot;
  strokeHUD.onShotPress = (recipe, at) =>
    input.onCharge(shotSource(recipe), at);
  strokeHUD.onShotRelease = (recipe, at) =>
    input.onRelease(shotSource(recipe), at);
  strokeHUD.onShotCancel = (recipe) => {
    if (stroke.source === shotSource(recipe)) stroke.cancelCharge();
  };
  const currentAim = () => ({
    yaw: controller.aimYaw,
    pitch: controller.aimPitch,
    x: controller.position.x,
    brush: controller.brush,
  });
  input.onCharge = (source, at) => {
    audio.unlock();
    if (focus.aiming) {
      if (source === "mouse") {
        focus.setTarget(currentAim());
        focus.confirm();
      }
      return;
    }
    if (focus.state === "EXECUTING") return;
    if (["game", "match"].includes(match.phase)) {
      if (source !== "space") return;
      match.action(held);
      stroke.cancel();
      // Continue directly to the first toss of the next game.
    }
    if (match.phase === "ready" || match.phase === "point") {
      if (source !== "space") {
        hud.notice(
          `${hud.key("topspin")} serves · ${hud.key("practice")} starts practice`,
        );
        return;
      }
      const aim = currentAim();
      match.action(
        held,
        applySpin(
          {
            id: Math.round(match.time * 240) + 90000,
            releasedAt: match.time + 0.325,
            power: 0.5,
            spin: "topspin",
            overcharge: 0,
            aim,
            kind: "quick",
            startup: 0.025,
            recovery: 0.2,
          },
          currentSpin(),
        ),
      );
      stroke.cancel();
      return;
    }
    if (match.phase === "rally") {
      if (stroke.charging) return;
      stroke.recipe =
        source === "space"
          ? "topspin"
          : source === "mouse"
            ? stroke.selection
            : source === "right"
              ? "chop"
              : source;
      stroke.begin(eventTime(at), source);
    }
  };
  input.onRelease = (source, at) => {
    if (focus.active) return;
    const shot = stroke.release(eventTime(at), source, currentAim());
    if (!shot) return;
    applySpin(shot, currentSpin());
    const release = match.evaluateRelease(shot, frame);
    targetTimingHUD.recordRelease(
      release.error,
      release.context,
      realTime,
      shot.releasedAt,
    );
    if (focus.armed) {
      if (
        focus.activateArmed(
          shot,
          release.error,
          release.context.goodTolerance,
          release.context.canPrepare,
        )
      ) {
        if (match.reserveFocus(focus.command!.activationId, frame, shot)) {
          hud.notice("");
          stroke.shot = null;
          frame.stroke = null;
          audio.play({
            kind: "focus",
            position: { ...match.position },
            side: 0,
          });
        } else focus.abort();
      } else hud.notice("Focus not used · release inside the timing window");
    }
  };
  input.onFocus = () => {
    if (!input.active) return;
    if (focus.aiming) {
      focus.setTarget(currentAim());
      focus.confirm();
      return;
    }
    if (focus.armed) {
      focus.cancelCharge();
      return;
    }
    if (!focus.active && match.earlyFocusEligibility(frame) && focus.arm())
      hud.notice("FOCUS ARMED · Prepare and time your stroke");
  };
  focusHUD.onActivate = input.onFocus;
  hud.onFov = (fov) => {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  };
  hud.onQuality = (q) => {
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, q === "high" ? 1.7 : 1));
    renderer.shadowMap.enabled = q === "high";
    arena.key.shadow.needsUpdate = true;
    renderer.setSize(innerWidth, innerHeight);
  };
  const viewSelect = hud.root.querySelector<HTMLSelectElement>("#camera-view")!;
  if (!renderer) {
    viewSelect.querySelector<HTMLOptionElement>(
      '[value="firstPerson"]',
    )!.disabled = true;
    viewSelect.value = "court";
    viewSelect.dispatchEvent(new Event("change"));
    hud.root.querySelector<HTMLButtonElement>("#cycle-view")!.hidden = true;
  }
  hud.saveSettings = restoreSettings(hud.root.querySelector("#settings")!);
  const launch = new URLSearchParams(location.search);
  const level = launch.get("difficulty");
  if (level && ["beginner", "club", "expert"].includes(level)) {
    match.difficulty = level as typeof match.difficulty;
    hud.root.querySelector<HTMLSelectElement>("#difficulty")!.value = level;
  }
  if (launch.has("practice") || launch.has("learn")) {
    state.practice = true;
    hud.root.querySelector(".entry-title")!.textContent = launch.has("learn")
      ? "Learn one return at a time."
      : "Find your rhythm.";
    hud.root.querySelector(".entry-subtitle")!.textContent =
      `Press ${hud.key("topspin")} to receive a feed. Try a quick click to return, then add charging.`;
    hud.root.querySelector("#enter")!.innerHTML =
      "START PRACTICE <kbd>ENTER</kbd>";
    if (launch.has("learn")) {
      match.difficulty = "beginner";
      hud.root.querySelector<HTMLSelectElement>("#difficulty")!.value =
        "beginner";
      state.movementMode = "automatic";
      hud.root.querySelector<HTMLSelectElement>("#movement-mode")!.value =
        "automatic";
    }
    newMatch();
  }

  hud.onBindings = () => {
    for (const button of hud.root.querySelectorAll<HTMLButtonElement>(
      "[data-shot]",
    )) {
      const recipe = button.dataset.shot as ShotRecipe;
      const key = hud.key(recipe);
      button.querySelector("kbd")!.textContent = key;
      button.title = `Hold ${key} · release to hit`;
      button.setAttribute(
        "aria-label",
        `${recipe}: hold ${key}, release to hit`,
      );
    }
    focusHUD.key = hud.key("focus");
    for (const [selector, action] of [
      [".focus-availability kbd", "focus"],
      ["label:has(#sound-toggle) kbd", "mute"],
      ["label:has(#fps-toggle) kbd", "fps"],
      ["label:has(#debug-toggle) kbd", "debug"],
      ["#new-match kbd", "newMatch"],
    ] as const)
      hud.root.querySelector(selector)!.textContent = hud.key(action);
    const spinKeys = (
      ["spinTop", "spinLeft", "spinBack", "spinRight"] as Action[]
    )
      .map((action) => hud.key(action))
      .join(" / ");
    hud.root.querySelector(".entry-note")!.textContent =
      `${spinKeys} add spin · Esc pauses`;
  };
  hud.onBindings();
  const requestedView = location.pathname.endsWith("/2d")
    ? "court"
    : location.pathname.endsWith("/3d")
      ? "firstPerson"
      : null;
  if (requestedView && (requestedView === "court" || renderer)) {
    viewSelect.value = requestedView;
    viewSelect.dispatchEvent(new Event("change"));
  }
  function tick(now: number) {
    if (
      renderedOnce &&
      (document.hidden || (!input.active && !document.hasFocus()))
    ) {
      previous = now;
      requestAnimationFrame(tick);
      return;
    }
    const realDt = Math.max(0, (now - previous) / 1000);
    const dt = Math.min(realDt, 0.05);
    previous = now;
    let simulationDt = 0;
    if (input.active) {
      realTime += realDt;
      if (lastRally !== match.rallyId) {
        focus.resetRally(match.rallyId);
        lastRally = match.rallyId;
      }
      focus.updateReal(realDt);
      const execution = focus.takeExecution();
      if (
        execution &&
        !match.commitFocus(
          execution.activationId,
          execution.rallyId,
          execution.stroke,
          frame,
        )
      ) {
        focus.abort();
        match.cancelFocus();
      }
      const pace =
        (state.practice ? state.pace * (state.slowMotion ? 0.5 : 1) : 1) *
        (devSettings.enabled ? devSettings.speed : 1);
      simulationDt =
        resumeDelay > 0
          ? 0
          : match.limitSimulationDt(dt * pace * focus.timeScale);
      inputRate = simulationDt === 0 ? 0 : pace * focus.timeScale;
      state.elapsed += simulationDt;
      controller.update(realDt, simulationDt, {
        contact: match.plannedPlayerContact(),
        incoming:
          match.phase === "rally" &&
          match.lastHitter === 1 &&
          match.velocity.z > 0,
        recovering: match.recoveryRemaining(0) > 0,
        recoveryTarget: match.recoveryTarget(0, frame),
        selected: stroke.charging ? stroke.recipe : stroke.selection,
      });
      focus.setTarget(currentAim());
      audio.setFocus(
        (1 - focus.timeScale) / (1 - focus.config.slowMotionSpeed),
      );
    }
    frame.x = controller.position.x;
    frame.z = controller.position.z;
    frame.yaw = controller.aimYaw;
    frame.pitch = controller.aimPitch;
    frame.stroke = stroke.shot;
    frame.vx = controller.motor.velocity.x;
    frame.vz = controller.motor.velocity.z;
    frame.selected = stroke.charging ? stroke.recipe : stroke.selection;
    frame.charge = stroke.chargeLevel(match.inputClock);
    frame.preparedFor = stroke.charging
      ? Math.max(0, match.inputClock - stroke.beganAt)
      : 0;
    // The palm is a fixed, reachable serving landmark, independent of render timing.
    held.set(frame.x - 0.25, 1.18, frame.z - 0.48);
    if (input.active) {
      resumeDelay = Math.max(0, resumeDelay - dt);
      if (!resumeDelay) match.update(simulationDt, frame, held);
    } else if (match.phase === "ready" && match.server === 0)
      match.position = { x: held.x, y: held.y, z: held.z };
    const cue = match.releaseIn(frame, stroke.startupAt(match.inputClock)),
      contact = match.contact,
      firstContactFrame = !!contact && contact.at !== seenRenderContact,
      contactAge = contact
        ? firstContactFrame
          ? 0
          : match.time - contact.at
        : 10;
    const animationDuration = contact?.duration ?? 0.42;
    const playerContact = contact?.side === 0 && contactAge < animationDuration;
    const opponentContact =
      contact?.side === 1 && contactAge < animationDuration;
    const spinInput = currentSpin();
    const preparationShot = applySpin(
      {
        id: -1,
        releasedAt: match.inputClock,
        power: stroke.power(match.inputClock),
        spin: stroke.getSpin(),
        overcharge: stroke.overcharge(match.inputClock),
        aim: currentAim(),
        recipe: stroke.charging ? stroke.recipe : stroke.selection,
      },
      spinInput,
    );
    const preparingContext =
      match.phase === "rally" && match.lastHitter === 1
        ? match.assessment(0, frame, preparationShot)
        : null;
    const visualShot = focus.active
      ? focus.command?.stroke
      : { ...preparationShot, variation: preparingContext?.variation };
    const autoPreparing =
      state.movementMode !== "manual" &&
      match.phase === "rally" &&
      match.lastHitter === 1 &&
      cue !== null &&
      cue < 0.28 &&
      cue > -0.18;
    const playerType = playerContact
      ? contact.strokeType
      : visualShot
        ? selectStroke(visualShot, match.position.x - frame.x, match.position.y)
        : autoPreparing
          ? "topspin-loop"
          : "forehand-drive";
    const playerSpin = playerContact
      ? contact.spin
      : (visualShot?.spin ?? stroke.getSpin());
    const playerPower = playerContact
      ? contact.power
      : (visualShot?.power ?? 0.5);
    const playerPhase = focus.aiming
      ? -0.035
      : playerContact
        ? contactAge / animationDuration
        : match.phase === "toss" && match.server === 0
          ? -Math.max(0, 0.38 - match.phaseTime) / 0.38
          : stroke.charging
            ? -THREE.MathUtils.clamp(
                ((cue ?? 0.4) + stroke.startupAt(match.inputClock)) /
                  SHOT_TUNING[stroke.recipe].preparation,
                0,
                1,
              )
            : visualShot && cue !== null
              ? -Math.max(0, cue + 0.025) / 0.25
              : autoPreparing
                ? -Math.max(0, cue! + 0.025) / 0.25
                : 1;
    const aiShot = match.aiStroke;
    const aiSpin = opponentContact ? contact.spin : (aiShot?.spin ?? "flat");
    const aiType = opponentContact
      ? contact.strokeType
      : aiShot
        ? selectStroke(
            aiShot,
            -(match.position.x - match.aiX),
            match.position.y,
          )
        : "forehand-drive";
    const aiPhase = opponentContact
      ? contactAge / animationDuration
      : aiShot
        ? -0.5
        : 1;
    player.root.position.copy(controller.position);
    player.root.position.y = -0.055;
    player.root.rotation.y = THREE.MathUtils.clamp(
      Math.atan2(
        match.position.x - frame.x,
        Math.max(0.5, frame.z - match.position.z),
      ) * 0.08,
      -0.12,
      0.12,
    );
    opponent.root.position.set(match.aiX, 0, match.aiZ);
    animatePlayer(
      player,
      state.elapsed,
      -0.42,
      0,
      state.reducedMotion,
      playerSpin,
      playerPhase,
      playerPower,
      match.server === 0 && (match.phase === "ready" || match.phase === "toss"),
      playerType,
      {
        x: controller.motor.velocity.x,
        z: controller.motor.velocity.z,
        ax: controller.motor.accelerationVector.x,
        az: controller.motor.accelerationVector.z,
      },
    );
    animateOpponent(
      opponent,
      state.elapsed,
      state.reducedMotion,
      controller.position,
      aiSpin,
      aiPhase,
      opponentContact ? contact.power : 0.4,
      aiType,
      simulationDt ? (match.aiX - previousAiX) / simulationDt : 0,
      simulationDt ? (match.aiZ - previousAiZ) / simulationDt : 0,
    );
    previousAiZ = match.aiZ;
    previousAiX = match.aiX;
    const playerTarget = playerContact
      ? contact.position
      : match.playerTarget(frame);
    const aiTarget = opponentContact
      ? contact.position
      : match.aiPaddleTarget();
    const preparePlayer =
      playerTarget &&
      (playerContact ||
        ((autoPreparing || stroke.charging || stroke.shot || focus.aiming) &&
          cue !== null &&
          cue < 0.2 &&
          cue > -0.18));
    if (preparePlayer && playerTarget) {
      const reach = reachSolution(playerTarget, frame, 0);
      const envelope = playerContact
        ? 1 -
          THREE.MathUtils.smoothstep(contactAge / animationDuration, 0.48, 1)
        : THREE.MathUtils.clamp((0.2 - (cue ?? 0)) / 0.12, 0, 1);
      player.root.position.addScaledVector(
        new THREE.Vector3(reach.shift.x, 0, reach.shift.z),
        envelope,
      );
      player.root.updateMatrixWorld(true);
      target.set(playerTarget.x, playerTarget.y, playerTarget.z);
      player.root.worldToLocal(target);
      trackPaddle(
        player,
        target,
        0,
        playerSpin,
        playerContact
          ? contactAge / animationDuration
          : -Math.max(0, (cue ?? 0) + 0.025) / 0.25,
        playerPower,
        playerType,
        playerContact ? contact.paddleAngle : undefined,
      );
    }
    if (aiTarget) {
      const reach = reachSolution(aiTarget, { x: match.aiX, z: match.aiZ }, 1);
      const envelope = opponentContact
        ? 1 -
          THREE.MathUtils.smoothstep(contactAge / animationDuration, 0.48, 1)
        : THREE.MathUtils.clamp(
            (0.2 -
              Math.abs(
                (aiTarget.z - match.position.z) / (match.velocity.z || 1),
              )) /
              0.12,
            0,
            1,
          );
      opponent.root.position.addScaledVector(
        new THREE.Vector3(reach.shift.x, 0, reach.shift.z),
        envelope,
      );
      opponent.root.updateMatrixWorld(true);
      target.set(aiTarget.x, aiTarget.y, aiTarget.z);
      opponent.root.worldToLocal(target);
      trackPaddle(
        opponent,
        target,
        0,
        aiSpin,
        opponentContact ? contactAge / animationDuration : -0.25,
        opponentContact ? contact.power : 0.4,
        aiType,
        opponentContact ? contact.paddleAngle : undefined,
      );
    }
    // Contact is solved before rendering the stroke so reversal and visible bat arrival share a frame.
    player.root.updateMatrixWorld(true);
    opponent.root.updateMatrixWorld(true);
    if (playerContact && contact.at !== seenContact) {
      seenContact = contact.at;
      paddleWorld.set(PADDLE_CONTACT.x, PADDLE_CONTACT.y, PADDLE_CONTACT.z);
      player.arms.right.wrist.localToWorld(paddleWorld);
      paddleDistance = paddleWorld.distanceTo(
        new THREE.Vector3(
          contact.position.x,
          contact.position.y,
          contact.position.z,
        ),
      );
    }
    animationState = playerContact
      ? `${playerType} · ${contactAge < 0.08 ? "contact" : contactAge < 0.22 ? "follow-through" : "recovery"}`
      : stroke.charging
        ? "preparation"
        : "ready";
    if (firstContactFrame && contact)
      ball.position.set(
        contact.position.x,
        contact.position.y,
        contact.position.z,
      );
    else if (contactAge < 0.012)
      ball.position.set(match.position.x, match.position.y, match.position.z);
    else
      ball.position
        .set(
          match.previousPosition.x,
          match.previousPosition.y,
          match.previousPosition.z,
        )
        .lerp(
          new THREE.Vector3(
            match.position.x,
            match.position.y,
            match.position.z,
          ),
          match.renderAlpha,
        );
    ball.visible =
      match.netRebound || !["point", "game", "match"].includes(match.phase);
    if (input.active) {
      const omega = angularVelocity(match);
      ballAxis.set(omega.x, omega.y, omega.z);
      const angularSpeed = ballAxis.length();
      if (angularSpeed > 0)
        ball.rotateOnWorldAxis(
          ballAxis.multiplyScalar(1 / angularSpeed),
          angularSpeed * simulationDt,
        );
      controller.trackBall(match.position, dt);
    }
    effects.update(
      ball.position,
      match.phase === "rally" || match.phase === "toss" || match.netRebound,
    );
    if (match.contact?.focusId === focus.command?.activationId)
      focus.contactCompleted();
    if (match.phase !== "rally" && focus.active) {
      focus.abort();
      match.cancelFocus();
    }
    let prediction = match.preview(
      frame,
      stroke.power(match.time),
      stroke.getSpin(),
    );
    if (stroke.shot && match.lastHitter === 0 && match.phase === "rally") {
      const p = aimTarget({ x: frame.x, y: 1.2, z: frame.z }, stroke.shot.aim);
      prediction = { x: p.x, z: p.z, net: false, legal: true };
    }
    if (focus.aiming && focus.command) {
      const p = aimTarget(
        match.plannedPlayerContact() ?? { x: frame.x, y: 1.2, z: frame.z },
        currentAim(),
      );
      prediction = { x: p.x, z: p.z, net: false, legal: true };
    }
    const targetPosition =
      prediction ?? aimTarget({ x: frame.x, y: 1.2, z: frame.z }, currentAim());
    aimRing.position.set(targetPosition.x, 0.764, targetPosition.z);
    aimRing.visible =
      state.timingUIStyle === "circles" &&
      input.active &&
      (state.showTarget || focus.aiming) &&
      prediction !== null;
    if (prediction) {
      aimRing.material.color.setHex(0xa7ddce);
      aimRing.material.opacity = focus.aiming ? 0.9 : 0.65;
      aimRing.scale.setScalar(focus.aiming ? 1.25 : 1);
    }
    predictionRing.visible =
      input.active &&
      state.practice &&
      state.showBounce &&
      match.phase === "rally";
    pathLine.visible =
      input.active &&
      ((state.practice && state.showTrajectory) || focus.aiming) &&
      match.phase === "rally";
    if (realTime - pathClock > 0.07) {
      pathClock = realTime;
      if (predictionRing.visible) {
        const p = predictLanding(match);
        predictionRing.position.set(p.x, 0.767, p.z);
        predictionRing.visible = p.legal;
      }
      if (pathLine.visible) {
        const flight =
          focus.aiming && focus.command
            ? strokeFlight(
                match.plannedPlayerContact() ?? {
                  x: frame.x,
                  y: 1.2,
                  z: frame.z,
                },
                {
                  ...focus.command.stroke,
                  aim: currentAim(),
                  focusId: focus.command.activationId,
                  power: Math.min(
                    1.15,
                    focus.command.stroke.power *
                      focus.config.shotPowerMultiplier,
                  ),
                  spinMultiplier: focus.config.spinMultiplier,
                },
                0,
                match.spin,
              )
            : {
                position: { ...match.position },
                velocity: { ...match.velocity },
                spin: match.spin,
                sideSpin: match.sideSpin,
              };
        const points = [];
        for (let i = 0; i < 120; i++) {
          points.push(
            new THREE.Vector3(
              flight.position.x,
              flight.position.y,
              flight.position.z,
            ),
          );
          integrateFlight(flight, 1 / 120);
          if (flight.position.y < 0.78) break;
        }
        pathGeometry.setFromPoints(points);
      }
    }
    const focusAmount = Math.max(
      0,
      (1 - focus.timeScale) / (1 - focus.config.slowMotionSpeed),
    );
    ball.material.emissive.setHex(0x75aab9);
    ball.material.emissiveIntensity = 0.1 + focusAmount * 0.18;
    ball.scale.setScalar(1 + focusAmount * 0.1);
    const inCourt = state.view === "court";
    const activeCamera = inCourt ? court.camera : camera;
    activeCamera.updateMatrixWorld();
    const screen = aimRing.position.clone().project(activeCamera);
    focusHUD.update(
      focus,
      input.active,
      (screen.x * 0.5 + 0.5) * innerWidth,
      (-screen.y * 0.5 + 0.5) * innerHeight,
      focus.state === "READY" && match.earlyFocusEligibility(frame),
      state.timingUIStyle !== "circles",
    );
    const events = match.drainEvents();
    audio.playEvents(events);
    if (match.phase === "match" && input.active) input.pause();
    experience.update(match, events, input.active);
    if (
      ["point", "game", "match", "ready"].includes(match.phase) &&
      stroke.charging
    ) {
      stroke.cancel();
      frame.stroke = null;
    }
    state.score = [...match.score];
    hud.updateMatch(match);
    const timingIncoming =
      match.phase === "rally" && match.lastHitter === 1 && match.velocity.z > 0;
    const timingContext = timingIncoming ? match.assessment(0, frame) : null;
    const releaseCue = timingIncoming
      ? match.releaseIn(frame, stroke.startupAt(match.inputClock))
      : null;
    if (
      timingIncoming &&
      timingContext &&
      !focus.aiming &&
      realTime - targetPreviewClock >= TARGET_TIMING_CONFIG.previewInterval
    ) {
      targetPreviewClock = realTime;
      const previewStroke = resolveContactStroke(
        applySpin(
          {
            id: -1,
            releasedAt: match.inputClock,
            power: stroke.power(match.inputClock),
            spin: stroke.getSpin(),
            overcharge: stroke.overcharge(match.inputClock),
            aim: currentAim(),
            recipe: stroke.charging ? stroke.recipe : stroke.selection,
            charge: stroke.chargeLevel(match.inputClock),
            preparedFor: frame.preparedFor ?? 0,
            kind: stroke.charging ? "power" : "quick",
            sideSpin: controller.brush,
          },
          spinInput,
        ),
        timingContext,
        0,
      );
      estimatedTargetLanding = predictLanding(
        strokeFlight(timingContext.point, previewStroke, 0, timingContext.spin),
      );
    }
    if (!timingIncoming) estimatedTargetLanding = null;
    const estimatedScreen = estimatedTargetLanding
      ? new THREE.Vector3(
          estimatedTargetLanding.x,
          0.764,
          estimatedTargetLanding.z,
        ).project(activeCamera)
      : null;
    const ballScreen = ball.position.clone().project(activeCamera);
    const predictedContact = match.plannedPlayerContact();
    const contactScreen = predictedContact
      ? new THREE.Vector3(
          predictedContact.x,
          predictedContact.y,
          predictedContact.z,
        ).project(activeCamera)
      : null;
    const toScreen = (point: THREE.Vector3) => ({
      x: (point.x * 0.5 + 0.5) * innerWidth,
      y: (-point.y * 0.5 + 0.5) * innerHeight,
      visible:
        point.z > -1 &&
        point.z < 1 &&
        Math.abs(point.x) < 1.1 &&
        Math.abs(point.y) < 1.1,
    });
    const rawTimingAnchor = timingIndicatorAnchor(
      state.timingIndicatorMode,
      toScreen(ballScreen),
      contactScreen ? toScreen(contactScreen) : null,
      innerWidth,
      innerHeight,
    );
    const indicatorScale = timingIndicatorScale(
      innerHeight,
      state.timingIndicatorSize,
    );
    const timingAnchor =
      state.timingIndicatorMode === "contact"
        ? visibleContactIndicator(
            rawTimingAnchor,
            innerWidth,
            innerHeight,
            indicatorScale,
          )
        : rawTimingAnchor;
    const feedbackPoint =
      match.feedback?.position ?? match.contact?.position ?? match.position;
    const feedbackScreen = new THREE.Vector3(
      feedbackPoint.x,
      feedbackPoint.y,
      feedbackPoint.z,
    ).project(activeCamera);
    const aimScreen = toScreen(screen);
    const spinBase = ["ready", "point", "toss"].includes(match.phase)
      ? "topspin"
      : stroke.getSpin();
    spinIndicator.update(
      spinInput,
      hud.bindings,
      spinBase,
      aimScreen.x,
      aimScreen.y,
      state.timingUIStyle === "integrated" ? 48 * indicatorScale + 16 : 22,
      input.active &&
        aimScreen.visible &&
        state.showTarget &&
        !["game", "match"].includes(match.phase),
    );
    targetTimingHUD.update(match, timingContext, releaseCue, focus, state, {
      charging: stroke.charging,
      charge: stroke.chargeLevel(match.inputClock),
      active: input.active,
      realTime,
      x: (screen.x * 0.5 + 0.5) * innerWidth,
      y: (-screen.y * 0.5 + 0.5) * innerHeight,
      visible: toScreen(screen).visible,
      scale: (indicatorScale * TARGET_TIMING_CONFIG.diameter) / 120,
      estimated: estimatedScreen ? toScreen(estimatedScreen) : null,
    });
    strokeHUD.update(match, stroke, frame, {
      focus: focus.aiming,
      realTime,
      x: timingAnchor.x,
      y: timingAnchor.y,
      visible: timingAnchor.visible,
      indicatorScale,
      indicatorMode: state.timingIndicatorMode,
      comparison: state.timingUIStyle === "circles",
      assessment: timingContext,
      releaseCue,
      contactTarget:
        state.timingIndicatorMode === "contact" ? rawTimingAnchor : null,
      feedbackX:
        state.timingIndicatorMode === "fixed"
          ? innerWidth / 2
          : THREE.MathUtils.clamp(
              (feedbackScreen.x * 0.5 + 0.5) * innerWidth,
              80,
              innerWidth - 80,
            ),
      feedbackY:
        state.timingIndicatorMode === "fixed"
          ? innerHeight / 2
          : THREE.MathUtils.clamp(
              (-feedbackScreen.y * 0.5 + 0.5) * innerHeight,
              80,
              innerHeight - 170,
            ),
      active: input.active,
      movement: state.movementMode,
    });
    training.update(
      match,
      match.time,
      lastFps,
      paddleDistance,
      animationState,
      {
        selected: frame.selected ?? "topspin",
        focus: focus.armed ? "ARMED" : focus.state,
        releaseCue,
        predictedContactTime:
          releaseCue === null
            ? null
            : match.inputClock +
              releaseCue +
              stroke.startupAt(match.inputClock),
        target: { x: targetPosition.x, z: targetPosition.z },
        estimatedLanding: estimatedTargetLanding,
        timingStyle: state.timingUIStyle,
        lastInputError: targetTimingHUD.latestReleaseError,
        assessment:
          match.phase === "rally" && match.lastHitter === 1
            ? match.assessment(0, frame)
            : match.lastAssessment[0],
      },
    );
    if (contact) seenRenderContact = contact.at;
    court.canvas.hidden = !inCourt;
    if (inCourt)
      court.draw({
        player,
        opponent,
        ball: ball.position,
        ballVisible: ball.visible,
        aim: aimRing,
        bounce: predictionRing,
        path: pathLine,
        realTime,
        reducedMotion: state.reducedMotion,
        ballSpin: match.spin,
      });
    else {
      prepare3D();
      renderer?.render(scene, camera);
    }
    renderedOnce = true;
    frameCount++;
    if (now - fpsStart > 600) {
      lastFps = Math.round((frameCount * 1000) / (now - fpsStart));
      hud.setFps(lastFps);
      frameCount = 0;
      fpsStart = now;
    }
    requestAnimationFrame(tick);
  }
  document.addEventListener("visibilitychange", () => {
    previous = performance.now();
    if (document.hidden && input.active) {
      if (input.locked) document.exitPointerLock();
      else input.pause();
    }
  });
  surface.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    input.pause();
    if (document.pointerLockElement) document.exitPointerLock();
    hud.showError(
      "Graphics context interrupted. Reload to return to the match.",
    );
  });
  hud.updateMatch(match);
  requestAnimationFrame(tick);
} catch (error) {
  console.error(error);
  hud.showError(
    "The match could not start. Use a desktop browser with WebGL enabled, then reload.",
  );
}
