export const metadata = {
  title: "Sheremetyevo METAR Weather API",
  description: "Hourly cached weather API based on UUEE METAR reports.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
