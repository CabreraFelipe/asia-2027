import { useCallback } from "react";
import { useRouteLoaderData } from "react-router";
import { ACCOUNT_HEADER } from "../shared/account";
import { ApiError, api } from "./api";

export const ACCOUNT_INVALIDATED = "metele-account-invalidated";

export function useAccountId(): string {
  const account = useRouteLoaderData("account-shell") as { userId: string } | undefined;
  if (!account?.userId) throw new Error("No se pudo verificar la cuenta.");
  return account.userId;
}

export function accountApi<T>(userId: string, path: string, init: RequestInit = {}): Promise<T> {
  return api<T>(path, { ...init, headers: { ...Object.fromEntries(new Headers(init.headers)), [ACCOUNT_HEADER]: userId } }).catch((error: unknown) => {
    if (error instanceof ApiError && (error.status === 401 || error.code === "account_changed")) {
      window.dispatchEvent(new CustomEvent(ACCOUNT_INVALIDATED, { detail: userId }));
    }
    throw error;
  });
}

export function useAccountApi() {
  const userId = useAccountId();
  return useCallback(<T,>(path: string, init: RequestInit = {}) => accountApi<T>(userId, path, init), [userId]);
}
