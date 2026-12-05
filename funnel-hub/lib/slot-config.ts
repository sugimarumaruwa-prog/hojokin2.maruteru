import type { Funnel } from "./funnels";
import { parseHolidayEnv, type SlotConfig } from "./slots";

/** ファネルの枠設定 + 環境変数 BOOKING_HOLIDAYS（追加の休業日）を合成 */
export function slotConfigFor(funnel: Funnel): SlotConfig {
  return {
    ...funnel.slot,
    holidays: [...funnel.slot.holidays, ...parseHolidayEnv(process.env.BOOKING_HOLIDAYS)],
  };
}
