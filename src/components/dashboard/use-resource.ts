"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errMsg } from "@/lib/client/api";
import { toast } from "@/lib/client/stores";

/** GET `${url}` -> { items: T[] } with reload + loading state. */
export function useResource<T extends { id: string }>(url: string | null) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(!!url);

  const reload = useCallback(async () => {
    if (!url) return;
    try {
      const res = await api<{ items: T[] }>(url);
      setItems(res.items);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { items, loading, reload };
}
