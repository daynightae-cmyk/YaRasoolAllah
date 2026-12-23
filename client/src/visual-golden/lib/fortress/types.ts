export type FortressRoomStatus = "locked" | "unlocked" | "reviewed" | "active";
export type FortressRoomStrength = "weak" | "strong";
export type FortressCastleStatus =
  | "locked"
  | "unlocked"
  | "active"
  | "completed"
  | "needs_repair";

export interface FortressRoom {
  status: FortressRoomStatus;
  strength: FortressRoomStrength;
  hasCrack: boolean;
}
