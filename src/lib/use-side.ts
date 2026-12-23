"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { sideOf, type Side } from "./audience";

const KEY = "tcs-side";
let last: Side = "consumer"; // used when the browser blocks storage

const read = (): Side => {
  try {
    return window.sessionStorage.getItem(KEY) === "brand" ? "brand" : "consumer";
  } catch {
    return last;
  }
};
const never = () => () => {};

/** The side of the site being read. On a page that serves both, the side the visitor came from in this tab. */
export function useSide(): Side {
  const own = sideOf(usePathname() ?? "/");
  const cameFrom = useSyncExternalStore<Side>(never, read, () => "consumer");
  useEffect(() => {
    if (!own) return;
    last = own;
    try {
      window.sessionStorage.setItem(KEY, own);
    } catch {
      /* kept in memory instead */
    }
  }, [own]);
  return own ?? cameFrom;
}
