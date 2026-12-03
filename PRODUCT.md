# RALLY
<!-- impeccable:product-schema 1 -->
## Platform
web
## Stack
Three.js, TypeScript, Vite, custom GLSL; procedural geometry and synthesized audio.
## Users
Desktop mouse-and-keyboard players playing first-person table tennis against a local CPU.
## Product Purpose
A playable competitive table tennis prototype emphasizing stroke timing, tactical placement and physically limited automatic footwork.
## Capabilities and Constraints
Automatic movement defaults on; Assisted supports immediate WASD overrides, Manual gives full movement control. Shared observable-ball forecasts and bounded motor/reach/recovery rules constrain player and CPU. A ball-defined incoming contact deadline is independent of player movement; pace/spin/bounce and contextual recipe startup/tolerance determine release timing. Hold/release Space/E/Q/C/B/X selects topspin/smash/chop/drop/block/lob; LMB permits quick or charged selected returns, RMB defends, Space between points serves once. Forehand/backhand, flick/counterloop/push/punch-block variations are contextual. Snake and separate push/flick/counterloop controls are removed.

The optional curved target-rooted meter follows the user's sports-meter reference. A precise crosshair/dot marks landing aim; idle shows only that target. Holding any shot expands a tapered white-fill curve upward; green near its cap maps the existing contextual PERFECT tolerance, with no green for unreachable contact. Release freezes its actual position briefly, gives TIMING feedback and collapses; cancel collapses too. A small gold base gauge is charge. The default side attachment reduces central obstruction; direct-above is selectable. Size50–200%, opacity35–100%, fine offsets and idle crosshair/dot are configurable. Option A ring (the default), adjacent meter and previous three-position approach circles remain alternatives. All use the same release model without changing physics, difficulty or shot quality.

Focus reuses the target/curve as a mint real-time aiming countdown after stroke timing is evaluated. The gold modeled landing dot/leader remains a well-timed-contact estimate refreshed80ms, not guaranteed placement. Diagnostics expose contact/release predictions, actual input error, PERFECT window width/curve percentage and physical reasons, reach, target and modeled landing.

Perfect timing is separate from physically achievable quality: incoming pace/spin, height, balance, momentum, reach, recovery and preparation modify output deterministically. Fixed-length IK supports varied stroke motions. The camera remains stable; actual contact synchronizes paddle arrival and ball reversal.

Z arms one Focus use per rally shortly after opponent contact. A valid timed charged release activates 15% simulation speed and up to 1.2 real seconds of responsive precision aiming; click or timeout confirms. Physical/timing quality remains in force. An independent state machine and global precontact barrier preserve fixed 240Hz physics, single contact and synchronized movement/animation. The CPU can return Focus but does not yet activate its own Focus. Private two-human matches use real-time play with Focus disabled.

Full matches use 11 points, deuce and best of three, with three CPU difficulties. CPU tactical decisions and physical contacts use the shared assessment. Practice exposes opt-in reproducible spin/pace/placement feeds, rally/contact/timing statistics and optional trajectory guides. F3 exposes real diagnostics; settings include movement, assistance, sound, quality and reduced motion. Flight includes gravity, drag, Magnus spin/decay and swept table/edge/paddle/net collisions. Solo gameplay state is local; private-match authority resides in the room worker’s memory. Narrow layouts are previews, not touch gameplay.
## Brand Commitments
RALLY. The user's references govern a blue/navy arena, luminous ghost athletes, first-person arms, red paddle, compact real-score HUD, six-tile bottom command strip, ball-centered timing and restrained green Focus feedback. No fabricated latency.
## Evidence on Hand
Existing playable procedural arena; explicit detailed tactical/gameplay/HUD brief and supplied 4:09 PM screenshot. Automated physics/gameplay tests and browser captures under .impeccable/review. Competitive tuning remains subject to human playtesting.

Private 1v1 tables share device keybinds and target icon/size preferences with solo play. Controls & target exposes the same conflict-swapping key editor. Four target icons (crosshair, dot, diamond, open ring) remain selectable independently of timing mode. Private games render Option A timing from the authoritative contact assessment, with separate shot-button charge fill. Existing explicit solo timing preferences remain saved; new sessions default to Option A. Failed joins return to the entry form, socket handshakes time out, and interrupted bootstrap requests retry seat recovery.

Private-match continuity includes measured latency/unstable/stalled feedback, an eight-second update watchdog, immediate recovery independent of socket close handshakes, token-based half-open seat reclamation with old-socket isolation, bounded send queues, reconnect countdowns and explicit leave/new-table actions. Server snapshots expose each player’s observable stroke preparation and ball spin for consistent animation. Shared 2D/3D renderers add court/material depth and restrained flight readability; reduced motion suppresses extra trails while retaining contact animation.

CPU levels remain Beginner, Club and Expert, with mostly-topspin human profiles rather than scripted modulo-rally shot choices. Neutral topspin weights are 55/60/65%; contextual opportunity, incoming pressure, short backspin and recovery determine special-shot variety. Level differences include reaction, bounded movement speed, charge, placement and attack frequency. Forecast displacement and unfinished recovery do not force emergency shots when enough time remains. Distinct shared flight profiles govern topspin, block, chop, drop, lob and smash; fixed-step forces/collisions and player release tolerances remain unchanged.

Beginner now uses softer match strokes, slower movement/reaction and seeded contact-timing lapses rather than returning every physically reachable ball. Opportunity declines retain the complete chop/block/lob mix instead of forcing topspin. Missed CPU attempts are latched once per flight and let normal physics decide the point. Beginner practice remains a cooperative feeder. Balance regression tests include imperfect player timing and completed Beginner wins, not just perfect-contact rally sustain.
