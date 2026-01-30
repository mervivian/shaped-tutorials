"use client";
import { useCallback, useEffect, useState } from "react";
import { USER_IDS, getUserById } from "@/constants/users";

const COOKIE_NAME = "movie_app_user_id";
const SESSION_STORAGE_KEY = "movie_app_user_id_session";

function pickRandomUserId(): string {
  if (!USER_IDS.length) {
    return "1";
  }

  const randomIndex = Math.floor(Math.random() * USER_IDS.length);
  const selected = USER_IDS[randomIndex];

  return selected?.metadata?.user_id ?? selected?.id ?? "1";
}

function setSessionCookie(name: string, value: string): void {
  if (typeof document === "undefined") return;

  document.cookie = `${name}=${value}; path=/; SameSite=Lax`;
}

function getSessionUserId(): string | null {
  if (typeof window === "undefined") return null;

  try {
    return window.sessionStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function setSessionUserId(userId: string): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, userId);
  } catch {
    // Ignore storage errors (e.g., private browsing mode)
  }
}

function isKnownUserId(userId: string): boolean {
  return USER_IDS.some(
    (user) => user.metadata?.user_id === userId || user.id === userId
  );
}

/**
 * Hook to get a userId for the current visit
 */
export function useUserId() {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    // Check if we're on the client side
    if (typeof window === "undefined") {
      return;
    }

    const storedUserId = getSessionUserId();
    const nextUserId =
      storedUserId && isKnownUserId(storedUserId)
        ? storedUserId
        : pickRandomUserId();

    setSessionUserId(nextUserId);
    setSessionCookie(COOKIE_NAME, nextUserId);
    setUserId(nextUserId);
  }, []);

  const rerollUserId = useCallback(() => {
    const nextUserId = pickRandomUserId();
    setSessionUserId(nextUserId);
    setSessionCookie(COOKIE_NAME, nextUserId);
    setUserId(nextUserId);
    return nextUserId;
  }, []);

  const userName = getUserById(userId)?.name ?? null;

  return { userId, userName, rerollUserId };
}
