"use client";

import { useCallback, useEffect, useState } from "react";

export interface GmailConnectionState {
  loading: boolean;
  connected: boolean;
  email: string | null;
}

export function useGmailConnection() {
  const [state, setState] = useState<GmailConnectionState>({ loading: true, connected: false, email: null });
  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/gmail/status", { cache: "no-store" });
      if (!response.ok) throw new Error("Not connected");
      const data = await response.json() as { connected?: boolean; email?: string | null };
      setState({ loading: false, connected: Boolean(data.connected), email: data.email ?? null });
    } catch {
      setState({ loading: false, connected: false, email: null });
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const connect = () => { window.location.assign("/api/gmail/connect"); };
  const disconnect = useCallback(async () => {
    const response = await fetch("/api/gmail/disconnect", { method: "DELETE" });
    if (!response.ok) throw new Error("Could not disconnect Gmail.");
    await refresh();
  }, [refresh]);

  return { ...state, connect, disconnect, refresh };
}
