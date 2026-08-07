import pool from "./db/pool.js";

export async function clearOldprocessed_links() {
  try {
    const result = await pool.query(`
      DELETE FROM processed_links
      WHERE created_at < NOW() - INTERVAL '60 days'
    `);

    console.log(
      `Deleted ${result.rowCount} old processced links  older than 60 days.`
    );
  } catch (err) {
    console.error("Failed to clear old processed links:", err);
  }
}

export async function clearOldmagnets() {
  try {
    const result = await pool.query(`
      DELETE FROM magnets
      WHERE created_at < NOW() - INTERVAL '60 days'
    `);

    console.log(
      `Deleted ${result.rowCount} old magnets links  older than 60 days.`
    );
  } catch (err) {
    console.error("Failed to clear old magnets links:", err);
  }
}