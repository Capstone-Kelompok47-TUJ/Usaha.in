"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCurrentUser } from "./useCurrentUser";
import { can } from "@/lib/permissions";
import { useStore } from "@/lib/store";
import type { ModuleKey } from "@/types";

/**
 * Hook untuk cek hak akses modul tertentu setelah state auth terhidrasi.
 */
export function usePermission(module: ModuleKey) {
  const user = useCurrentUser();
  const isAuthenticated = useStore((s) => s.isAuthenticated);
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  const isReady = hasHydrated && isAuthenticated && user !== null;

  return {
    canView: can(user, module, "view"),
    canManage: can(user, module, "manage"),
    isOwner: user?.isOwner ?? false,
    isReady,
  };
}

/**
 * Hook penjaga akses halaman: hanya mengarahkan ke /tidak-ada-akses
 * setelah store selesai terhidrasi agar Owner tidak tertolak saat refresh/direct URL.
 */
export function useRequirePermission(module: ModuleKey) {
  const router = useRouter();
  const perm = usePermission(module);

  useEffect(() => {
    if (perm.isReady && !perm.canView) {
      router.replace("/tidak-ada-akses");
    }
  }, [perm.isReady, perm.canView, router]);

  return perm;
}
