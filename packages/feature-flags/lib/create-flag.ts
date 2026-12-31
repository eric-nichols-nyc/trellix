import { analytics } from "@repo/analytics/server";
import { flag } from "flags/next";

export const createFlag = (key: string) =>
  flag<boolean, { userId?: string }>({
    key,
    defaultValue: false,
    async decide({ entities }) {
      const userId = entities?.userId;

      if (!userId) {
        return false;
      }

      const isEnabled = await analytics.isFeatureEnabled(key, userId);

      return isEnabled ?? false;
    },
  });
