export type ControlAction =
  | 'pitchUp'
  | 'pitchDown'
  | 'rollLeft'
  | 'rollRight'
  | 'yawLeft'
  | 'yawRight'
  | 'throttleUp'
  | 'throttleDown'
  | 'fireCannon'
  | 'launchMissile'
  | 'cycleMissile'
  | 'deployCountermeasures'
  | 'toggleCamera'
  | 'toggleAimMode'
  | 'pause';

export type ControlBindings = Record<ControlAction, string>;

export interface ControlActionMeta {
  action: ControlAction;
  label: string;
  category: 'Flight Surfaces' | 'Propulsion' | 'Weapons & Countermeasures' | 'View & Systems';
  description: string;
}

export const CONTROL_ACTION_LIST: ControlActionMeta[] = [
  { action: 'pitchDown', label: 'Pitch Nose Down', category: 'Flight Surfaces', description: 'Manual elevator override down' },
  { action: 'pitchUp', label: 'Pitch Nose Up', category: 'Flight Surfaces', description: 'Manual elevator override up (pull Gs)' },
  { action: 'rollLeft', label: 'Roll Left', category: 'Flight Surfaces', description: 'Bank left wing down (ailerons)' },
  { action: 'rollRight', label: 'Roll Right', category: 'Flight Surfaces', description: 'Bank right wing down (ailerons)' },
  { action: 'yawLeft', label: 'Rudder Left', category: 'Flight Surfaces', description: 'Yaw nose left' },
  { action: 'yawRight', label: 'Rudder Right', category: 'Flight Surfaces', description: 'Yaw nose right' },
  { action: 'throttleUp', label: 'Throttle Up / WEP', category: 'Propulsion', description: 'Increase thrust (hold at 100% for afterburner)' },
  { action: 'throttleDown', label: 'Throttle Down / Airbrake', category: 'Propulsion', description: 'Reduce thrust to slow for tight turns' },
  { action: 'fireCannon', label: 'Fire Nose Cannon', category: 'Weapons & Countermeasures', description: 'Primary gun (also Left Mouse Button)' },
  { action: 'launchMissile', label: 'Launch Air-to-Air Missile', category: 'Weapons & Countermeasures', description: 'Fire locked Fox-1/2/3 missile (also Right Click)' },
  { action: 'cycleMissile', label: 'Cycle Missile Type', category: 'Weapons & Countermeasures', description: 'Switch AIM-9X / AIM-120C / AIM-7M' },
  { action: 'deployCountermeasures', label: 'Deploy Flares & Chaff', category: 'Weapons & Countermeasures', description: 'Eject IR flares + radar chaff bundle' },
  { action: 'toggleCamera', label: 'Switch Chase / Cockpit', category: 'View & Systems', description: 'Toggle 3D Chase Cam and DCS Glass Cockpit' },
  { action: 'toggleAimMode', label: 'Switch Mouse / Stick Aim', category: 'View & Systems', description: 'Toggle War Thunder Mouse Aim vs Manual Stick' },
  { action: 'pause', label: 'Pause Sortie', category: 'View & Systems', description: 'Pause flight and open tactical menu' }
];

export const DEFAULT_CONTROL_BINDINGS: ControlBindings = {
  pitchDown: 'KeyW',
  pitchUp: 'KeyS',
  rollLeft: 'KeyA',
  rollRight: 'KeyD',
  yawLeft: 'KeyQ',
  yawRight: 'KeyE',
  throttleUp: 'ShiftLeft',
  throttleDown: 'ControlLeft',
  fireCannon: 'Space',
  launchMissile: 'KeyF',
  cycleMissile: 'KeyR',
  deployCountermeasures: 'KeyX',
  toggleCamera: 'KeyC',
  toggleAimMode: 'KeyV',
  pause: 'KeyP'
};

export function createDefaultControlBindings(): ControlBindings {
  return { ...DEFAULT_CONTROL_BINDINGS };
}

export function sanitizeControlBindings(raw: unknown): ControlBindings {
  const base = createDefaultControlBindings();
  if (!raw || typeof raw !== 'object') return base;
  const record = raw as Record<string, unknown>;
  for (const key of Object.keys(base) as ControlAction[]) {
    const val = record[key];
    if (typeof val === 'string' && val.trim().length > 0 && val.length <= 24) {
      base[key] = val.trim();
    }
  }
  return base;
}

/**
 * Rebinds an action cleanly; if another action already used `newCode`, swaps their keys
 * so no action is ever silently left unbound.
 */
export function rebindControlAction(
  bindings: ControlBindings,
  action: ControlAction,
  newCode: string
): { bindings: ControlBindings; swappedWith: ControlAction | null } {
  const next: ControlBindings = { ...bindings };
  const prevCode = bindings[action];
  let swappedWith: ControlAction | null = null;

  for (const other of Object.keys(next) as ControlAction[]) {
    if (other !== action && next[other] === newCode) {
      next[other] = prevCode;
      swappedWith = other;
      break;
    }
  }

  next[action] = newCode;
  return { bindings: next, swappedWith };
}

export function formatKeyCodeLabel(code: string): string {
  if (!code) return '?';
  if (code.startsWith('Key') && code.length === 4) return code.slice(3);
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  switch (code) {
    case 'Space':
      return 'SPACE';
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'SHIFT';
    case 'ControlLeft':
    case 'ControlRight':
      return 'CTRL';
    case 'AltLeft':
    case 'AltRight':
      return 'ALT';
    case 'ArrowUp':
      return 'UP';
    case 'ArrowDown':
      return 'DOWN';
    case 'ArrowLeft':
      return 'LEFT';
    case 'ArrowRight':
      return 'RIGHT';
    case 'Tab':
      return 'TAB';
    case 'Backquote':
      return '`';
    case 'BracketLeft':
      return '[';
    case 'BracketRight':
      return ']';
    default:
      return code.replace(/^Numpad/, 'NUM ').toUpperCase();
  }
}

export function matchesBinding(code: string, bindingCode: string): boolean {
  if (code === bindingCode) return true;
  // Allow ShiftRight/ControlRight/AltRight to match Left defaults seamlessly
  if (bindingCode === 'ShiftLeft' && code === 'ShiftRight') return true;
  if (bindingCode === 'ControlLeft' && code === 'ControlRight') return true;
  if (bindingCode === 'AltLeft' && code === 'AltRight') return true;
  return false;
}

export function isActionPressed(keys: Set<string>, bindings: ControlBindings, action: ControlAction): boolean {
  const code = bindings[action];
  if (keys.has(code)) return true;
  if (code === 'ShiftLeft' && keys.has('ShiftRight')) return true;
  if (code === 'ControlLeft' && keys.has('ControlRight')) return true;
  if (code === 'AltLeft' && keys.has('AltRight')) return true;
  return false;
}
