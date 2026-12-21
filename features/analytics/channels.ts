/** Sorts a visit's source (a site name or a utm tag) into a plain bucket. AI is checked first so gemini.google.com counts as AI. */
export function channelOf(source: string): string {
  const s = source.toLowerCase();
  if (!s || s === "direct") return "Direct or hidden";
  if (/chatgpt|openai|perplexity|claude|anthropic|gemini|copilot|meta\.ai|you\.com|phind|deepseek|mistral|grok/.test(s)) return "AI assistants";
  if (/google|bing|duckduckgo|yahoo|ecosia|baidu|yandex|search\.brave|startpage|qwant/.test(s)) return "Search engines";
  if (/instagram|facebook|^fb|threads|tiktok|pinterest|reddit|linkedin|twitter|^x\.com|^t\.co$|bsky|mastodon|youtube/.test(s)) return "Social media";
  if (/mail|newsletter|outlook|substack/.test(s)) return "Email";
  return "Other websites";
}
