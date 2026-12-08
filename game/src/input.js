// Keyboard + mouse input for Kampung Kickoff.
// One job: turn raw DOM events into a clean, canvas-coordinate input state.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: 640, y: 360, clicked: false, clickX: 0, clickY: 0 };
    this._onKeyDown = (e) => this._key(e, true);
    this._onKeyUp = (e) => this._key(e, false);
    this._onMouseMove = (e) => this._mouse(e, false);
    this._onMouseDown = (e) => this._mouse(e, true);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
  }

  _key(e, down) {
    // Ignore auto-repeat: a held key must not re-trigger single-press actions.
    if (down && e.repeat) return;
    const name = keyName(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(name)) {
      e.preventDefault();
    }
    if (down) this.keys.add(name);
    else this.keys.delete(name);
  }

  _mouse(e, clicked) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1280;
    const y = ((e.clientY - rect.top) / rect.height) * 720;
    this.mouse.x = x;
    this.mouse.y = y;
    if (clicked) {
      this.mouse.clicked = true;
      this.mouse.clickX = x;
      this.mouse.clickY = y;
    }
  }

  // Returns the click point once, then clears it.
  consumeClick() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.clickX, y: this.mouse.clickY };
  }

  down(...names) {
    return names.some((n) => this.keys.has(n));
  }

  // Movement vector from arrows/WASD, normalized.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('arrowleft', 'a')) x -= 1;
    if (this.down('arrowright', 'd')) x += 1;
    if (this.down('arrowup', 'w')) y -= 1;
    if (this.down('arrowdown', 's')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }
}

// Normalized key name: lowercase, ' ' for space.
export function keyName(e) {
  if (e.key === ' ') return ' ';
  return e.key.toLowerCase();
}
