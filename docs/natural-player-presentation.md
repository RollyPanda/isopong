# Screenshot-driven presentation corrections — 1.8.1

The v1.8.0 screenshot review identified a bow-legged silhouette, excessive joint outlines, weak floor contact, a dominant foreground palm, a hidden ready paddle, distant framing, and instructions covering the play area.

## Changes

- Move the torso's geometry around a real waist pivot. Forward inclination now goes toward the table instead of rotating the chest backward around ground level. Head and shoulder attachment points follow that transform.
- Use a narrower pelvis and staggered foot targets. Solve both fixed-length leg chains against ankle goals at sole height. Supporting feet hold world positions during small steps; swinging feet lift briefly. Large repositioning resets stale anchors, and overextended floor goals are projected within leg reach rather than stretching bones or lifting the sole off the floor.
- Keep the existing blue athlete identity with stronger surface fill and less Fresnel outlining. This makes the torso and limbs read together. A soft shadow under each foot makes support visible in 3D; 2D shoes and small contact shadows use the same posed joints.
- Slim the 2D waist, head, limbs and shoes. Show a compact front-of-body paddle position and a lower, relaxed free hand. Use the ball-holding gesture only for the player who is actually serving.
- Bring the default framing closer through a 60-degree FOV and a 12 cm forward eye position, without changing player positions, table dimensions, physical reach, timing or trajectories. Honor saved FOV settings.
- Reduce the solo shot strip from 80 to 58 px and move temporary notices to a corner. Online spin/preparation feedback remains visible when used; idle repetitive instructions are removed.

## Scope and checks

These are presentation changes, not a photorealistic character replacement or physics rebalance. The camera does not follow stance crouching or gait. Shared poses drive solo/online and 2D/3D. Tests cover real paddle contact, fixed arm/leg scale, low stance recovery, floor-level soles and world-space support-foot stability in addition to the complete gameplay suite.
