import { useEffect, useRef, useState } from "react";
import { runPlanning } from "@/lib/api/planning";
import { useAuth } from "@/lib/auth/client";

export function usePlanning() {
  const { getToken } = useAuth();
  const controller = useRef<AbortController | null>(null);
  const [events, setEvents] = useState<string[]>([]);
  const status = events.at(-1) ?? "";
  const [error, setError] = useState("");
  useEffect(() => () => controller.current?.abort(), []);
  function cancel() {
    controller.current?.abort();
  }
  async function submit(body: object) {
    if (controller.current) {
      return;
    }
    const current = new AbortController();
    controller.current = current;
    setEvents(["Connecting…"]);
    setError("");
    try {
      const event = await runPlanning(
        await getToken(),
        body,
        current.signal,
        (phase) => {
          if (!current.signal.aborted) {
            setEvents((previous) =>
              previous.includes(phase) ? previous : [...previous, phase]
            );
          }
        }
      );
      if (!current.signal.aborted) {
        return event;
      }
    } catch (e) {
      if (!current.signal.aborted) {
        setError(
          e instanceof Error && e.constructor === Error
            ? e.message
            : "Connection interrupted. Please retry."
        );
      }
    } finally {
      controller.current = null;
      setEvents([]);
    }
  }
  return { submit, cancel, status, events, error };
}
