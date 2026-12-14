import { useCallback } from "react";
import { useRouteLoaderData } from "react-router";
import { ACCOUNT_HEADER } from "../shared/account";
import { api } from "./api";

export function useAccountId(): string {
  const account = useRouteLoaderData("account-shell") as { userId: string } | undefined;
  if (!account?.userId) throw new Error("No se pudo verificar la cuenta.");
  return account.userId;
}

export function accountApi<T>(userId: string, path: string, init: RequestInit = {}): Promise<T> {
  return api<T>(path, { ...init, headers: { ...Object.fromEntries(new Headers(init.headers)), [ACCOUNT_HEADER]: userId } });
}

export function useAccountApi() {
  const userId = useAccountId();
  return useCallback(<T,>(path: string, init: RequestInit = {}) => accountApi<T>(userId, path, init), [userId]);
}
