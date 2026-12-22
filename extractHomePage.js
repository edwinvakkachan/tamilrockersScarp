import axios from "axios";
import { load } from "cheerio";
import { getBaseUrl } from "./getBaseUrlFromDB.js";
import { delay } from "./delay.js";
import { getEnabledKeywordRules, matchesKeywordRules } from "./keywords/keywordStore.js";





export async function scrapeMalayalamLinks() {
  try {
    const BASE_URL = await getBaseUrl();

console.log(`🍷 current domain is: ${BASE_URL}`);

    const { data } = await axios.get(BASE_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0"
      },
      timeout: 10000
    });
    const $ = load(data);
    const keywordRules = await getEnabledKeywordRules();

    const links = new Set();

$("a[href]").each((_, element) => {
  const rawHref = $(element).attr("href");
  if (!rawHref) return;

  // Convert relative URL to absolute
  const href = rawHref.startsWith("/")
    ? new URL(rawHref, BASE_URL).href
    : rawHref;

  const lowerHref = href.toLowerCase();

const anchorText = $(element).text().toLowerCase();

const prevTitle = $(element)
  .closest("strong")
  .prev()
  .text()
  .toLowerCase();

const text = `${prevTitle} ${anchorText}`;


  // Must be topic page
  if (!lowerHref.includes("/forums/topic/")) return;



  const searchableContent = `${text} ${lowerHref}`;
  if (!matchesKeywordRules(searchableContent, keywordRules)) return;

  links.add(href);
});
  
    console.log(`\nTotal Found: ${links.size}`);
    await delay(1000,true);
    return links;

  } catch (error) {
    console.error("Error:", error.message);
  }
}
