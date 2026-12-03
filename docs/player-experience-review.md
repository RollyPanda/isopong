# Player experience review — 1.7.0

This is a heuristic review of the existing game, code and desktop browser flows, not a claim of representative user research.

## What was holding the game back

- The lobby gave unfinished destinations the same weight as playable modes. Replace those navigation choices with working play, learning, controls and personal progress.
- New players had to discover difficulty in Settings and learn charged timing immediately. Put difficulty and view before launch; guide a pressure-free practice session with automatic footwork and quick-click returns before charging. Explicit learning options override saved difficulty/footwork for that session only.
- Single-player sessions ended without an obvious next action. Show a restrained result summary with replay, sharing and a friend challenge; Enter can rematch. Preserve physics and timing balance.
- There was little persistent motivation. Save personal best, a daily eight-return consistency goal, and the last 20 completed results locally. Handle damaged/unavailable storage. Keep local records explicitly distinct from verified rankings.
- Multiplayer required a friend and a code. Add unranked human matching, with an honest waiting state and cancellation; retain private links and accept pasted same-site invitations. Require both players to ready up. Never disguise a CPU as a person.
- Sharing needed useful context. Share a result and public game URL without seat credentials or private invitation URLs. Make the invitation visible/selectable when clipboard copying fails.

## Verification

Node 24 regression tests cover physics, stroke timing, CPU profiles, movement, Focus, real two-client socket play, private rooms, public queue pairing/isolation/cancellation/expiry/reconnect, local progress rollover/deduplication/sanitization, and invitation validation. Browser checks cover launch choices, learning setup, two-client private joining, two-client public matching and Ready transitions. An isolated fixture exercised result presentation and replay; it is not shipped. Browser errors were checked. The existing large Three.js build chunk remains.

## Remaining launch work

- Production rollout must be verified independently of preview success. The previous merge did not automatically appear on the public domain during the task; the Vercel dashboard/CLI needs authenticated access if the Git integration does not deploy main.
- Recruit first-time players and observe whether they can start, return three balls, complete a Beginner match and invite another player without explanation. These checks need actual people; code review cannot establish retention or enjoyment.
- Use those observations to tune onboarding and identify reach/timing frustration before changing balance. The current release does not change timing or physics to inflate results.
- The game remains a mouse/keyboard experience. Design and test touch controls before advertising mobile play.
- Public matching is an unranked queue on the existing shared server, with two-minute searches and finite capacity. It does not yet offer region/skill selection, multiple-server coordination or a verified competitive ladder. Validate real-world latency and concurrent load before promoting competitive scale.
- Distribution and retention need real evidence: a clear game page, honest clips of actual rallies, and feedback on whether people voluntarily replay/share. No invented player counts, ratings, testimonials or tournament promises.
