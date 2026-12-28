import { createContext, useContext } from "react";
import type { Any } from "./lib";
export const Ctx = createContext<{ user: Any; role: string; insts: Any[]; reloadInsts: () => void; ai: boolean }>(null!);
export const useApp = () => useContext(Ctx);
export const go = (page: string, q: Record<string, Any> = {}) => { const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v != null && v !== "").map(([k, v]) => [k, String(v)])).toString(); location.hash = `#/${page}${s ? "?" + s : ""}`; };
/** Activos con historial suficiente para investigar. */
export const withData = (insts: Any[], cls?: string[]) => insts.filter((i) => i.data.length && (!cls || cls.includes(i.cls)));
