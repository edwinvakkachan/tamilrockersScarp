import axios from "axios";
import { load } from "cheerio";
import { saveMagnets } from "../db/saveMagnets.js";
import { delay } from "../delay.js";
import pool from "../db/pool.js";






export async function extractPage(movieUrl) {
  const timestamp = () => new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false });
  try {
    console.log(`[${timestamp()}] Fetching torrent details: ${movieUrl}`);
    const response = await axios.get(movieUrl);
    console.log(`[${timestamp()}] Page fetched (HTTP ${response.status}); scanning for magnet links.`);
    const $ = load(response.data);
    const results = [];

    $("a[href^='magnet:?']").each((i, el) => {
      const magnet = $(el).attr("href");

      // Find nearest logical block (torrent row/card/container)
      const container = $(el).closest("p, div, li, tr");

      const containerText = container.text().replace(/\s+/g, " ").trim();

      // Extract size (MB or GB)
      const sizeMatch = containerText.match(/(\d+(\.\d+)?\s?(MB|GB))/i);

      // Try extracting title
      // Remove magnet text and size from container text
      let title = containerText;

      if (sizeMatch) {
        title = title.replace(sizeMatch[0], "");
      }

      // Remove common junk words
      title = title
        .replace(/magnet/gi, "")
        .replace(/\b(download|torrent|watch)\b/gi, "")
        .trim();

      results.push({
        title: title || "Title not found",
        magnet,
        size: sizeMatch ? sizeMatch[0] : "Size not found",
      });
    });
    const magnetArray = results.map(r => r.magnet);


// new logic added here 
    if(magnetArray.length<=1){
      console.log(`[${timestamp()}] Found ${magnetArray.length} magnet link(s); need at least 2, so this page will not be saved.`);
try {
  await pool.query(
  "DELETE FROM processed_links WHERE href = $1",
  [movieUrl]
);
} catch (error) {
  console.error('error in deletion',error)
}

    console.log(`[${timestamp()}] Removed page from processed_links so it can be retried later.`);
return

    }
    
    console.log(`[${timestamp()}] Found ${magnetArray.length} magnet links. Saving them to the database.`);
    results.forEach((item, index) => console.log(`  ${index + 1}/${results.length}: ${item.title} (${item.size})`));
    const saved = await saveMagnets(magnetArray);
    console.log(`[${timestamp()}] Finished this page: ${saved.inserted} new magnet(s), ${saved.duplicates} already stored, ${saved.failed} failed.`);

  } catch (err) {
    console.error(`[${timestamp()}] Failed to process ${movieUrl}:`, err.message);
  }
}



