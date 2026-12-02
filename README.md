# Good Outside

A weather app for answering a more useful question than “What’s the temperature?” Choose a city and an activity—walk, run, cycle or picnic—to find a sunny, comfortable forecast window in the next 36 hours. Recommendations explain their score using temperature, rain probability, wind and UV. The app also includes live air-quality context, saved places, an hourly outlook and a seven-day forecast.

## Technology

- **React 18 and Vite** power the responsive, accessible single-page interface.
- **Django** provides validated city-search and weather JSON endpoints.
- **Open-Meteo** supplies the forecast, geocoding and optional current air-quality data; the app needs an internet connection.
- Location selection is opt-in; the selected location and saved places stay in the browser’s `localStorage`.

## Start the app

Open two terminal windows in the project directory. Install [Node.js](https://nodejs.org/) and Python 3.10 or newer if they are not already available.

### Terminal 1: install and start Django

```powershell
py -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py runserver
```

If PowerShell blocks virtual environment activation, allow it for this terminal with `Set-ExecutionPolicy -Scope Process Bypass`, then run `.venv\Scripts\Activate.ps1` again.

### Terminal 2: start React

```powershell
npm install
npm run dev
```

Open the Vite address shown in the terminal (normally `http://localhost:5173`). Vite forwards `/api/` requests to Django on port 8000. For a deployed frontend, set `CORS_ALLOWED_ORIGINS` and `DJANGO_ALLOWED_HOSTS` to the correct frontend and API domains and set `DJANGO_DEBUG=false`.

## API

- `GET /api/health/` — service status.
- `GET /api/search/?q=Lisbon` — matching places.
- `GET /api/weather/?latitude=38.72&longitude=-9.14&unit=celsius` — current conditions, hourly and daily forecasts, and air quality.

## Interpreting the planner

Good-time scores are a transparent planning aid. They compare forecast apparent temperature with a comfort range for the selected activity and account for rain chance, wind and UV. The site looks for daylight hours where possible and shows the reasons for a recommendation. It is a weather-comfort guide, not an emergency alert or medical recommendation. Weather and air-quality coverage can vary by location.
