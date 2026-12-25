import { describe, expect, it } from "bun:test";

import { isRemoteAction, REMOTE_ACTIONS } from "./remote";

describe("Windows remote command allow-list", () => {
  it("accepts every action presented by the phone remote", () => {
    for (const action of Object.keys(REMOTE_ACTIONS)) {
      expect(isRemoteAction(action)).toBe(true);
    }
  });

  it("rejects commands outside the documented remote controls", () => {
    expect(isRemoteAction("shutdown")).toBe(false);
    expect(isRemoteAction("arbitrary-key-input")).toBe(false);
    expect(isRemoteAction(null)).toBe(false);
  });
});