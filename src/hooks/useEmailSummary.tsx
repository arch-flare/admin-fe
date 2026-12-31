"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { get } from "@/utils/api";

const REFRESH = "email-summary-refresh";

/** Asks every place that shows the summary to load it again. */
export const refreshEmailSummary = () => window.dispatchEvent(new Event(REFRESH));

/** How many emails need attention, loaded on each page change. */
export default function useEmailSummary() {
  const [summary, setSummary] = useState({ needs_attention: 0, stalled: 0 });
  const pathname = usePathname();

  const load = useCallback(async () => {
    try {
      const res: any = await get("/emails/summary");
      if (res.status) {
        setSummary({
          needs_attention: res.needs_attention,
          stalled: res.stalled,
        });
      }
    } catch {
      // Signed out, or the API is briefly unreachable: keep the last value.
    }
  }, []);

  useEffect(() => {
    load();
    window.addEventListener(REFRESH, load);
    return () => window.removeEventListener(REFRESH, load);
  }, [load, pathname]);

  return summary;
}
