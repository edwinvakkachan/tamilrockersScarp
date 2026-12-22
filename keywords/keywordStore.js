import pool from "../db/pool.js";

const defaultRules = [
  { keyword: "malayalam", action: "include", description: "Include Malayalam language topics." },
  { keyword: "mal", action: "include", description: "Include the short Malayalam language tag." },
  { keyword: "tamil", action: "include", description: "Include Tamil language topics." },
  { keyword: "tam", action: "include", description: "Include the short Tamil language tag." },
  { keyword: "hindi", action: "include", description: "Include Hindi language topics." },
  { keyword: "hin", action: "include", description: "Include the short Hindi language tag." },
  { keyword: "predvd", action: "exclude", overrideKeywords: ["malayalam", "mal"], description: "Exclude PreDVD topics unless a Malayalam keyword is also present." },
  { keyword: "english", action: "exclude", overrideKeywords: ["malayalam"], description: "Exclude English topics unless Malayalam is also present." },
  { keyword: "eng", action: "exclude", overrideKeywords: ["mal"], description: "Exclude the short English tag unless the Malayalam tag is also present." },
  { keyword: "chi", action: "exclude", description: "Exclude Chinese language topics." },
  { keyword: "kannada", action: "exclude", overrideKeywords: ["malayalam", "mal", "tamil", "tam", "hindi", "hin"], description: "Exclude Kannada topics unless an included language keyword is also present." },
  { keyword: "kan", action: "exclude", overrideKeywords: ["malayalam", "mal", "tamil", "tam", "hindi", "hin"], description: "Exclude the short Kannada tag unless an included language keyword is also present." },
  { keyword: "telugu", action: "exclude", overrideKeywords: ["malayalam", "mal", "tamil", "tam", "hindi", "hin"], description: "Exclude Telugu topics unless an included language keyword is also present." }
];

let initialized;

export async function ensureKeywordRulesTable() {
  initialized ??= initializeTable();
  try {
    await initialized;
  } catch (error) {
    initialized = undefined;
    throw error;
  }
}

async function initializeTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS keyword_rules (
      id BIGSERIAL PRIMARY KEY,
      keyword TEXT NOT NULL UNIQUE,
      action TEXT NOT NULL CHECK (action IN ('include', 'exclude')),
      override_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
      description TEXT NOT NULL DEFAULT '',
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  const count = await pool.query("SELECT COUNT(*)::int AS count FROM keyword_rules");
  if (count.rows[0].count === 0) {
    for (const rule of defaultRules) {
      await pool.query(
        `INSERT INTO keyword_rules (keyword, action, override_keywords, description)
         VALUES ($1, $2, $3::jsonb, $4) ON CONFLICT (keyword) DO NOTHING`,
        [rule.keyword, rule.action, JSON.stringify(rule.overrideKeywords || []), rule.description]
      );
    }
  }
}

function mapRule(row) {
  return {
    _id: String(row.id),
    keyword: row.keyword,
    action: row.action,
    overrideKeywords: row.override_keywords,
    description: row.description,
    enabled: row.enabled
  };
}

export async function listKeywordRules() {
  await ensureKeywordRulesTable();
  const result = await pool.query("SELECT * FROM keyword_rules ORDER BY keyword");
  return result.rows.map(mapRule);
}

export async function getEnabledKeywordRules() {
  await ensureKeywordRulesTable();
  const result = await pool.query("SELECT * FROM keyword_rules WHERE enabled = TRUE");
  return result.rows.map(mapRule);
}

export async function createKeywordRule(input) {
  await ensureKeywordRulesTable();
  const rule = normalizeRule(input);
  const result = await pool.query(
    `INSERT INTO keyword_rules (keyword, action, override_keywords, description, enabled)
     VALUES ($1, $2, $3::jsonb, $4, $5) RETURNING *`,
    [rule.keyword, rule.action, JSON.stringify(rule.overrideKeywords), rule.description, rule.enabled]
  );
  return mapRule(result.rows[0]);
}

export async function updateKeywordRule(id, input) {
  await ensureKeywordRulesTable();
  const rule = normalizeRule(input);
  const result = await pool.query(
    `UPDATE keyword_rules SET keyword = $1, action = $2, override_keywords = $3::jsonb,
       description = $4, enabled = $5, updated_at = CURRENT_TIMESTAMP
     WHERE id = $6 RETURNING *`,
    [rule.keyword, rule.action, JSON.stringify(rule.overrideKeywords), rule.description, rule.enabled, id]
  );
  return result.rows[0] ? mapRule(result.rows[0]) : null;
}

export async function deleteKeywordRule(id) {
  await ensureKeywordRulesTable();
  const result = await pool.query("DELETE FROM keyword_rules WHERE id = $1", [id]);
  return result.rowCount > 0;
}

function normalizeRule(input) {
  const keyword = String(input.keyword || "").trim().toLowerCase();
  const action = input.action;
  if (!keyword) throw new Error("Keyword is required");
  if (!/[a-z0-9]+/i.test(keyword)) throw new Error("Keyword must contain letters or numbers");
  if (!["include", "exclude"].includes(action)) throw new Error("Action must be include or exclude");
  const overrideKeywords = Array.isArray(input.overrideKeywords)
    ? [...new Set(input.overrideKeywords.map(value => String(value).trim().toLowerCase()).filter(Boolean))]
    : [];
  return {
    keyword,
    action,
    overrideKeywords: action === "exclude" ? overrideKeywords : [],
    description: String(input.description || "").trim(),
    enabled: input.enabled !== false
  };
}

export function matchesKeywordRules(content, enabledRules) {
  const normalized = String(content).toLowerCase().replace(/-/g, " ");
  const matches = enabledRules.filter(rule => new RegExp(`\\b${escapeRegex(rule.keyword)}\\b`, "i").test(normalized));
  const includes = matches.filter(rule => rule.action === "include");
  const excludes = matches.filter(rule => rule.action === "exclude");
  const included = includes.length > 0;
  const excluded = excludes.some(rule =>
    !(rule.overrideKeywords || []).some(keyword => new RegExp(`\\b${escapeRegex(keyword)}\\b`, "i").test(normalized))
  );
  return included && !excluded;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
