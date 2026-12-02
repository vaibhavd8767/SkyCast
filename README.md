# Current Weather

A responsive, teal-and-cyan weather dashboard. Search for a city or request the device’s location to see current conditions, the next 24 hours, a seven-day forecast, sunrise/sunset, rain chance, wind, humidity, and UV index. The project overview, libraries, and roadmap are also included in the editable notes field in the app.

## Run

Open `index.html` in a modern browser and connect to the internet. City search and weather use Open-Meteo APIs. GPS asks for permission and requires a secure context in browsers that enforce the Geolocation API security rule; use HTTPS or localhost if opening the file directly does not allow location.

## Libraries and services

- HTML, CSS, and vanilla JavaScript: no npm packages or third-party UI libraries.
- Browser Geolocation API: opt-in location lookup.
- [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api): city name search.
- [Open-Meteo Forecast API](https://open-meteo.com/en/docs): current, hourly, and daily weather data.
- `localStorage`: last selected coordinates and editable project notes stay in this browser.

The app sends the chosen city query to the geocoding service, then requests weather for its coordinates. With GPS, it requests weather for the coordinates after the browser permission prompt. Location preferences are stored locally. Weather data requires internet and may be unavailable when the provider or connection is down. Review Open-Meteo’s [terms](https://open-meteo.com/en/terms) before commercial use.

## Roadmap

1. **MVP — included:** location search, GPS, current conditions, hourly and seven-day forecast, C/F toggle, responsive layout, error messaging, saved last location, and editable project brief.
2. **Reliability:** retry and backoff, better stale-data handling, and locale-aware unit display.
3. **More weather tools:** saved places, severe-weather notices, charts, and detailed precipitation/wind views.
4. **Offline resilience:** cache the app shell and show the last forecast when offline; live weather still needs a connection.
5. **Release readiness:** browser/device checks, accessibility review, location privacy review, and HTTPS deployment.

GPS support depends on browser permission and secure-context policy. Forecasts are model estimates and should not be treated as emergency alerts.
