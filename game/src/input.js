// Keyboard and mouse controls. Keys are read as a held set; toggles fire once per press.
export function createInput(canvas, onToggle) {
  const held = new Set();
  const mouse = { active: false, x: 0, y: 0, down: false };
  const toggleKeys = { KeyG: 'gear', KeyF: 'flaps', KeyC: 'camera', KeyP: 'pause', Escape: 'pause', KeyH: 'help', KeyM: 'mute', KeyR: 'restart', Enter: 'confirm', Space: 'confirm' };
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat && toggleKeys[e.code]) onToggle(toggleKeys[e.code]);
    held.add(e.code);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', () => { mouse.down = true; onToggle('confirm'); });
  addEventListener('pointerup', () => { mouse.down = false; });
  const has = (...codes) => codes.some((c) => held.has(c));
  return {
    read() {
      let roll = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
      let pitch = (has('ArrowUp', 'KeyI') ? 1 : 0) - (has('ArrowDown', 'KeyK') ? 1 : 0);
      if (mouse.down) { // hold mouse to steer toward the pointer
        roll += Math.max(-1, Math.min(1, mouse.x * 1.6));
        pitch += Math.max(-1, Math.min(1, -mouse.y * 1.4));
      }
      return {
        roll: Math.max(-1, Math.min(1, roll)),
        pitch: Math.max(-1, Math.min(1, pitch)),
        rudder: (has('KeyE') ? 1 : 0) - (has('KeyQ') ? 1 : 0),
        throttleUp: has('KeyW', 'ShiftLeft', 'ShiftRight'),
        throttleDown: has('KeyS', 'ControlLeft'),
        brake: has('KeyB'),
      };
    },
  };
}
export const CONTROL_LINES = [
  ['W / S', 'Throttle up / down'],
  ['↑ / ↓', 'Climb / descend'],
  ['A / D or ← / →', 'Bank left / right'],
  ['Q / E', 'Rudder'],
  ['Hold mouse', 'Steer toward pointer'],
  ['G · F · B', 'Gear · flaps · brake'],
  ['C', 'Chase / cockpit camera'],
  ['P · H · M · R', 'Pause · help · mute · restart'],
];
