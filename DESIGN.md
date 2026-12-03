---
name: "RALLY"
description: "A restrained competitive arena with ghosted athletes and precise instrument-like controls."
colors:
  arena-blue: "#388dff"
  table-blue: "#103985"
  court-blue: "#102b5b"
  arena-floor: "#0e2345"
  ghost-body: "#3869ad"
  ghost-rim: "#c0ddff"
  paddle-red: "#ae1834"
  opponent-red: "#e3445f"
  stance-gold: "#e9bc68"
  page-background: "#080f1e"
  text: "#e6efff"
  muted: "#a3b4d0"
  panel: "rgba(6,14,28,.88)"
  line: "rgba(171,200,244,.22)"
  button-surface: "#cde0ff"
  button-text: "#0d1a32"
  focus: "#91c0ff"
  callout-surface: "#071122e8"
  callout-border: "#7196d055"
  callout-title: "#c9e1ff"
  callout-detail: "#afc6e8"
  callout-opponent: "#f5acb8"
  opponent-serve-border: "#f08096"
  opponent-serve-fill: "#ed617e"
  target-ring: "#9ac9eb"
  ball-trail: "#cce4ff"
  trail-topspin: "#74d7ef"
  trail-backspin: "#f2c484"
  trail-flat: "#d6e6ff"
  target-legal: "#a7ddce"
  target-risk: "#f2917d"
  stroke-surface: "#071122e8"
  stroke-border: "#789ac65c"
  ball-surface: "#f5f8ff"
  ball-pattern: "#6b91bd"
  ball-mark: "#527eaf"
  debug-surface: "#071122f5"
  instrument-text: "#d5e5fc"
  focus-text: "#d9fff1"
  focus-border: "#9fcfc699"
  focus-veil: "#02061185"
  score-surface: "#061326ee"
  score-blue: "#0c3868c9"
  score-red: "#4d203bd9"
  score-blue-accent: "#16b9f7"
  score-red-accent: "#d05270"
  command-surface: "#06152bef"
  command-border: "#4086b785"
  shot-surface: "#0b203980"
  shot-text: "#9fb8d3"
  shot-active: "#1047799e"
  shot-active-line: "#29bdf5"
  shot-active-text: "#e8faff"
  shot-charging: "#145385"
  shot-focus: "#bdeaff"
  hit-ring: "#f4fcff"
  approach-ring: "#46d8ff"
  shot-charge: "#ffd379"
  curved-track: "#0a203cc9"
  curved-outline: "#c5e7f0"
  curved-fill: "#f3fbff"
  curved-perfect: "#81ee55"
  curved-perfect-outline: "#c7ffae"
  curved-late: "#ffc389"
  curved-focus: "#bdffe0"
  base-charge: "#ffd484"
  target-track: "#b9d9ef"
  target-outline: "#020b22"
  target-window: "#a4ff81"
  target-marker: "#f9fdff"
  target-crosshair: "#effcff"
  target-release: "#ffe2a4"
  landing-estimate-line: "#f3cd80"
  landing-estimate-dot: "#ffe3a5"
  contact-perfect: "#b7ff9e"
  contact-miss: "#ffd0a9"
  focus-ready: "#a7ebc1"
  focus-armed: "#d7fcb7"
  focus-badge-surface: "#08182aeb"
typography:
  display:
    fontFamily: "Inter, Arial, Helvetica, sans-serif"
    fontSize: "23px"
    fontWeight: 900
    letterSpacing: "-.025em"
  score:
    fontFamily: "Inter, Arial, Helvetica, sans-serif"
    fontSize: "35px"
    fontWeight: 650
    lineHeight: 1
  title:
    fontFamily: "Inter, Arial, Helvetica, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    letterSpacing: "-.01em"
  body:
    fontFamily: "Inter, Arial, Helvetica, sans-serif"
    fontSize: "11px"
  label:
    fontFamily: "Inter, Arial, Helvetica, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    letterSpacing: ".12em"
  point-title:
    fontFamily: "Inter, Arial, Helvetica, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    letterSpacing: ".07em"
  diagnostic:
    fontFamily: "ui-monospace, SFMono-Regular, monospace"
    fontSize: "10px"
    lineHeight: 1.5
  target-timing-feedback:
    fontFamily: "Inter, Arial, Helvetica, sans-serif"
    fontSize: "clamp(18px, 2.1vh, 26px)"
    fontWeight: 850
    lineHeight: 1.15
  point-detail:
    fontFamily: "Inter, Arial, Helvetica, sans-serif"
    fontSize: "12px"
  shot-label:
    fontFamily: "Inter, Arial, Helvetica, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: ".015em"
  contact-grade:
    fontFamily: "Inter, Arial, Helvetica, sans-serif"
    fontSize: "clamp(26px, 3.1vh, 38px)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: ".025em"
rounded:
  control: "4px"
  utility: "5px"
  key-group: "6px"
  panel: "8px"
  callout: "7px"
  scoreboard: "10px"
  command-strip: "12px"
  shot-action: "7px"
spacing:
  key-gap: "4px"
  compact: "8px"
  control-gap: "14px"
  panel: "22px"
  scoreboard-gap: "24px"
  viewport-inset: "30px"
components:
  button-primary:
    backgroundColor: "{colors.button-surface}"
    textColor: "{colors.button-text}"
    rounded: "{rounded.control}"
    padding: "12px 13px"
  button-primary-hover:
    backgroundColor: "#fff"
  button-utility:
    textColor: "#b0c3e0"
    rounded: "{rounded.utility}"
    padding: "5px"
    width: "28px"
    height: "28px"
  button-reset:
    backgroundColor: "#183456"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "10px"
    width: "100%"
  entry-panel:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.panel}"
    padding: "18px 22px 13px"
  select-quality:
    backgroundColor: "#10233c"
    textColor: "#d4e3fa"
    rounded: "{rounded.control}"
    padding: "8px"
    width: "100%"
  scoreboard:
    backgroundColor: "{colors.score-surface}"
    rounded: "{rounded.scoreboard}"
    padding: "0"
    width: "410px"
    height: "58px"
  point-callout:
    backgroundColor: "{colors.callout-surface}"
    textColor: "{colors.callout-title}"
    rounded: "{rounded.callout}"
    padding: "17px 26px"
  shot-action:
    backgroundColor: "{colors.shot-surface}"
    textColor: "{colors.shot-text}"
    rounded: "{rounded.shot-action}"
    padding: "3px 5px"
  shot-action-active:
    backgroundColor: "{colors.shot-active}"
    textColor: "{colors.shot-active-text}"
    rounded: "{rounded.shot-action}"
  mode-button:
    backgroundColor: "#183456"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "6px 10px"
  training-panel:
    backgroundColor: "{colors.stroke-surface}"
    textColor: "{colors.instrument-text}"
    rounded: "{rounded.panel}"
    padding: "14px"
    width: "232px"
  debug-panel:
    backgroundColor: "{colors.debug-surface}"
    textColor: "{colors.instrument-text}"
    typography: "{typography.diagnostic}"
    rounded: "{rounded.key-group}"
    padding: "12px 14px"
    width: "340px"
  focus-badge:
    backgroundColor: "{colors.focus-badge-surface}"
    textColor: "{colors.focus-text}"
    rounded: "{rounded.utility}"
    padding: "6px 12px"
  footwork-select:
    backgroundColor: "#10233c"
    textColor: "#d4e3fa"
    rounded: "{rounded.control}"
    padding: "8px"
    width: "100%"
  command-strip:
    backgroundColor: "{colors.command-surface}"
    rounded: "{rounded.command-strip}"
    padding: "7px 9px"
    width: "min(1080px, calc(100vw - 40px))"
    height: "80px"
  approach-ring:
    textColor: "{colors.approach-ring}"
    width: "320px"
    height: "320px"
  curved-meter:
    textColor: "{colors.curved-fill}"
    height: "200px"
  curved-base-charge:
    backgroundColor: "#4e452e"
    width: "28px"
    height: "3px"
  target-timing-reticle:
    textColor: "{colors.target-crosshair}"
    width: "140px"
    height: "140px"
  target-timing-feedback:
    backgroundColor: "#041329e8"
    rounded: "{rounded.utility}"
    padding: "5px 10px"
  timing-ui-select:
    backgroundColor: "#10233c"
    textColor: "#d4e3fa"
    rounded: "{rounded.control}"
    padding: "8px"
    width: "100%"
---


# Design System: RALLY

## Overview

RALLY uses the supplied reference’s blue arena, translucent athletes, red paddle, and compact competitive HUD as its durable visual identity. The interface reads like equipment around a playable space: cool, quiet, precise, and deliberately dense.

World geometry carries the visual weight. Interface panels use dark translucent surfaces, fine cool borders, small type, and selective highlights. Ghosted bodies remain spatially readable through lit contours rather than post-processing bloom.

**Key Characteristics:**

- Blue environment with a restrained red equipment accent.
- Luminous translucent athletes with coherent articulated silhouettes.
- Compact, high-contrast instrument typography.
- Small-radius panels with fine borders and soft structural shadows.

## Colors

The palette is cool and low-key, with pale blue-white information and limited warm signals. The frontmatter records source colors; scene material colors are lighting inputs, so rendered pixels vary with lighting, fog, and tone mapping.

### Primary

- **Arena Blue** marks interactive and environmental accents.
- **Table Blue** and **Court Blue** separate playing equipment from its environment.
- **Ghost Body** and **Ghost Rim** distinguish translucent mass from contour light.

### Secondary

- **Paddle Red** gives held equipment a clear material identity; **Opponent Red** distinguishes the opponent’s HUD marker. Opponent serve and point colors extend this warm signal to server ownership and point outcomes, with text identifying the state alongside color.

### Tertiary

- **Stance Gold** is reserved for the stance/status label.

### Neutral

- **Page Background** provides the fallback behind the canvas.
- **Text** and **Muted** separate primary information from supporting labels.
- **Panel** and **Line** are the reusable translucent surface and boundary colors.
- **Button Surface**, **Button Text**, and **Focus** make the primary action and keyboard location legible.
- **Callout Surface**, **Callout Border**, **Callout Title**, and **Callout Detail** provide a compact outcome layer.
- **Target Ring** and **Ball Trail** retain the established cool scene cues; actual trails distinguish top/back/flat spin. Placement and Focus guides remain separate from the recorded path.
- **Command Surface** and **Command Border** carry the horizontal strip. **Shot Surface**, active fill and cyan borders distinguish choice and preparation.
- **Curved Track**, **Curved Outline**, and **Curved Fill** define the default tapered release meter. **Curved Perfect** and its pale outline identify the contextual PERFECT segment; **Curved Late** marks overrun and **Curved Focus** identifies remaining precision-aim time. **Base Charge** is a separate compact gold gauge.
- **Target Track**, **Target Outline**, **Target Window**, and **Target Marker** retain the comparison fixed timing ring: cool track, dark separation, bright green release window, and white sweeping marker. **Target Crosshair** stays on the exact aim point. **Target Release** marks a historical release. **Hit Ring** and **Approach Ring** retain the white/cyan comparison circles. **Shot Charge** is a separate gold button gauge; the gold modeled-landing line/dot is an estimate, not a placement promise.
- **Focus Ready**, **Focus Armed**, **Focus Text** and **Focus Border** retain restrained green feedback; **Focus Veil** darkens the periphery.
- **Ball Surface**, **Ball Pattern**, and **Ball Mark** define the pale ball and its cool printed ellipse and R mark, making rotation visible.

**The Material Color Rule.** Preserve the distinction between CSS colors and scene material inputs; judge scene colors under the existing lighting pipeline.

## Typography

The interface retains its Inter-first system sans stack, with Arial and Helvetica fallbacks. No new web font is added. The italic RALLY slash wordmark pairs with a small italic product subtitle. Tabular score digits now lead the compact score instrument; shot labels use crisp bold uppercase text beneath small key labels and inline trajectory icons. Post-contact grades are brief, italic, heavier emphases. Optional diagnostics retain system monospace.

## Layout

The canvas fills the viewport. Edge-anchored overlays leave the live table clear. Surface composition stays in `.impeccable/surfaces/arena.md`; procedural geometry remains authoritative and no raster is shipped as arena art.

The centered score instrument is 410px × 58px at top 12px. The active-only command strip sits 16px above the bottom, capped at 1080px with an 80px height. It is one horizontal row: movement-mode indicator, six shot tiles, and Z Focus. Timing defaults to the table aim point, with brief release feedback attached to the same instrument. There is no top timing dock, permanent power meter, or expanded shot dashboard.

At 1100px, secondary brand/version/session text hides and the strip tightens. At 800px the score becomes 340px × 52px, the strip is 72px high, and movement/Focus labels collapse to icons. At 650px the score sits below the brand (top 52px, height 48px), while the strip stays one row at bottom 13px with a 70px height. Its six-shot area scrolls horizontally with snap alignment and 69px minimum tile widths; it does not wrap into a grid. Narrow layouts are desktop-control previews, not touch gameplay.

Training is an opt-in scrolling panel on the left, starting at top 95px with a 232px width. Diagnostics are opt-in on the right, top 94px and 340px wide. At narrow widths both fit within the viewport above the strip; Training is 218px wide at top 112px, and Settings starts at top 105px with its own scrolling height. The narrow Training utility button hides, while practice and help remain available through the existing controls.

Spatial dimensions remain grounded in meters: table width 1.525, length 2.74, height 0.76, thickness 0.045, net height 0.1525; eye height 1.52. Preserve scale consistency between body, equipment and viewpoint.

## Elevation & Depth

Depth comes from the 3D scene first: soft contact shadows, cool directional and ambient lighting, atmosphere, and material roughness. The current renderer uses sRGB output, ACES filmic tone mapping, and exposure 1.08. HUD depth is structural: dark tonal layers, fine borders, and a restrained shadow vocabulary recorded in the sidecar.

The athlete shader is transparent, front-sided, and does not write depth. Rim light responds to view angle, with a broad exponent of 2.2 and narrow edge exponent of 7; opacity increases from 0.48 toward 0.92 at the rim. Maintain its luminous contour without adding bloom.

## Shapes

Dark translucent panels keep modest rounded corners and fine cool borders. The compact scoreboard is fully rounded; shot tiles have tighter corners inside the larger command-strip outline. The primary timing signature is a tapered upward ribbon rooted at an exact, compact aim crosshair. Its slight side attachment keeps the aim center clear; Focus reuses the curve rather than adding rings. Option A’s fixed ring, adjacent meter and previous approach circles remain comparison modes. Stroke silhouettes come from inline SVG paths, not icon packages or raster assets.

## Components

### Buttons and Fields

The pale entry action, quiet utility icons, dark reset action and native settings controls retain their established material language. The command tiles add cyan active/charging borders and an inset pale-blue keyboard focus outline. Disabled Focus uses a dimmed state with an ordinary cursor. Footwork retains the native Automatic/Assisted/Manual select, Automatic by default; sound, assistance, rendering quality and reduced motion remain explicit settings. H opens help through Settings.

### Scoreboard

A compact three-part real-score instrument combines blue YOU and red CPU side panels with a dark center for the current game/FINAL, best-of-three metadata, and three set-progress dots. The serve indicator follows the serving side. In Practice it reuses the same geometry for current RALLY and BEST. Accessible labels track actual values; no fabricated latency is displayed. Desktop digits are 35px, reducing to 29px at 800px and 28px at 650px.

### Command Strip

The strip is a low horizontal competitive instrument. Auto Move/Assisted/Manual identifies the current footwork mode at the left. The center has exactly six icon/key/label tiles: SPACE TOPSPIN, E SMASH, Q CHOP, C DROP, B BLOCK, and X LOB. Snake, separate push, flick and counterloop controls are removed; compatible variations occur contextually. Each tile has an inline trajectory SVG and supports keyboard or pointer hold/release. The selected action uses a cyan border and blue fill; preparation brightens it further. The uncharged strip dims slightly during rallies and returns to full opacity on hover or focus.

Holding a shot key prepares that stroke; releasing commits it once. LMB can make a quick or charged selected return; RMB defends. Space between points serves once. The strip does not display a permanent power readout. Contact timing, recipe startup, preparation, incoming pace/spin, height, balance, reach and recovery remain meaningful; a timing-perfect release does not guarantee perfect physical quality.

### Curved Target-Rooted Timing and Feedback

The curved release meter is the default. Idle aiming shows only the exact small crosshair, with a minimal-dot alternative in Settings. Holding a shot expands a tapered ribbon upward from that root, thin at its base and broad at the rounded cap. It is 200px high at 1080p/100%, independent of perspective. The default side attachment is 64px right and 6px up; Direct placement is available. Fine offsets move the meter without moving the exact aim reference.

White fill represents release timing, not charge. The monotonic display mapping is `p(error) = .86 + 4.5 × error / (1 + |error| / .26)`, with `error = -releaseIn`. The green near-cap segment maps the current assessment’s PERFECT endpoints through that same function, rather than the prior ring’s GOOD tolerance. Selected shot and physical pressure still come from the existing evaluator. Unreachable opportunities have no green segment. A late marker can travel beyond the cap and turns warm, preventing saturated fill from appearing falsely successful.

Expansion/collapse follows an exponential response at rate 28. Reduced motion snaps to the requested open/closed state. On release the evaluated meter position freezes for 0.26 real seconds, then collapses; feedback remains brief at 0.85 real seconds and explicitly labeled TIMING. Timing-perfect does not guarantee the resulting placement or physical shot quality.

Charge remains distinct: while charging in Curved mode, a compact 28px × 3px gold bar sits below the exact crosshair. Button charge is hidden only in this mode; comparison modes retain their approved button gauge. The white curve fill remains timing alone.

### Option A Ring Comparison

Integrated target timing remains available as a comparison. A transparent crosshair marks the exact intended table target; the surrounding fixed ring combines aiming and release timing in one instrument. Its nominal outer diameter is about 120px at 1080p (a 140-unit SVG canvas with 50-unit base and 58-unit accent radii). Screen-space scale is `clamp(viewportHeight / 1080, .55, 1.5)` multiplied by the 50–200% size setting; camera depth does not shrink it. The dark outline, pale track, green release arc and white sweeping marker remain restrained and readable against the blue table.

The marker angle is `-90 - releaseIn × 320°/s`. The green window extends `assessment.goodTolerance × 320°/s` to each side of the release point. Every view reads the same input-release clock and contextual assessment; there is no independent timing animation or speed setting. Unreachable opportunities show no green window. LIMITED CONTROL and OUT OF REACH reflect the contact assessment. Changing presentation does not widen tolerances or alter physical quality.

At release, the evaluated marker position and its contextual window freeze for 0.45 real seconds. Brief feedback lasts 0.85 real seconds and is explicitly labeled TIMING, with a signed offset in Practice. Its small dark backing and green/blue/warm grade colors distinguish release accuracy without guaranteeing the outgoing result. The crosshair and incoming contact assessment remain physically grounded.

In Option A and the other prior comparisons, preparation stays separate as a 4px gold progress bar at the bottom of the selected charging shot tile. The timing ring does not double as a power meter.

A small gold modeled-landing dot and dashed leader appear only when a visible well-timed estimate differs from the exact aim point by more than 7px. The estimate uses the existing physical contact resolver and launch model, including current shot preparation and context, refreshed at most every 80ms. It is labeled and treated as a model, not certainty; it hides during Focus precision aiming.

### Timing Comparisons and Settings

Settings offers Curved target-rooted meter (default), Integrated target reticle, Adjacent timing meter near target, and Previous approach circles. Curved-only native selectors choose Slightly right of target or Directly above target and Small crosshair or Minimal dot while idle. They disable outside Curved mode. Adjacent mode places a green-window meter beside the same exact aim crosshair, with marker and window mapped from the same release countdown. Focus restores the shared ring even when Adjacent is selected.

Previous circles retain three positions: ball-centered, predicted contact, and fixed viewport center. At 1080p/100%, their white hit diameter is 90px and initial cyan approach diameter 270px in a 320-unit SVG. Bright 4px white and 4.5px cyan strokes sit over 9px dark outlines; only two timing rings remain. Predicted-contact mode keeps the indicator in view above the command strip and connects it to the exact raw projected contact with a leader and dot when displaced. Comparison success feedback uses a restrained dark backplate and `clamp(26px, 3.1vh, 38px)` type, with the existing 18px narrow-width override.

Native controls expose size 50–200% (5% steps), opacity 35–100% (5% steps; default 95%), and horizontal/vertical timing-ring offsets from −40 to +40 (steps of 2). Offsets translate only the meter/ring; the exact aim crosshair remains fixed. The default curved side attachment adds its 64px/−6px offset before fine adjustment; the previous ring uses its dashed connector. The previous-circles position select is disabled outside comparison mode. These controls change display only.

### Focus Shot

The Z Focus tile is part of the strip. After an opponent hit, Z arms the one available use for that rally; ARMED means time your stroke, not immediate slow motion. Only a reachable, properly timed charged release with sufficient preparation activates precision aiming. The available/armed/active/used labels and disabled state communicate the transition.

Active Focus slows simulation/body/stroke motion to 15%, while placement and the up-to-1.2-second countdown remain real time. Click or timeout confirms placement. The original timing and physical-quality assessment remains in force, and contact still occurs once at the real contact point. The CPU may return the Focus shot; it does not currently activate its own Focus.

The effect stays restrained: the existing veil and strip availability remain. In Curved mode the same target-rooted ribbon becomes a mint remaining-time fill with the real-time Focus/countdown/click label; there is no stacked ring target. In Option A and Adjacent comparisons the shared ring retains its countdown. The separate old Focus badge and landing reticle hide in Curved, Integrated and Adjacent modes; Previous circles retains them for comparison. Aim remains exact, the gold modeled estimate hides, and no duplicate target competes with the unified ring. Click or timeout confirms without erasing timing or contact quality. No bloom, screen shake or particles are added.

### Practice, Diagnostics and Settings

P switches Match/Practice. Practice keeps current/best rally in the scoreboard and offers Training as an explicit opt-in instrument. Training adds reproducible incoming feeds, spin intensity, pace, 50% slow motion, bounce/path options and contact/perfect/timing statistics. It stays hidden until opened, rather than covering the default arena. F3 separately opens detailed real diagnostics: selected/contextual variation, incoming and outgoing velocity/spin, contact/reaction, preparation/recovery, compatibility/max force, timing tolerances, balance, weakening reasons, landing, paddle distance and simulation values. Timing diagnostics also expose the actual contact deadline, persistent input-release error until the next rally, contextual PERFECT-window milliseconds and curve percentage in Curved mode, reach, exact target, modeled landing and reasons for adjustment. Prior ring comparisons continue to report their GOOD window.

Training and diagnostics scroll within the viewport. Settings remain above both (z-index 30; Training 12; diagnostics 14). Diagnostics are pointer-transparent. The default arena stays clear when these instruments are closed.

### Arena Entry, Pause and Motion

Entry requests pointer lock and unlocks optional synthesized sound. Relative mouse movement or arrows place the shot independently of the stable first-person camera; fallback cursor motion adjusts the same placement. Escape, focus loss, hidden-document state and Settings pause actual simulation. Unfinished preparation clears on pause; explicit resume returns to the point. Motion and body animation use simulation time, while aim and Focus countdown use real time.

Fixed-length IK (0.325m upper arm, 0.30m forearm), bounded lean and shared physical motors keep both athletes connected to reachable contacts. Automatic footwork predicts observable flight, with bounded reaction/acceleration/recovery rather than teleportation. Contextual preparation and follow-through reflect the shot. Preserve the existing reduced idle motion and short synthesized paddle/table/net/outcome audio vocabulary; M mutes the master output.

## Do's and Don'ts

### Do:

- Do preserve the blue arena, translucent athlete, red paddle, and compact HUD identity.
- Do use the existing font stack, tabular score digits, and visible keyboard focus.
- Do keep camera and body motion restrained, frame-rate independent, and responsive to reduced-motion preferences.
- Do preserve desktop mouse-and-keyboard entry, pointer lock, and free-cursor aiming fallback.

### Don't:

- Don't turn the arena into a card grid or let HUD surfaces dominate the world.
- Don't add bloom to imitate the ghost shader’s luminous contours.
- Don't present narrow-screen reflow as a complete touch-control experience.
- Don't promote surface composition or product capabilities into universal visual rules; keep those in their dedicated briefs.

## Controls and private-table target updates

Default keys are Space/E/Q/C/B/X for topspin/smash/chop/drop/block/lob, Z Focus and M sound. Preserve custom assignments through stock-profile migration. Target icon selection (crosshair, dot, diamond, open ring) applies independently of the timing mode. New solo sessions use Option A; saved explicit display preferences remain valid.

Private-table Controls & target uses the existing olive/gold lobby surfaces, native selects and sliders, visible focus outlines and the shared conflict-swapping key editor. The on-court Option A ring stays at the projected aim point in either camera, reads the server contact tolerance and keeps gold charge fill on the shot buttons. It does not alter timing or physics.

## Court depth and multiplayer continuity

Keep the existing teal 2D court, illustrated athletes and blue 3D ghost arena. The 2D camera fits the full rally with slightly closer framing; a cached radial ground shadow, thin table bevel/apron, restrained jersey shading and shaded ball establish depth. Short flight trails fade within 65ms and are suppressed under reduced motion. Court and reticle projection share the same camera.

3D materials use small deterministic relief maps for sports flooring, tabletop and rubber. A low-intensity image-based room environment is created lazily on the first 3D view, while vertical aisle strips and soft fill expose arena structure. Preserve the matte table, luminous ghost silhouettes and red paddle; no bloom, blur or camera shake is added.

The private-table header adds measured RTT and restrained warm degraded-connection feedback. Match options expose Leave table; finished matches expose New table. Paused games show the server-clock reconnect countdown. Bound visual body projection to 80ms of observed velocity and smooth both athletes; essential stroke animations remain present under reduced motion. Preparation/charge and spin are server-observed, with no hidden opponent inputs exposed.
