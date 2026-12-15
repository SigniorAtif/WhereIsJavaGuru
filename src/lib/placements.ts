"use client";

import { useMemo } from "react";
import { locate, type Located } from "../campus/rooms";
import { useApp, type Person } from "./store/context";
import type { Status } from "./timetable/status";

export interface Placement {
  person: Person;
  status: Status;
  /** Where they are, when they're in class in a known room. */
  loc: Located | null;
}

/** Everyone, with their status at the shown time and their room if in class. */
export function usePlacements(): Placement[] {
  const { visible, statusOf } = useApp();
  return useMemo(
    () =>
      visible.map((person) => {
          const status = statusOf(person);
          return { person, status, loc: status.kind === "class" ? locate(status.slot.room) : null };
        }),
    [visible, statusOf],
  );
}

export const onMap = (pl: Placement) => !!pl.loc?.onMap;
