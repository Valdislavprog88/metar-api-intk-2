import { getSheremetyevoWeather } from "@/lib/metar";

export async function buildWeatherResponse() {
  try {
    const weather = await getSheremetyevoWeather();

    return Response.json(weather, {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    return Response.json(
      {
        error: "Failed to load METAR weather data.",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 502 },
    );
  }
}
