import { buildWeatherResponse } from "@/lib/weather-response";

export const runtime = "nodejs";
export const dynamic = "force-static";
export const revalidate = 3600;

export async function GET() {
  return buildWeatherResponse();
}
