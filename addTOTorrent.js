// import { initDB } from "./db/db.js";
import { loginQB, addMagnet,moveTorrentToTop } from "./qbittorrent/qb.js";
import pool from "./db/pool.js";
import { delay } from "./delay.js";



export async function addToTorrent() {
  try {
   

    const result = await pool.query(`
      SELECT * FROM magnets
      WHERE created_at >= NOW() - INTERVAL '3 hours'
      ORDER BY created_at DESC
    `);

    const rows = result.rows;

    await loginQB();
    console.log("adding torrents from DB");

    for (const value of rows) {
      await addMagnet(value.magnet);
    }

    console.log("adding complete");
 await delay(1000);
 await moveTorrentToTop();
  } catch (error) {
    console.error(error);
  }
}

function normalizeTitle(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function magnetDisplayName(magnet) {
  try {
    const dn = new URL(magnet).searchParams.get("dn");
    return dn ? decodeURIComponent(dn.replace(/\+/g, " ")) : "";
  } catch {
    return "";
  }
}

export async function addMissingMalayalamMoviesToTorrent() {
  try {
    const [moviesResult, magnetsResult] = await Promise.all([
      pool.query(`
        SELECT title, year
        FROM radarrsonarr
        WHERE source = 'radarr'
          AND status = 'missing'
          AND COALESCE(removed, false) = false
          AND EXISTS (
            SELECT 1
            FROM unnest(COALESCE(tag_names, ARRAY[]::text[])) AS tag
            WHERE tag ILIKE '%malayalam%'
          )
      `),
      pool.query(`
        SELECT magnet, file_name
        FROM magnets
        WHERE COALESCE(status, '') <> 'deleted'
      `)
    ]);

    const movies = moviesResult.rows.map(movie => ({
      ...movie,
      normalizedTitle: normalizeTitle(movie.title)
    })).filter(movie => movie.normalizedTitle);

    const matchingMagnets = magnetsResult.rows.filter(row => {
      const candidate = normalizeTitle(`${row.file_name ?? ""} ${magnetDisplayName(row.magnet)}`);
      return movies.some(movie => candidate.includes(movie.normalizedTitle));
    });

    if (matchingMagnets.length === 0) {
      console.log("No non-deleted magnets matched missing Malayalam movies.");
      return;
    }

    await loginQB();
    console.log(`Adding ${matchingMagnets.length} magnet(s) for missing Malayalam movies.`);

    for (const row of matchingMagnets) {
      await addMagnet(row.magnet);
    }

    await delay(1000);
    await moveTorrentToTop();
    console.log("Finished adding missing Malayalam movie magnets.");
  } catch (error) {
    console.error("Failed to add missing Malayalam movie magnets:", error);
  }
}
