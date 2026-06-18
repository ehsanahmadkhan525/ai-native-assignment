import { useCallback, useState } from "react";

/**
 * Drives an `aria-live` region for screen-reader announcements.
 *
 * Render `message` inside a visually-hidden `aria-live="polite"` element; call
 * `announce(text)` to read something out. Identical consecutive messages get a
 * trailing space toggled so the live region still fires the announcement.
 */
export function useAnnouncer() {
  const [message, setMessage] = useState("");

  const announce = useCallback((text: string) => {
    setMessage((prev) => (prev === text ? text + " " : text));
  }, []);

  return { message, announce };
}
