export const TABLE = {
  width: 1.525,
  length: 2.74,
  height: 0.76,
  thickness: 0.045,
  netHeight: 0.1525,
} as const;
export const PLAYER = {
  eyeHeight: 1.52,
  startZ: 2.9,
  speed: 2.05,
  sprint: 1.6,
  acceleration: 15,
  radius: 0.23,
  minZ: 0.35,
  maxZ: 4.8,
  maxX: 3.3,
} as const;
export const BALL_RADIUS = 0.02;

/** Grip-local ball center at contact: 7 mm rubber face plus the ball radius. */
export const PADDLE_CONTACT = {
  x: 0,
  y: 0.205,
  z: -(0.007 + BALL_RADIUS),
} as const;

/** A modest forward head position, independent of body reach and stance. */
export const VIEW = { defaultFov: 60, eyeForward: 0.12 } as const;
