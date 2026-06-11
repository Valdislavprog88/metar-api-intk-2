import { unstable_cache } from "next/cache";

const METAR_SOURCE_URL = "https://metartaf.ru/UUEE.json";
const ONE_HOUR_IN_SECONDS = 60 * 60;
const ONE_HOUR_IN_MS = ONE_HOUR_IN_SECONDS * 1000;
const CORE_SKIP_TOKENS = new Set([
  "METAR",
  "SPECI",
  "AUTO",
  "COR",
  "NOSIG",
  "TEMPO",
  "BECMG",
]);

let memoryCache = {
  expiresAt: 0,
  payload: null,
};

const DIRECTION_LABELS = [
  "С",
  "ССВ",
  "СВ",
  "ВСВ",
  "В",
  "ВЮВ",
  "ЮВ",
  "ЮЮВ",
  "Ю",
  "ЮЮЗ",
  "ЮЗ",
  "ЗЮЗ",
  "З",
  "ЗСЗ",
  "СЗ",
  "ССЗ",
];

const WEATHER_PRIORITY = [
  { code: "TS", status: "гроза" },
  { code: "GR", status: "град" },
  { code: "GS", status: "град" },
  { code: "FZRA", status: "ледяной дождь" },
  { code: "FZDZ", status: "ледяной дождь" },
  { code: "SN", status: "снег" },
  { code: "RA", status: "дождь" },
  { code: "DZ", status: "моросящий дождь" },
  { code: "FG", status: "плотный туман" },
  { code: "BR", status: "туман" },
  { code: "HZ", status: "туман" },
  { code: "DU", status: "туман" },
];

function extractReportLine(rawMetarBlock) {
  return rawMetarBlock
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.startsWith("METAR ") || line.startsWith("SPECI "));
}

function parseObservationTimestamp(rawMetarBlock, reportLine) {
  const [issuedAt] = rawMetarBlock.split("\n");
  const metartafIssuedAt = issuedAt?.trim();
  const reportMatch = reportLine.match(/\b(\d{2})(\d{2})(\d{2})Z\b/);

  return {
    issued_at: metartafIssuedAt || null,
    report_time_utc: reportMatch
      ? `${reportMatch[1]} day, ${reportMatch[2]}:${reportMatch[3]} UTC`
      : null,
  };
}

function parseTemperature(token) {
  const match = token.match(/^(M?\d{2})\/(M?\d{2}|\/\/)$/);

  if (!match) {
    return null;
  }

  return Number.parseInt(match[1].replace("M", "-"), 10);
}

function parseWind(token) {
  const match = token.match(/^(\d{3}|VRB)(\d{2,3})(G\d{2,3})?(MPS|KT)$/);

  if (!match) {
    return null;
  }

  const [, directionRaw, speedRaw, gustRaw, unit] = match;
  const speed = Number.parseInt(speedRaw, 10);
  const gust = gustRaw ? Number.parseInt(gustRaw.slice(1), 10) : null;
  const speedMps =
    unit === "KT" ? Number((speed * 0.514444).toFixed(1)) : speed;
  const gustMps =
    gust === null
      ? null
      : unit === "KT"
        ? Number((gust * 0.514444).toFixed(1))
        : gust;

  if (directionRaw === "VRB") {
    return {
      speedMps,
      gustMps,
      directionDegrees: null,
      directionText: "переменный",
    };
  }

  const directionDegrees = Number.parseInt(directionRaw, 10);
  const directionIndex = Math.round(directionDegrees / 22.5) % 16;

  return {
    speedMps,
    gustMps,
    directionDegrees,
    directionText: DIRECTION_LABELS[directionIndex],
  };
}

function isCloudToken(token) {
  return /^(FEW|SCT|BKN|OVC|VV)\d{3}[A-Z]{0,3}$/.test(token);
}

function isWeatherToken(token) {
  if (CORE_SKIP_TOKENS.has(token)) {
    return false;
  }

  if (/^[A-Z]{4}$/.test(token) || /\d/.test(token)) {
    return false;
  }

  return /^[-+]?VC?([A-Z]{2,})+$/.test(token) && !isCloudToken(token);
}

function parseWeatherStatus(tokens) {
  const joinedTokens = tokens.join(" ");

  if (joinedTokens.includes("TS")) {
    if (joinedTokens.includes("RA") || joinedTokens.includes("DZ")) {
      return "гроза с дождем";
    }

    return "гроза";
  }

  if (joinedTokens.includes("GR") || joinedTokens.includes("GS")) {
    return "град";
  }

  if (joinedTokens.includes("FZRA") || joinedTokens.includes("FZDZ")) {
    return "ледяной дождь";
  }

  for (const token of tokens) {
    if (token.includes("SN")) {
      if (token.startsWith("+")) {
        return "сильный снег";
      }

      if (token.startsWith("-")) {
        return "небольшой снег";
      }

      return "снег";
    }

    if (token.includes("SH") && token.includes("RA")) {
      if (token.startsWith("+")) {
        return "ливень";
      }

      if (token.startsWith("-")) {
        return "небольшой проливной дождь";
      }

      return "проливной дождь";
    }

    if (token.includes("RA")) {
      if (token.startsWith("+")) {
        return "ливень";
      }

      if (token.startsWith("-")) {
        return "легкий дождь";
      }

      return "дождь";
    }

    if (token.includes("DZ")) {
      if (token.startsWith("+")) {
        return "сильный моросящий дождь";
      }

      if (token.startsWith("-")) {
        return "слабый моросящий дождь";
      }

      return "моросящий дождь";
    }

    if (token.includes("FG")) {
      return "плотный туман";
    }

    if (token.includes("BR") || token.includes("HZ") || token.includes("DU")) {
      return "туман";
    }
  }

  if (
    tokens.includes("CAVOK") ||
    tokens.includes("SKC") ||
    tokens.includes("CLR") ||
    tokens.includes("NSC") ||
    tokens.includes("NCD")
  ) {
    return "ясно";
  }

  if (tokens.some((token) => token.startsWith("FEW"))) {
    return "небольшая облачность";
  }

  if (tokens.some((token) => token.startsWith("SCT"))) {
    return "рассеянные облака";
  }

  if (tokens.some((token) => token.startsWith("BKN"))) {
    return "облачно";
  }

  if (tokens.some((token) => token.startsWith("OVC") || token.startsWith("VV"))) {
    return "пасмурно";
  }

  for (const rule of WEATHER_PRIORITY) {
    if (joinedTokens.includes(rule.code)) {
      return rule.status;
    }
  }

  return "ясно";
}

function extractCoreTokens(reportLine) {
  const rawTokens = reportLine.split(/\s+/);
  const coreTokens = [];

  for (const token of rawTokens) {
    if (token === "RMK" || token === "TEMPO" || token === "BECMG") {
      break;
    }

    coreTokens.push(token);
  }

  return coreTokens;
}

function parseMetarPayload(sourcePayload) {
  const reportLine = extractReportLine(sourcePayload.metar);

  if (!reportLine) {
    throw new Error("METAR report line was not found in source payload.");
  }

  const coreTokens = extractCoreTokens(reportLine);
  const temperatureToken = coreTokens.find((token) =>
    /^(M?\d{2})\/(M?\d{2}|\/\/)$/.test(token),
  );
  const windToken = coreTokens.find((token) =>
    /^(\d{3}|VRB)(\d{2,3})(G\d{2,3})?(MPS|KT)$/.test(token),
  );
  const weatherTokens = coreTokens.filter(isWeatherToken);
  const weatherStatus = parseWeatherStatus(coreTokens);
  const temperatureCelsius = temperatureToken
    ? parseTemperature(temperatureToken)
    : null;
  const wind = windToken ? parseWind(windToken) : null;
  const windLegacy =
    wind === null
      ? "? м/с"
      : wind.directionText === "переменный"
        ? `${wind.speedMps} м/с, переменный`
        : `${wind.speedMps} м/с, ${wind.directionText}`;
  const timestamps = parseObservationTimestamp(sourcePayload.metar, reportLine);

  return {
    icao: sourcePayload.icao,
    station_name: sourcePayload.name,
    source_url: METAR_SOURCE_URL,
    raw_metar: sourcePayload.metar,
    metar_report: reportLine,
    observed_at: timestamps.issued_at,
    report_time_utc: timestamps.report_time_utc,
    temperature: temperatureCelsius === null ? "? °C" : `${temperatureCelsius} °C`,
    wind: windLegacy,
    temp_status: weatherStatus,
    temperature_celsius: temperatureCelsius,
    wind_speed_mps: wind?.speedMps ?? null,
    wind_gust_mps: wind?.gustMps ?? null,
    wind_direction_degrees: wind?.directionDegrees ?? null,
    wind_direction_text: wind?.directionText ?? null,
    weather_status: weatherStatus,
    weather_tokens: weatherTokens,
  };
}

const getCachedRemotePayload = unstable_cache(
  async () => {
    const response = await fetch(METAR_SOURCE_URL, {
      next: { revalidate: ONE_HOUR_IN_SECONDS },
      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`METAR source request failed with status ${response.status}.`);
    }

    return response.json();
  },
  ["uuee-metar-source"],
  { revalidate: ONE_HOUR_IN_SECONDS },
);

export async function getSheremetyevoWeather() {
  const now = Date.now();

  if (memoryCache.payload && memoryCache.expiresAt > now) {
    return memoryCache.payload;
  }

  const sourcePayload = await getCachedRemotePayload();
  const parsedWeather = parseMetarPayload(sourcePayload);
  const payload = {
    ...parsedWeather,
    cached_at: new Date(now).toISOString(),
    cache_expires_at: new Date(now + ONE_HOUR_IN_MS).toISOString(),
    cache_ttl_seconds: ONE_HOUR_IN_SECONDS,
  };

  memoryCache = {
    payload,
    expiresAt: now + ONE_HOUR_IN_MS,
  };

  return payload;
}
