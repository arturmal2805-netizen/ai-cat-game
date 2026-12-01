// Short impact waves on the same CPU vertices used for render and picking.
// The volume cage provides the actual load and rebound; this bounded surface
// response carries its one-shot landing impulse across the cat-head skin.
export class JellyImpactWaves {
  constructor() {
    this.events = [];
    this.grips = [];
    this.seen = new WeakMap();
  }

  sync(solver) {
    let gripCount = 0;
    for (const contact of solver.contacts.values()) {
      if (contact.jellyGrip && gripCount < 4) {
        const grip = this.grips[gripCount] || (this.grips[gripCount] = {});
        grip.x = contact.jellyGrip.x;
        grip.z = contact.jellyGrip.z;
        grip.extension = Math.min(0.23, contact.jellyGrip.extension);
        gripCount++;
      }
      if (!contact.physicalLoad || !contact.dynamic) continue;
      const count = contact.dynamic.impactEvents || 0;
      if (count <= (this.seen.get(contact) || 0)) continue;
      this.seen.set(contact, count);
      const impulse = contact.dynamic.impactImpulse || 0;
      if (impulse <= 0) continue;
      if (this.events.length >= 8) this.events.shift();
      this.events.push({
        x: contact.point[0],
        z: contact.point[2],
        time: solver.time,
        amplitude: Math.min(0.065, Math.max(0.012, impulse * 0.0028)),
      });
    }
    while (this.events.length && solver.time - this.events[0].time > 2.4)
      this.events.shift();
    this.grips.length = gripCount;
    return this.events.length > 0 || gripCount > 0;
  }

  sample(x, z, time) {
    let displacement = 0;
    for (const event of this.events) {
      const age = Math.max(0, time - event.time);
      const radius = Math.hypot(x - event.x, z - event.z);
      const phase = radius - (0.15 + age * 1.5);
      if (Math.abs(phase) > 1.05) continue;
      const envelope = Math.exp(-phase * phase / 0.19 - age * 1.2);
      displacement += event.amplitude * envelope * Math.sin(phase * 9.4);
    }
    for (const grip of this.grips) {
      const r2 = (x - grip.x) ** 2 + (z - grip.z) ** 2;
      if (r2 < 0.36) displacement += grip.extension * 0.78 * Math.exp(-r2 / 0.07);
    }
    return Math.max(-0.12, Math.min(0.2, displacement));
  }

  get active() {
    return this.events.length > 0 || this.grips.length > 0;
  }

  reset() {
    this.events.length = 0;
    this.grips.length = 0;
    this.seen = new WeakMap();
  }
}
