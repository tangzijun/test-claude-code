import { tool } from "ai";
import { z } from "zod/v3";

export const webSearchTool = tool({
  description:
    "Search the web for current information. Use this when the user asks about recent events, real-time data, or anything that may require up-to-date information.",
  inputSchema: z.object({
    query: z.string().describe("The search query"),
  }),
  execute: async ({ query }) => {
    const apiKey = process.env.TAVILY_API_KEY;
    if (!apiKey) {
      return { error: "Web search is not configured" };
    }
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        query,
        max_results: 5,
        search_depth: "basic",
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      return { error: `Search failed: ${res.status}` };
    }
    const data = await res.json();
    return {
      results: (data.results ?? []).map(
        (r: { title: string; url: string; content: string }) => ({
          title: r.title,
          url: r.url,
          content: r.content,
        })
      ),
    };
  },
});

export const fetchUrlTool = tool({
  description:
    "Fetch the content of a web page and extract its main text. Use this when the user shares a URL and wants you to read or summarize its content.",
  inputSchema: z.object({
    url: z.string().url().describe("The URL to fetch"),
  }),
  execute: async ({ url }) => {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; SkillsBot/1.0; +https://skills.hztgwm.com)",
        },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) {
        return { error: `Failed to fetch: ${res.status}` };
      }
      const contentType = res.headers.get("content-type") ?? "";
      if (!contentType.includes("text/")) {
        return { error: `Unsupported content type: ${contentType}` };
      }
      const html = await res.text();
      const text = html
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 20000);
      return { url, content: text };
    } catch (err) {
      return {
        error: `Fetch error: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  },
});

export const weatherTool = tool({
  description:
    "Get current weather and forecast for a location. Use this when the user asks about weather conditions.",
  inputSchema: z.object({
    location: z.string().describe("City name, e.g. 杭州, Beijing, Tokyo"),
  }),
  execute: async ({ location }) => {
    // Open-Meteo geocoding to resolve city name to coordinates
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=zh`,
      { signal: AbortSignal.timeout(5000) }
    ).catch(() => null);
    if (!geoRes || !geoRes.ok) {
      return { error: "Failed to resolve location" };
    }
    const geoData = await geoRes.json();
    const place = geoData.results?.[0];
    if (!place) {
      return { error: `Location not found: ${location}` };
    }
    const { latitude, longitude, name, country } = place;

    // Open-Meteo weather API (free, no key needed)
    const weatherRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!weatherRes.ok) {
      return { error: `Weather API failed: ${weatherRes.status}` };
    }
    const w = await weatherRes.json();
    const wmoDescriptions: Record<number, string> = {
      0: "晴", 1: "大部晴", 2: "多云", 3: "阴",
      45: "雾", 48: "雾凇", 51: "小毛毛雨", 53: "毛毛雨", 55: "大毛毛雨",
      61: "小雨", 63: "中雨", 65: "大雨", 71: "小雪", 73: "中雪", 75: "大雪",
      80: "小阵雨", 81: "中阵雨", 82: "大阵雨", 85: "小阵雪", 86: "大阵雪",
      95: "雷暴", 96: "雷暴伴冰雹", 99: "强雷暴伴冰雹",
    };
    const describeCode = (code: number) => wmoDescriptions[code] ?? `未知(${code})`;

    return {
      location: `${name}, ${country}`,
      current: {
        temperature: `${w.current.temperature_2m}°C`,
        feelsLike: `${w.current.apparent_temperature}°C`,
        humidity: `${w.current.relative_humidity_2m}%`,
        wind: `${w.current.wind_speed_10m} km/h`,
        condition: describeCode(w.current.weather_code),
      },
      forecast: w.daily.time.map((date: string, i: number) => ({
        date,
        condition: describeCode(w.daily.weather_code[i]),
        high: `${w.daily.temperature_2m_max[i]}°C`,
        low: `${w.daily.temperature_2m_min[i]}°C`,
      })),
    };
  },
});

export const calculatorTool = tool({
  description:
    "Evaluate a mathematical expression and return the precise result. Use this for arithmetic, unit conversions, percentages, and any calculation that needs to be exact.",
  inputSchema: z.object({
    expression: z
      .string()
      .describe("A mathematical expression to evaluate, e.g. '(3.14 * 25) / 7', '2 ** 10', 'Math.sqrt(144)'"),
  }),
  execute: async ({ expression }) => {
    try {
      // Only allow safe math characters and Math functions
      if (/[^0-9+\-*/().,%^ \tMathsqrtcbrtlogpowsincostanatanceilflooroundabsminmaxPIE\d]/i.test(expression)) {
        return { error: "Expression contains disallowed characters" };
      }
      const sanitized = expression
        .replace(/\^/g, "**")
        .replace(/(\d)%/g, "($1/100)");
      // eslint-disable-next-line no-new-func
      const result = new Function(`"use strict"; return (${sanitized})`)();
      if (typeof result !== "number" || !isFinite(result)) {
        return { error: "Expression did not produce a valid number" };
      }
      return { expression, result };
    } catch {
      return { error: "Failed to evaluate expression" };
    }
  },
});

export const builtInTools = {
  web_search: webSearchTool,
  fetch_url: fetchUrlTool,
  weather: weatherTool,
  calculator: calculatorTool,
};
