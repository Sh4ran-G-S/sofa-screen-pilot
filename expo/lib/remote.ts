export const REMOTE_ACTIONS = {
  up: "Navigate up",
  down: "Navigate down",
  left: "Navigate left",
  right: "Navigate right",
  select: "Select",
  back: "Back",
  start: "Open Start menu",
  play_pause: "Play or pause",
  previous: "Previous track",
  next: "Next track",
  volume_down: "Volume down",
  mute: "Mute or unmute",
  volume_up: "Volume up",
} as const;

export type RemoteAction = keyof typeof REMOTE_ACTIONS;

export function isRemoteAction(value: unknown): value is RemoteAction {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(REMOTE_ACTIONS, value);
}