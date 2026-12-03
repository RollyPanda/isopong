/** Real-time connection health; never changes the simulation or release clock. */
export const NETWORK = {
  stalledAfter: 3000,
  frameStalledAfter: 1500,
  reconnectAfter: 8000,
  bodyLead: 0.08,
} as const;
export class ConnectionHealth {
  lastMessage = 0;
  rtt: number | null = null;
  jitter = 0;
  receive(now: number) {
    this.lastMessage = now;
  }
  sample(rtt: number) {
    if (!Number.isFinite(rtt) || rtt < 0 || rtt > 60000) return;
    if (this.rtt !== null)
      this.jitter += (Math.abs(rtt - this.rtt) - this.jitter) * 0.25;
    this.rtt = this.rtt === null ? rtt : this.rtt + (rtt - this.rtt) * 0.25;
  }
  state(now: number) {
    if (now - this.lastMessage >= NETWORK.reconnectAfter) return "disconnected";
    if (now - this.lastMessage >= NETWORK.stalledAfter) return "stalled";
    if (this.rtt === null) return "connecting";
    return this.rtt > 180 || this.jitter > 45 ? "unstable" : "connected";
  }
}

/** Bounded visual projection of an observed body; no extra input-based reach. */
export function bodyPosition(
  body: { x: number; z: number; vx: number; vz: number },
  advance: number,
) {
  const lead = Math.max(0, Math.min(NETWORK.bodyLead, advance));
  return { x: body.x + body.vx * lead, z: body.z + body.vz * lead };
}
