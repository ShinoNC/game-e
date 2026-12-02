// engine/input.js — keyboard + mouse state, sampled once per fixed tick.
// Edge events (pressed/released) are latched so a click between frames is
// never lost; the sim reads them through takePressed()/takeReleased().

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressedKeys = new Set();
    this.mouseX = 512;
    this.mouseY = 320;
    this.mouseDown = false;
    this.mousePressed = false;
    this.mouseReleased = false;
    this.rightPressed = false;
    this.holdTime = 0;
    // letterbox view in CSS px, set by fitCanvas: the 1024×640 scene is
    // scaled uniformly and centred, so client coords map through the
    // same offset + scale the renderer uses (identity in shot mode)
    this.viewScale = 1;
    this.viewOffX = 0;
    this.viewOffY = 0;
    this._bind();
  }

  setView(scale, offX, offY) {
    this.viewScale = scale || 1;
    this.viewOffX = offX || 0;
    this.viewOffY = offY || 0;
  }

  _bind() {
    const c = this.canvas;
    const track = (e) => {
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left - this.viewOffX) / this.viewScale;
      const y = (e.clientY - r.top - this.viewOffY) / this.viewScale;
      // clicks in the letterbox bars clamp to the scene edge — they can
      // never land outside the logical arena
      this.mouseX = Math.max(0, Math.min(1024, x));
      this.mouseY = Math.max(0, Math.min(640, y));
    };
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (!this.keys.has(k)) this.pressedKeys.add(k);
      this.keys.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    // Pointer Events cover mouse, touch and pen through one path. Every
    // event refreshes the logical coordinates first, so a press always
    // lands where the pointer actually is, at any window size.
    window.addEventListener('pointermove', track);
    c.addEventListener('pointerdown', (e) => {
      track(e);
      if (e.button === 0) { this.mouseDown = true; this.mousePressed = true; this.holdTime = 0; }
      if (e.button === 2) this.rightPressed = true;
      e.preventDefault();
    });
    window.addEventListener('pointerup', (e) => {
      track(e);
      if (e.button === 0 && this.mouseDown) { this.mouseDown = false; this.mouseReleased = true; }
    });
    const resetPointer = () => { this.mouseDown = false; this.keys.clear(); };
    window.addEventListener('pointercancel', resetPointer);
    window.addEventListener('blur', resetPointer);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(key) { return this.keys.has(key); }
  axisX() { return (this.down('d') || this.down('arrowright') ? 1 : 0) - (this.down('a') || this.down('arrowleft') ? 1 : 0); }
  axisY() { return (this.down('s') || this.down('arrowdown') ? 1 : 0) - (this.down('w') || this.down('arrowup') ? 1 : 0); }
  takeKey(key) {
    if (this.pressedKeys.has(key)) { this.pressedKeys.delete(key); return true; }
    return false;
  }
  takeMousePressed() { const v = this.mousePressed; this.mousePressed = false; return v; }
  takeMouseReleased() { const v = this.mouseReleased; this.mouseReleased = false; return v; }
  takeRightPressed() { const v = this.rightPressed; this.rightPressed = false; return v; }
  tick(dt) {
    if (this.mouseDown) this.holdTime += dt;
    this.pressedKeys.clear();
  }
  // Frozen (hit-stop) steps only age the hold timer; latched key presses
  // and clicks survive until the sim resumes.
  holdTick(dt) {
    if (this.mouseDown) this.holdTime += dt;
  }
  // Drop every latched click so none leaks into the next screen.
  discardClicks() {
    this.mousePressed = false;
    this.mouseReleased = false;
    this.rightPressed = false;
  }
  // Drop every latched edge (clicks and key presses) — used when a run
  // ends, so spam-clicks from the fight cannot restart the next screen.
  clearLatches() {
    this.discardClicks();
    this.pressedKeys.clear();
  }
  // Snapshot/restore the real player's input around the attract-mode demo,
  // so demo steering never leaks into menu hover/click handling.
  snapshot() {
    return {
      keys: new Set(this.keys), pressedKeys: new Set(this.pressedKeys),
      mouseX: this.mouseX, mouseY: this.mouseY, mouseDown: this.mouseDown,
      mousePressed: this.mousePressed, mouseReleased: this.mouseReleased,
      rightPressed: this.rightPressed, holdTime: this.holdTime,
    };
  }
  restore(s) {
    this.keys = s.keys; this.pressedKeys = s.pressedKeys;
    this.mouseX = s.mouseX; this.mouseY = s.mouseY; this.mouseDown = s.mouseDown;
    this.mousePressed = s.mousePressed; this.mouseReleased = s.mouseReleased;
    this.rightPressed = s.rightPressed; this.holdTime = s.holdTime;
  }
  // Scripted input for the attract-mode demo and staged screenshots.
  scriptSet({ keys = [], mouseX, mouseY, mouseDown, mousePressed, mouseReleased, rightPressed } = {}) {
    this.keys = new Set(keys);
    if (mouseX !== undefined) this.mouseX = mouseX;
    if (mouseY !== undefined) this.mouseY = mouseY;
    if (mouseDown !== undefined) this.mouseDown = mouseDown;
    if (mousePressed) this.mousePressed = true;
    if (mouseReleased) this.mouseReleased = true;
    if (rightPressed) this.rightPressed = true;
  }
}
