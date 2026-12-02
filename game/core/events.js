// core/events.js — mid-night events. Once the chef has served half the
// night's quota, one event rolls (seeded) and runs for 45 seconds with
// a banner + countdown: a rhythm break that changes how the rest of
// the night plays, never a second objective to read.

export const NIGHT_EVENTS = {
  lanternRush: { name: 'LANTERN RUSH', sub: 'spirits pour in · score ×2', color: '#FF9E4A', dur: 45 },
  ghostTide:   { name: 'GHOST TIDE', sub: 'a wall of spirits rolls in', color: '#57E6C4', dur: 45 },
  hungryHour:  { name: 'HUNGRY HOUR', sub: 'fat slow spirits · score ×3', color: '#E63946', dur: 45 },
  stillHour:   { name: 'STILL HOUR', sub: 'time crawls · score ×2', color: '#9EC1FF', dur: 45 },
};

export class NightEvent {
  constructor() { this.reset(); }

  reset() {
    this.id = null;      // active event id, or null
    this.t = 0;          // seconds left
    this.fired = false;  // one event per night
    this.tideSpawned = false;
  }

  get active() { return this.id !== null && this.t > 0; }
  get def() { return this.id ? NIGHT_EVENTS[this.id] : null; }

  // score multiplier while the event runs
  get scoreMult() {
    if (!this.active) return 1;
    if (this.id === 'hungryHour') return 3;
    if (this.id === 'ghostTide') return 1;
    return 2;
  }

  // spawn-interval multiplier: rush halves it, still hour doubles it
  get spawnMult() {
    if (!this.active) return 1;
    if (this.id === 'lanternRush') return 0.5;
    if (this.id === 'stillHour') return 2;
    return 1;
  }

  // sim time factor: the still hour crawls at 0.6×
  get timeFactor() { return this.active && this.id === 'stillHour' ? 0.6 : 1; }

  // roll the night's one event; returns its def for the announcement
  trigger(rng) {
    const ids = Object.keys(NIGHT_EVENTS);
    this.id = ids[Math.floor(rng.next() * ids.length)];
    this.t = NIGHT_EVENTS[this.id].dur;
    this.fired = true;
    this.tideSpawned = false;
    return NIGHT_EVENTS[this.id];
  }

  update(dt) {
    if (this.t > 0) this.t -= dt;
    if (this.t <= 0) this.id = null;
  }
}
