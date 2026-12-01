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
    this._bind();
  }

  _bind() {
    const c = this.canvas;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (!this.keys.has(k)) this.pressedKeys.add(k);
      this.keys.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    c.addEventListener('mousemove', (e) => {
      const r = c.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) * (1024 / r.width);
      this.mouseY = (e.clientY - r.top) * (640 / r.height);
    });
    c.addEventListener('mousedown', (e) => {
      if (e.button === 0) { this.mouseDown = true; this.mousePressed = true; this.holdTime = 0; }
      if (e.button === 2) this.rightPressed = true;
      e.preventDefault();
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.mouseDown) { this.mouseDown = false; this.mouseReleased = true; }
    });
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
