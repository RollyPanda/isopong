# Stroke motion and ball flight — 1.8.0

## Reference and interpretation

The motion direction is inspired by professional technique, rather than presented as motion capture or an exact reproduction of Ma Long. The [Ma Long technique photo sequence](https://tabletennismatch.com/images/MaLong.pdf) emphasizes getting into position before accelerating, controlling the swing, leg drive, forearm closure and quick recovery. These principles inform the procedural profiles: hips lead shoulders and hand, the backhand is more compact, blocks and drops have little preparation, and offensive strokes finish with controlled recovery. No reference photographs or video assets are embedded in the game.

The [ITTF laws, sections 2.1 and 2.3](https://documents.ittf.sport/sites/default/files/public/2023-09/2023_ITTF_Statutes_tracked_changes_version2_2023-09-01_1.pdf) specify a 40 mm, 2.7 g ball and approximately 23 cm rebound from a 30 cm drop. The [flight and bounce study](https://orbit.dtu.dk/en/publications/flight-and-bounce-of-spinning-sports-balls/) support including aerodynamic drag and spin in flight/bounce models. The existing normalized spin controls and accessible shot pacing remain game parameters, not a claim of matching elite measured spin rates.

## Implementation

- A continuous-velocity stroke curve meets the physical contact at phase zero. Every path returns to ready. Separate profiles cover loops, drives, chops, blocks, punches, pushes, flicks, counterloops, drops, lobs, smashes and serves.
- Hip rotation precedes shoulder rotation; shoulder attachment points follow the torso. The arm IK keeps fixed bone lengths. Up to 8 cm of shoulder protraction supports normal reaching; low receives bend the stance with approximate planted-foot leg geometry. Large unreachable targets still clamp.
- Shuffle cadence follows travelled distance. The contact phase suppresses stepping, and stationary players do not perform idle shuffles or a decorative lateral sway. Head/camera position remains independent of stance animation.
- A shared grip-local contact offset includes rubber face depth and ball radius. Solo and online paddles use the same grip placement. The rendered ball rotates about the physical flight-relative spin axis.
- Drag is derived from ball radius/mass, air density 1.225 kg/m³ and a constant sphere drag coefficient of 0.47. Gravity, normalized-spin Magnus force, spin decay and the fixed 240 Hz timestep remain.
- Table restitution is 0.88. Coulomb-limited tangential friction transfers energy between horizontal translation and a thin-shell rotational inertia of 2/3 mR². Topspin can accelerate the rebound by spending rotational energy; backspin can check it. Vertical-axis sidespin continues curving in the air without a fabricated sideways impulse from the table.
- The same integrator and bounce model drive actual simulation, predictions, CPU decisions and shooting calibration. Perfect landing accuracy remains covered across shot types, powers, placements and contact depths. No extra aiming randomness or difficulty windows were introduced.
- Online contact leans are visual offsets, removed before body interpolation. Camera and aim use the underlying body position, so the pose cannot alter placement or accumulate movement drift.

## Validation

The regression suite includes actual seeded CPU rallies and private socket play, every shot's flight envelope and perfect landing, spin-energy bounds over many speeds/spins, the 30 cm drop reference, continuous stroke velocity, fixed-length rig contact, low-ball stance and movement-driven footwork. Physics-specific seeded replay values were intentionally updated. The defensive late-return and CPU pressure fixtures were repositioned/re-paced to retain their original contact conditions under stronger air resistance; timing rules were not widened.
