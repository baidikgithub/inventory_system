"use client";

import { createContext, useContext, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import type { User } from "@/lib/types";

interface AuthState {
  user: User | null;
  loading: boolean;
}

const AuthContext = createContext<AuthState>({ user: null, loading: true });

/** Loads the signed-in user once for the whole signed-in app (sidebar, guards, permissions). */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { data, loading } = useApi(() => api.auth.me(), []);
  return <AuthContext.Provider value={{ user: data, loading: loading && !data }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
