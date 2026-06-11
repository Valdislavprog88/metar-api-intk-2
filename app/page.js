const exampleResponse = {
  temperature: "24 °C",
  wind: "4 м/с, ВЮВ",
  temp_status: "ясно",
  temperature_celsius: 24,
  wind_speed_mps: 4,
  wind_direction_degrees: 110,
  wind_direction_text: "ВЮВ",
  weather_status: "ясно",
};

export default function HomePage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        margin: 0,
        fontFamily: "Georgia, serif",
        background:
          "radial-gradient(circle at top, #dfefff 0%, #b6d4f0 35%, #6a8fb5 100%)",
        color: "#10253d",
      }}
    >
      <div
        style={{
          maxWidth: 880,
          margin: "0 auto",
          padding: "72px 24px",
        }}
      >
        <h1 style={{ fontSize: "clamp(2.2rem, 5vw, 4rem)", marginBottom: 16 }}>
          Sheremetyevo METAR Weather API
        </h1>
        <p style={{ fontSize: "1.1rem", lineHeight: 1.6, maxWidth: 680 }}>
          Сервис отдает текущую погоду по METAR аэропорта Шереметьево и держит
          кеш 1 час, чтобы не дергать источник на каждый запрос.
        </p>
        <div
          style={{
            marginTop: 32,
            padding: 24,
            borderRadius: 20,
            background: "rgba(255,255,255,0.72)",
            boxShadow: "0 24px 50px rgba(16,37,61,0.12)",
            backdropFilter: "blur(14px)",
          }}
        >
          <p style={{ marginTop: 0 }}>
            Эндпоинты: <code>/api/weather</code>, <code>/weather</code>,{" "}
            <code>/weather_api</code>
          </p>
          <p>Пример ответа:</p>
          <pre
            style={{
              overflowX: "auto",
              padding: 20,
              borderRadius: 16,
              background: "#10253d",
              color: "#f3f7fb",
            }}
          >
            {JSON.stringify(exampleResponse, null, 2)}
          </pre>
        </div>
      </div>
    </main>
  );
}
