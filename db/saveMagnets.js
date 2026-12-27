
import { delay } from "../delay.js";
import pool from "./pool.js";

import { triggerHomeAssistantWebhookWhenErrorOccurs } from "../homeassistant/homeAssistantWebhook.js";
import { retry } from "../homeassistant/retryWrapper.js";
export async function saveMagnets(magnetLinks) {
  // const db = await initDB();
  const stats = { inserted: 0, duplicates: 0, failed: 0 };

  for (const [index, magnet] of magnetLinks.entries()) {
    try {
      const result = await pool.query(
        `INSERT INTO magnets (magnet)
         VALUES ($1)
         ON CONFLICT (magnet) DO NOTHING`,
        [magnet]
      );
      if (result.rowCount === 1) stats.inserted += 1;
      else stats.duplicates += 1;
    } catch (error) {
        stats.failed += 1;
        console.error(`DB saveMagnets: item ${index + 1}/${magnetLinks.length} failed:`, error.message);
            await retry(
    triggerHomeAssistantWebhookWhenErrorOccurs,
    { status: "error" },
    "homeassistant-error",
    5
  );

    }

    await delay(300,true);
  }
  return stats;
}
