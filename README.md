# isopong

2D and 3D browser ping pong game

# RALLY 1.8.2

A browser table tennis game with first-person and fixed 2D court views built with Three.js, TypeScript and Vite. The blue arena, ghost athletes and red paddle are procedural. Play against the CPU or use reproducible practice feeds.

## First-person performance and grip in 1.8.2

Rigid hand and body surfaces are batched per animated bone: each athlete uses 34 mesh submissions including the translucent depth prepass, down from 130. The fixed-length rig, contact alignment, foot plants and ghost shading remain. The ready-view comparison used about 40% fewer total draw calls (267 to 160); this is a rendering workload reduction, not a promise of the same FPS on every device.

The shared solo/online 3D renderer starts at a maximum 1.5 pixel ratio and gradually reduces resolution during sustained slow frames, with delayed recovery and separate High/Balanced caps. Physics still runs at its existing fixed timestep. A shakehand grip now wraps three fingers around the handle, extends the index along the back of the blade and rests the thumb on the opposite face. Controlled wrist rotation replaces excessive rollover, and the ready/recovery hand is visible above the command strip.

For local development, `?profile=1` exposes draw calls, triangles, median/p95 frame intervals and current pixel ratio in the WebGL canvas's `data-frame-stats` attribute. This instrumentation is removed from production builds. The local practice sample ran around 16.7 ms per frame; device-specific performance still varies.

## Professional motion and flight in 1.8.0

Distinct compact strokes, hip-to-shoulder sequencing, movement-driven footwork, low receiving stances and corrected rubber/ball contact replace generic swings. Ball flight now uses drag derived from ball dimensions/mass and an energy-bounded spin/friction bounce. Perfect shots still land on the selected target. See [the reference and validation notes](docs/pro-motion-and-flight.md).

## Anonymous multiplayer in 1.7.0

`/party?quick=1` pairs the next two connected humans in the shared server's public queue. Private invitations never enter that queue. Both players explicitly ready up; no CPU substitution or invented online counts are used. Searches expire after two minutes and cancel/disconnect removes waiting seats. Public matches retain server-authoritative physics, seat-token reconnect, rematches and capacity/message limits. Public rooms cannot be joined by guessing an invite code. This is an unranked queue on the current server, without skill or regional matchmaking.

## Player experience in 1.7.0

The lobby now links to working play, learning, controls and local progress. Choose CPU difficulty and view before launching. `?learn=1` opens guided practice with automatic footwork; `?practice=1` opens the existing feeder. Guidance observes contacts without modifying physics or timing. Completed CPU matches show a replay/share summary; Enter also starts a rematch.

Personal best, a local-calendar daily eight-return goal, and the last 20 finished solo/private/public matches are stored in `isopong.progress.v1`. This is device-local progress, not a verified ladder or account. No names, invite codes or seat tokens are included. Blocked storage does not prevent play. Private joining accepts a code or same-site invite link; a visible, selectable invite link remains available if clipboard access fails. Match results can be shared without exposing a private room link.

Validation includes storage recovery, daily rollover, deduplication, bounded history, private-data stripping, and invite URL validation alongside the existing physics, CPU, timing and two-client private-match suites.

## Contact feel in 1.6.2

Dry blade and rubber contact, hollow table bounces and a soft net rustle replace musical hit and score cues. Sound follows shot pace and contact position, with a restrained court response and the existing Focus filter. Decorative paddle/ball trails, contact bursts and the hit camera kick are removed in solo and private matches; stroke animation, footwork, ball shadows and timing cues remain. Timing, physics and shot quality are unchanged.

## Run

`npm install`, then `npm run dev`. `npm test` runs the physics/gameplay suite; `npm run build` checks TypeScript and builds `dist`.

## Private 1v1 alpha

Open `/party`, choose **Challenge a friend**, and send the link or six-character code. Both players choose **Ready to play**. Each can select their own camera and use their saved shot bindings. A refreshed tab has 30 seconds to reclaim its seat and replay the interrupted point. Each seat gets one interruption per match. A valid seat token can reclaim a half-open socket immediately; the replaced socket cannot submit inputs or disconnect its replacement. Leave table is available in match options, and finished matches offer New table.

For local development, run `npm run party:server` and `npm run dev` in separate terminals. The Vite proxy forwards the private WebSocket to port 3031. The Vercel deployment uses `POST /api/party` to locate or start a regional Node worker on Vercel Sandbox. The worker owns all private rooms in memory, advances the shared match at 240 Hz and sends snapshots at about 30 Hz. A 105 ms input buffer and short server-generated trajectories align release cues across ordinary network delays. The header reports measured RTT and flags unstable or stalled updates. A watchdog begins reconnecting after eight seconds without updates, without waiting for a dead socket’s close handshake. The paused-table screen shows the real reconnect countdown. Connection attempts time out rather than leaving the invitation stuck. Failed invitations return to the join form, and refresh/drop recovery retries the seat reservation. The alpha worker has a 45-minute session limit. A worker restart voids unfinished tables. To disable the bootstrap, deploy with `ISOPONG_PRIVATE_ALPHA=off`.

## Controls

| Input | Action |
| --- | --- |
| Space between points | One-press serve |
| Space during a rally | Topspin |
| E / Q / C / B / X | Smash / chop / drop / block / lob |
| Hold any shot key, release | Prepare, charge, then strike |
| LMB | Quick return; hold/release for charged selected stroke |
| RMB | Defensive chop |
| Mouse / arrow keys | Independent shot placement |
| Z after opponent contact | Arm Focus; then time a stroke normally |
| W / S / A / D | Topspin / backspin / leftspin / rightspin at release or serve. Combine vertical and horizontal inputs. |
| W / A / S / D | Forward / left / back / right in Manual or Assisted, with the same directions adding spin |
| P / N / R | Practice switch / new match or practice reset / reset view |
| Esc / H / F3 | Pause / settings and help / diagnostics |
| M / F | Sound / actual FPS |

Settings has Match, Keybinds and Target tabs. Camera, control bindings and display preferences save on this device. The target shows the held spin keys and intended direction. Opposing inputs cancel per axis, and releasing all spin keys restores the selected stroke’s normal spin.

The six on-screen shot buttons also support hold/release. Automatic forehand/backhand selection remains active. Snake is removed. Short-ball topspin becomes a flick; topspin against incoming topspin becomes a counterloop. Short chop becomes a push, and a well-prepared balanced block can become a punch block. These are contextual variations, not additional keys.

## Timing and physical shot quality

The default is **Integrated target reticle (Option A)**, which places an aim icon, timing ring and contextual green GOOD release zone together on the opponent's table. Release as the white marker enters green. Keybinds can be reassigned or restored from Settings → Keybinds, or Controls & target on a private table. Assigning an occupied key swaps assignments. The previous stock I/J/K/L/M + U profile migrates back to E/Q/C/B/X + M while preserving deliberate custom overrides.

Target icon choices are crosshair, dot, diamond and open ring, independent of the timing style. Size is adjustable from 50–200%. Icon and size preferences are shared between solo and private play. Private games use the Option A display, with the green zone supplied by the authoritative contact assessment. Shot-button fill shows charge separately. Existing explicit solo timing-style preferences are preserved.

The curved target-rooted meter remains selectable. Hold a shot key to expand its tapered curve upward; white fill tracks the optimal-release countdown. Release with the fill edge in green near the cap for PERFECT timing. Green now visualizes the actual contextual PERFECT tolerance, not the broader GOOD tolerance used by Option A. The monotonic presentation mapping makes that real window legible near the cap without changing its duration. Block usually has a larger zone than smash; pressure, balance, recovery and shot compatibility retain their existing effect. The marker can pass above the cap and turn warm when late, so a saturated fill cannot falsely look like a valid green release.

The exact release position freezes briefly (0.26 real seconds), with restrained target/meter feedback labeled TIMING, then the curve collapses back to the precise target. Cancel also collapses it. Charge is a separate compact gold gauge below the target; the main white fill is never charge. Perfect timing does not guarantee placement or a point. The gold modeled-landing estimate remains a well-timed-current-contact estimate refreshed every80ms, not certainty.

Both direct-above and side-attached placements were exercised in CPU rallies. The default side variant uses a thin root connection and a64px reference offset to the right (-6px vertically) to reduce central opponent obstruction. The curve is200px high at1080p and scales in screen space, independent of target distance. Settings offers the Option A ring (default), Curved, Adjacent meter, and Previous approach circles; size50–200%, opacity35–100%, fine horizontal/vertical offsets, direct/side placement and crosshair/dot/diamond/open-ring icons. Comparison circles retain their three position modes and90/270px hit/initialapproach diameters at1080p.

During Focus the same target and curve remain in place. Mint fill shows remaining real-time aiming duration with a click/countdown label; timing has already been evaluated, so Focus does not introduce a second release requirement. Reduced motion makes expansion/collapse immediate. All physics, contact tolerances, six-shot balance, footwork and Focus availability remain unchanged.

A ball-defined contact deadline is latched for each incoming flight, independent of footwork. HUD and input grading share this forecast, recipe startup, high-resolution input timestamp and contextual tolerance. Moving the player cannot move that deadline. Incoming pace, spin and bounce determine arrival time. Very early releases outside the recipe window miss rather than waiting half a second for automatic contact.

Timing and physical quality are separate. A perfect release can still be a weak or compromised return when stretched, recovering, moving away, facing heavy spin or selecting an unsuitable stroke. No random shot-quality penalty is added to player strokes. CPU execution timing includes seeded, level-dependent mistakes. A shared evaluator considers incoming velocity/spin/bounce, contact height, preparation, displacement, body momentum, balance, recovery and recipe compatibility. It limits power and spin transfer and introduces deterministic directional/depth effects. It serves both player and CPU.

Base good windows are topspin 55ms, smash 35ms, chop 75ms, drop 45ms, block 95ms and lob 80ms, adjusted by physical context. Smash needs preparation and a high attacking ball; a rushed low smash loses force. Drop loses control against pace or from deep contact. A proper short drop can beat a deep opponent while a ready opponent can return it. Block redirects pace with minimal startup; chop/push control short backspin; lob buys recovery time.

## Footwork and animation

Assisted is the default. Settings also offers Assisted and Manual. Player and CPU use bounded reaction, acceleration, deceleration, directional speeds, direction changes, arm reach and stroke recovery. Forecasts integrate observable trajectory, Magnus spin and table bounces, never hidden opponent inputs. Bodies approach feasible contact positions and recover toward a tactical ready position; momentum persists across strokes. Fast angles and abrupt short/deep changes can still win.

Procedural shuffles, lunges, backward steps, torso rotation and weight transfer follow simulation movement. Each stroke and contextual variation has a distinct preparation, accelerating contact and follow-through. Arms retain fixed IK bone lengths. Paddle arrival and visible ball reversal share the contact frame. The resting paddle sits lower; camera tracking is bounded without head bob.

## Focus Shot

Z arms Focus shortly after the opponent hits. Arming does not slow the rally or spend a use. Prepare and release a charged stroke within its contact window while physically able to reach the ball. Ordinary uncharged returns never activate Focus. Bad timing stays an ordinary attempt and does not spend the ability.

A valid activation reserves one contact, smoothly slows the whole simulation toward 15%, and opens up to 1.2 real seconds of responsive mouse/arrow aiming. Click to confirm early or wait for timeout. The restrained vignette, brighter ball, landing/countdown ring, projected flight, small indicator and filtered audio identify Focus. Confirmation preserves the actual stroke's timing, spin, power and balance; it does not manufacture a perfect return or guaranteed winner. The CPU can return it.

`src/game/focus.ts` owns READY, CHARGING, ACTIVATING, AIMING, EXECUTING, RECOVERY and UNAVAILABLE. Physics remains at 240Hz with unchanged constants; scaled simulation accumulation slows ball, bodies and animations together. Input, UI, aim and countdown run on real time. A global precontact barrier can hold the whole simulation at reserved contact until confirmation. Rally/activation IDs prevent repeated contacts or stale commands. Availability is an injected policy with one use per player per rally initially. The offline CPU does not currently trigger its own Focus. Private matches use a single server clock with Focus disabled.

## Physics, CPU and feedback

Flight integrates gravity, aerodynamic drag, top/back/side Magnus spin and spin decay. Swept table/edge/paddle/net collision checks handle fast travel. Bounces transfer spin and lose energy; net/tape deflections and serve lets remain physical. Launch solving uses the live integration to find a plausible route toward placement; contact conditions modify it deterministically. The physical ball radius is unchanged.

The CPU chooses strokes from observable ball/body conditions and uses the same contact evaluator, reach and movement constraints. Difficulty affects bounded speed, reaction, decision quality and seeded timing. Rally state retains recovery and momentum, with no after-hit reset to an ideal position.

Short velocity trails, contrast and soft shadows help track the ball. Stroke-specific synthesized impact/friction sounds and a Focus transition/contact cue follow actual events. Contact motion feedback is bounded and respects reduced motion.

## Practice and balancing

The Training disclosure is closed by default. It exposes CPU rally, slow neutral, fast topspin, heavy backspin, short, high weak, wide-angle, deep and alternating short/deep feeds, plus spin intensity, pace, 50% slow motion, bounce/path guides and contact/timing statistics. Reset restores the seed. F3 shows the exact predicted contact deadline and optimal release countdown, the last actual input error, contextual green-window width/reasons (PERFECT milliseconds and curve percentage in Curved mode), current aim target and modeled landing, plus actual velocity/spin, forecast and actual landing, timing error/tolerances, contact preparation/compatibility, movement/balance/recovery, effective power, miss reason, measured paddle distance, animation phase, Focus state, FPS and fixed simulation rate.

`src/game/balance.ts` centralizes shot startup/tolerance/recovery/power/spin, incoming-pressure and momentum effects, Focus uses/minimum charge/timing/slow speed/aim duration/multipliers/transitions, movement constraints, CPU profiles and feed recipes. Initial values include ready depth 2.6m, arm contact allowance 0.735m, movement acceleration 13m/s², lateral 3.1m/s, forward 2.65m/s and backward 2.35m/s; Focus power/spin multipliers 1.06/1.08 and recovery 0.45s. These are prototype balance values, not validated competitive tuning.

## Validation and limits

113 automated tests cover force integration, collisions, launch solving, scoring/deuce/serve/matches, input ownership/repeats and six-key charging, contextual shot selection and limits, persistent movement/recovery, fixed IK, high-resolution timing across 30/60/120/144Hz, reproducible feeds, short-drop positioning, and full CPU Focus rallies with early confirmation and timeout. Browser checks cover charged timed returns, armed Focus/CPU return, short-ball chop, settings/movement modes, curved/direct/side and comparison modes, mouse/arrow target motion, idle/expanded/collapsing states, size/opacity/offset controls, charge separation, frozen release/perfect feedback, curved Focus, 1080p/default/narrow HUD and an empty error console.

This is a desktop mouse/keyboard prototype. Narrow layouts scroll the single shot strip; touch gameplay is not a supported control scheme. Public matchmaking, networked Focus, earned Focus meters, recorded assets and progression are not implemented. Longer human playtests are still needed for timing difficulty, CPU difficulty, reach/recovery balance and repeated smash/drop tactics.

## Source map

- `src/game/match.ts`: fixed-step rally, contact scheduling, CPU and scoring.
- `src/game/contact-evaluation.ts`: shared physical contact and timing assessment.
- `src/game/ball-physics.ts`: aerodynamic integration, collision, forecasting and launch solving.
- `src/game/focus.ts`: independent Focus state machine and authority commands.
- `src/game/balance.ts`: central tuning and deterministic feed recipes.
- `src/game/stroke.ts`, `timing.ts`: charge/release commands and input-clock timing.
- `src/player/controller.ts`, `footwork.ts`: positioning, bounded motors and stable camera.
- `src/characters/animation.ts`, `src/game/stroke-motion.ts`: fixed IK and procedural strokes.
- `src/ui/curved-timing-model.ts`: tapered reference geometry and display-only PERFECT-window mapping.
- `src/ui/target-timing-model.ts`, `target-timing-hud.ts`: target instrument, comparison sweep, expansion/collapse, release feedback and unified Focus.
- `src/ui/stroke-hud.ts`, `timing-indicator.ts`, `focus-hud.ts`, `training.ts`: command strip, comparison circles, Focus and optional instruments.

Curved-meter browser testing produced PERFECT returns (-11 to -15ms), CPU responses, successful Focus activation/timeout and a sampled60FPS counter. The idle view is cleaner than the persistent ring and the side placement leaves more central opponent detail visible in the sampled shots. Sustained human preference over the alternatives remains a playtest question. Large custom sizes/offsets can cover more of the playfield.

## Multiplayer validation

`npm test` includes real WebSocket clients against the same server factory used by the bundled worker: create/join/ready, third-seat rejection, serving, shared scoring, disconnect/rejoin and forfeiting. To exercise an existing **preview** worker, run `ISOPONG_TEST_SOCKET=wss://<preview-worker>/play node --experimental-strip-types --test tests/private-socket.test.ts`. This creates a disposable test table. The separate deterministic duel tests cover mirrored releases at 30/80/150 ms RTT and duplicate-input protection.

Use the existing Vercel project `iso-pong/rally-table-tennis` and its GitHub branch/PR previews; no second hosting project is required.

## Court rendering

Both solo and private matches share the upgraded court renderers. The 2D court has a closer framing, soft table grounding, a shaded table apron, jersey shading, a shaded ball and a short fading flight trail. The 3D arena has deterministic table/floor/rubber surface relief, aisle lights, softer fill lighting and image-based material lighting initialized only when 3D is first shown. No external image assets or postprocessing passes are required.

Private play now renders bounded, smoothed server-observed body movement and visible opponent preparation/charge. Ball spin, grounding shadows and flight trails use the authoritative snapshot. Reduced motion suppresses flight trails and extra effects while retaining the essential stroke animation. Physics and release-quality calculations are unchanged by the rendering updates.

Additional checks cover measured connection health, bounded visual body projection, slow-recipient backpressure, both players’ preparation/spin snapshots and real-socket half-open seat reclamation. Browser fault testing suspended the local room worker, verified watchdog-triggered recovery and resumed the same invitation after the worker returned. The existing Vercel preview still requires authentication for hosted runtime testing.

## CPU levels and shot flight

Choose Beginner, Club or Expert in Settings → Match. All three build rallies around topspin, with neutral choice weights of 55%, 60% and 65% respectively. The remaining neutral choices are chop, block and occasional lob. Declining a special-shot opportunity falls back to this full mix rather than forcing another topspin. Context takes precedence: high weak balls invite smashes, fast attacks invite blocks, short backspin invites pushes, a short controlled ball against a deep opponent invites a drop, and rushed deep defense can produce a lob. Choices use seeded probabilities and observable flight/body state, without rally-count scripts or hidden opponent inputs. A long trip to the ball is not treated as an emergency when there is time to recover.

Beginner reacts later (260ms), moves more slowly, uses softer strokes, aims nearer the center and attacks fewer opportunities. Scored matches include genuine one-shot timing lapses (22% base on Beginner, 6.5% Club, 1.2% Expert, increasing under pressure). A lapse misses physical contact and normal ball/scoring rules finish the point; it cannot retry the same ball. Cooperative Beginner practice remains a reliable topspin feeder without these execution lapses. Club adds placement and variety. Expert reacts sooner, places wider and attacks more appropriate balls; it retains the same bounded reach and can still concede winners. CPU behavior and flight profiles are centralized in `src/game/balance.ts`; the decision policy is in `src/game/cpu.ts`.

Each selectable shot now has its own flight profile: topspin is medium-paced with a low/medium arc and downward Magnus dip; block is a lower, slower redirect with modest incoming-pace transfer; chop is a controlled floating backspin return; drop is a soft short placement; lob has a high, slow flight with charge increasing lift; smash is a very fast, descending attack from a suitable high contact. Low, stretched or otherwise unsuitable contacts still limit execution through the shared contact evaluator. Gravity, drag, Magnus forces, table/net collision rules and player timing tolerances are retained. The trajectory solver still calibrates against the actual fixed-step flight physics.

Validation includes flight speed/apex/dip and perfect-landing sweeps across all six recipes, both sides, charge, placement and contact depth. CPU tests cover neutral distributions, contextual choices, 180 seeded incoming returns, 27 wide pressure patterns per level and multi-seed scored games with bounded footwork and deliberately imperfect player release times, including complete winnable Beginner matches.

Every game view displays a small bottom-right version watermark, including private 2D/3D play. The release version comes from `package.json`; the short build identifier comes from the Vercel deployment commit (or local Git commit). Keep release versions synchronized in the package and lockfile for every user-facing update; the header reads the same version.
