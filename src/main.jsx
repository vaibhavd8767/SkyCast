import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, ArrowRight, CalendarDays, Check, ChevronRight, Cloud, CloudDrizzle,
  CloudFog, CloudLightning, CloudRain, CloudSnow, Compass, Droplets, LocateFixed,
  MapPin, Search, Sun, Sunrise, Sunset, Umbrella, Wind, X,
} from 'lucide-react';
import './style.css';

const STORAGE = 'good-outside-location-v1';
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const GEOCODING_API = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_API = 'https://api.open-meteo.com/v1/forecast';
const AIR_API = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const ACTIVITIES = [
  { id: 'walk', name: 'Walk', emoji: '🚶', ideal: [12, 26], rain: 35, wind: 38, uv: 8 },
  { id: 'run', name: 'Run', emoji: '🏃', ideal: [9, 21], rain: 25, wind: 30, uv: 7 },
  { id: 'bike', name: 'Cycle', emoji: '🚲', ideal: [11, 25], rain: 15, wind: 24, uv: 7 },
  { id: 'picnic', name: 'Picnic', emoji: '🧺', ideal: [18, 29], rain: 15, wind: 22, uv: 7 },
];

function conditions(code, isDay = 1) {
  if (code === 0) return { label: isDay ? 'Clear skies' : 'Clear night', Icon: Sun };
  if (code === 1) return { label: 'Mostly clear', Icon: Sun };
  if (code === 2) return { label: 'Partly cloudy', Icon: Cloud };
  if (code === 3) return { label: 'Cloudy', Icon: Cloud };
  if ([45, 48].includes(code)) return { label: 'Foggy', Icon: CloudFog };
  if ([51, 53, 55, 56, 57].includes(code)) return { label: 'Drizzle', Icon: CloudDrizzle };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { label: 'Rain', Icon: CloudRain };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: 'Snow', Icon: CloudSnow };
  if ([95, 96, 99].includes(code)) return { label: 'Thunderstorms', Icon: CloudLightning };
  return { label: 'Changeable', Icon: Cloud };
}

function localDate(value, zone, options) {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: zone }).format(new Date(value));
}

function timeOnly(value, zone) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', timeZone: zone }).format(new Date(value));
}

async function readJson(response, fallback) {
  const type = response.headers.get('content-type') || '';
  if (!type.includes('application/json')) {
    throw new Error(response.status === 404
      ? 'Weather API route not found. Check the Vercel API deployment configuration.'
      : fallback);
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || data.reason || fallback);
  return data;
}

async function fetchWeather(latitude, longitude, selectedUnit) {
  if (API_BASE) {
    const params = new URLSearchParams({ latitude, longitude, unit: selectedUnit });
    return readJson(await fetch(`${API_BASE}/api/weather/?${params}`), 'Unable to load live weather. Please try again.');
  }
  const params = new URLSearchParams({
    latitude, longitude, temperature_unit: selectedUnit,
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m',
    hourly: 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,uv_index',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max',
    forecast_days: 7, timezone: 'auto', wind_speed_unit: 'kmh',
  });
  const data = await readJson(await fetch(`${WEATHER_API}?${params}`), 'Live weather is temporarily unavailable.');
  try {
    const airParams = new URLSearchParams({ latitude, longitude, current: 'us_aqi,european_aqi,pm2_5,pm10', timezone: 'auto' });
    const airResponse = await fetch(`${AIR_API}?${airParams}`);
    if (airResponse.ok) data.air_quality = (await readJson(airResponse, 'Air quality unavailable.')).current || {};
  } catch { /* Forecast remains useful when air-quality data is unavailable. */ }
  return data;
}

function evaluate(hour, activity, unit) {
  if (!hour) return { score: 0, reasons: ['Forecast details unavailable'] };
  const t = hour.temperature_2m;
  const feels = hour.apparent_temperature ?? t;
  const rain = hour.precipitation_probability ?? 0;
  const wind = hour.wind_speed_10m ?? 0;
  const uv = hour.uv_index ?? 0;
  let score = 100;
  const reasons = [];
  const ideal = activity.ideal.map((value) => unit === 'fahrenheit' ? (value * 9 / 5) + 32 : value);
  if (feels < ideal[0]) { score -= Math.min(28, (ideal[0] - feels) * 2.2); reasons.push(`Feels chilly at ${Math.round(feels)}°`); }
  else if (feels > ideal[1]) { score -= Math.min(34, (feels - ideal[1]) * 2.8); reasons.push(`Feels warm at ${Math.round(feels)}°`); }
  else reasons.push('Comfortable temperature');
  if (rain >= activity.rain) { score -= Math.min(50, (rain - activity.rain) * 1.15); reasons.push(`${rain}% chance of rain`); }
  else if (rain >= 15) reasons.push(`Light rain chance at ${rain}%`);
  else reasons.push('Little chance of rain');
  if (wind >= activity.wind) { score -= Math.min(27, (wind - activity.wind) * 1.1); reasons.push(`Breezy at ${Math.round(wind)} km/h`); }
  else if (wind >= activity.wind * 0.65) reasons.push(`Some wind at ${Math.round(wind)} km/h`);
  if (uv >= activity.uv) { score -= Math.min(20, (uv - activity.uv + 1) * 3.5); reasons.push(`UV ${Math.round(uv)} — shade recommended`); }
  return { score: Math.max(0, Math.min(100, Math.round(score))), reasons: reasons.slice(0, 3) };
}

function verdict(score) {
  if (score >= 79) return { label: 'Lovely outside', color: 'green' };
  if (score >= 56) return { label: 'Worth stepping out', color: 'gold' };
  return { label: 'Maybe find a better time', color: 'pink' };
}

function App() {
  const [unit, setUnit] = useState('celsius');
  const [placeQuery, setPlaceQuery] = useState('');
  const [location, setLocation] = useState(() => { try { return JSON.parse(localStorage.getItem(STORAGE) || 'null'); } catch { return null; } });
  const [weather, setWeather] = useState(null);
  const [selected, setSelected] = useState('walk');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [matches, setMatches] = useState([]);
  const [searching, setSearching] = useState(false);
  const [stamp, setStamp] = useState('');
  const [savedPlaces, setSavedPlaces] = useState(() => { try { return JSON.parse(localStorage.getItem('good-outside-saved-v1') || '[]'); } catch { return []; } });
  const [toast, setToast] = useState('');
  const input = useRef(null);
  const isF = unit === 'fahrenheit';
  const temp = (value) => value == null ? '—' : `${Math.round(value)}°${isF ? 'F' : 'C'}`;
  const showToast = (message) => { setToast(message); window.clearTimeout(showToast.timer); showToast.timer = window.setTimeout(() => setToast(''), 2500); };

  const loadWeather = async (place, selectedUnit = unit) => {
    setLocation(place);
    localStorage.setItem(STORAGE, JSON.stringify(place));
    setLoading(true); setError('');
    try {
      const data = await fetchWeather(place.latitude, place.longitude, selectedUnit);
      setWeather(data); setStamp(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
    } catch (err) { setError(err.message || 'Can’t reach your forecast right now.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (location) loadWeather(location); }, []);
  useEffect(() => { if (location && weather) loadWeather(location, unit); }, [unit]);

  const search = async (event) => {
    event?.preventDefault();
    const query = placeQuery.trim();
    if (query.length < 2) { showToast('Add a city or town name to search.'); return; }
    setSearching(true); setError('');
    try {
      const response = API_BASE
        ? await fetch(`${API_BASE}/api/search/?q=${encodeURIComponent(query)}`)
        : await fetch(`${GEOCODING_API}?${new URLSearchParams({ name: query, count: '7', language: 'en', format: 'json' })}`);
      const data = await readJson(response, 'Location search is temporarily unavailable.');
      setMatches(data.results || []);
      if (!data.results?.length) showToast('No places found. Try a nearby city.');
    } catch (err) { setError(err.message); }
    finally { setSearching(false); }
  };

  const choosePlace = (result) => {
    const next = { name: result.name, admin: result.admin1, country: result.country, latitude: result.latitude, longitude: result.longitude, timezone: result.timezone || 'auto' };
    setPlaceQuery(''); setMatches([]); loadWeather(next);
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) { showToast('Location is not available in this browser.'); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => choosePlace({ name: 'My location', latitude: coords.latitude, longitude: coords.longitude, timezone: 'auto' }), (err) => showToast(err.code === 1 ? 'Location permission declined. Try searching for a city.' : 'Could not find your location. Try searching for a city.'), { timeout: 12000, maximumAge: 300000 });
  };

  const savePlace = () => {
    if (!location) return;
    const exists = savedPlaces.some((place) => place.latitude === location.latitude && place.longitude === location.longitude);
    const next = exists ? savedPlaces.filter((place) => place.latitude !== location.latitude || place.longitude !== location.longitude) : [location, ...savedPlaces].slice(0, 5);
    setSavedPlaces(next); localStorage.setItem('good-outside-saved-v1', JSON.stringify(next));
    showToast(exists ? 'Removed from saved places.' : 'Place saved for next time.');
  };

  const activities = useMemo(() => {
    if (!weather?.hourly?.time) return [];
    const now = new Date();
    const zonedParts = new Intl.DateTimeFormat('en-CA', { timeZone: weather.timezone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
    const zoned = Object.fromEntries(zonedParts.map(({ type, value }) => [type, value]));
    const localNow = `${zoned.year}-${zoned.month}-${zoned.day}T${zoned.hour}:${zoned.minute}`;
    const localNowMs = Date.parse(`${localNow}:00Z`);
    const hourIndices = weather.hourly.time.map((value, index) => ({ value, index, date: new Date(value), fromNow: Date.parse(`${value}:00Z`) - localNowMs }))
      .filter(({ fromNow }) => fromNow >= -30 * 60 * 1000)
      .filter(({ fromNow }) => fromNow < 36 * 60 * 60 * 1000);
    const light = hourIndices.filter(({ value }) => {
      const sunrise = weather.daily.sunrise.find((time) => value.slice(0, 10) === time.slice(0, 10));
      const sunset = weather.daily.sunset.find((time) => value.slice(0, 10) === time.slice(0, 10));
      return sunrise && sunset && value >= sunrise.slice(0, 16) && value <= sunset.slice(0, 16);
    });
    const candidates = light.length >= 3 ? light : hourIndices;
    return ACTIVITIES.map((activity) => ({
      ...activity,
      options: candidates.map(({ index, value }) => ({ index, time: value, assessment: evaluate(Object.fromEntries(Object.keys(weather.hourly).filter((key) => Array.isArray(weather.hourly[key])).map((key) => [key, weather.hourly[key][index]])), activity, unit) }))
        .filter((option) => { const found = candidates.find(({ value }) => value === option.time); return found?.fromNow >= 60 * 60 * 1000; })
        .sort((a, b) => Date.parse(`${a.time}:00Z`) - Date.parse(`${b.time}:00Z`)),
    }));
  }, [weather, unit]);

  const currentActivity = activities.find((item) => item.id === selected);
  const bestPick = currentActivity?.options?.[0];
  const current = weather?.current;
  const daily = weather?.daily;
  const hourly = weather?.hourly;
  const zone = weather?.timezone || location?.timezone || 'UTC';
  const currentCondition = current ? conditions(current.weather_code, current.is_day) : null;
  const savedHere = !!location && savedPlaces.some((place) => place.latitude === location.latitude && place.longitude === location.longitude);
  const week = daily?.time?.slice(0, 7) || [];
  const todayKey = daily?.time?.[0];

  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="#top" aria-label="Good Outside home"><span className="brand-mark"><Sun size={17} strokeWidth={2.5} /></span><span>good<span className="brand-soft">outside</span></span><span className="brand-dot">.</span></a>
      <div className="topbar-right"><span className="live-status"><i /> forecasts for real life</span><button className="unit-toggle" onClick={() => setUnit(isF ? 'celsius' : 'fahrenheit')} aria-label="Toggle between Celsius and Fahrenheit"><span className={!isF ? 'unit-active' : ''}>°C</span><span className={isF ? 'unit-active' : ''}>°F</span></button></div>
    </header>

    <section className="masthead" id="top">
      <div className="mast-copy"><span className="eyebrow"><span className="eyebrow-line" /> A little more life outdoors</span><h1>Find your <span>good outside.</span></h1><p>A good forecast tells you what the weather’s doing. A great one tells you when to head out.</p></div>
      <form className="search-card" onSubmit={search}>
        <label htmlFor="city-search">Pick a place to start</label><div className="search-row"><Search size={18} /><input ref={input} id="city-search" value={placeQuery} onChange={(event) => setPlaceQuery(event.target.value)} placeholder="Try “Portland” or “Lisbon”…" autoComplete="off" /><button className="search-submit" type="submit" disabled={searching} aria-label="Search places">{searching ? <span className="spinner" /> : <ArrowRight size={18} />}</button></div>
        {matches.length > 0 && <div className="search-popover">{matches.map((match, index) => <button className="search-option" type="button" key={`${match.latitude}-${match.longitude}-${index}`} onClick={() => choosePlace(match)}><MapPin size={15} /><span><strong>{match.name}</strong><small>{[match.admin1, match.country].filter(Boolean).join(', ')}</small></span><ChevronRight size={15} /></button>)}</div>}
        <button className="location-link" type="button" onClick={useMyLocation}><LocateFixed size={14} /> Or use my current location</button>
      </form>
    </section>

    {error && <div className="error-banner"><span>{error}</span><button onClick={() => location && loadWeather(location)} disabled={loading}>Try again</button></div>}

    {location && <>
      <section className="forecast-head"><div className="location-title"><MapPin size={15} /><span>{[location.name, location.admin, location.country].filter(Boolean).join(', ')}</span><span className="forecast-live">{loading ? 'Updating…' : stamp ? `Updated ${stamp}` : 'Live forecast'}</span></div><div className="forecast-actions"><span className="forecast-provider"><span /> 7-day outlook</span><button className={`save-place ${savedHere ? 'is-saved' : ''}`} onClick={savePlace}><span>{savedHere ? <Check size={14} /> : <span className="plus-icon">+</span>}</span>{savedHere ? 'Saved' : 'Save place'}</button></div></section>

      {savedPlaces.length > 0 && <nav className="saved-places" aria-label="Saved places">{savedPlaces.map((place) => <button key={`${place.latitude}-${place.longitude}`} className={`saved-chip ${place.latitude === location.latitude && place.longitude === location.longitude ? 'selected' : ''}`} onClick={() => loadWeather(place)}><MapPin size={12} />{place.name}</button>)}</nav>}

      <section className="top-grid">
        <article className={`hero-weather ${currentCondition ? 'loaded' : ''}`}>
          <div className="hero-sun-art"><span className="hero-orbit orbit-one" /><span className="hero-orbit orbit-two" /><span className="hero-orbit orbit-three" /><span className="hero-sun-disc" /></div>
          <div className="weather-meta"><span>RIGHT NOW</span><span><span className="weather-meta-dot" /> {loading ? 'SYNCING FORECAST' : 'LOCAL CONDITIONS'}</span></div>
          {current ? <><div className="hero-condition"><div><p className="condition-name">{currentCondition?.label}</p><p className="condition-feels">Feels like <strong>{temp(current.apparent_temperature)}</strong></p></div><div className="weather-glyph"><currentCondition.Icon size={43} strokeWidth={1.45} /></div></div><div className="hero-temperature">{Math.round(current.temperature_2m)}<span>°{isF ? 'F' : 'C'}</span></div><div className="hero-place">A clear look at <strong>{location.name}</strong> right now.</div>
          <div className="hero-divider" /><div className="weather-stats"><div className="weather-stat"><span className="stat-icon"><Wind size={15} /></span><div><small>WIND</small><strong>{Math.round(current.wind_speed_10m)} <i>km/h</i></strong></div></div><div className="weather-stat"><span className="stat-icon"><Droplets size={15} /></span><div><small>HUMIDITY</small><strong>{current.relative_humidity_2m}<i>%</i></strong></div></div><div className="weather-stat"><span className="stat-icon"><Umbrella size={15} /></span><div><small>RAIN CHANCE</small><strong>{hourly?.precipitation_probability?.[0] ?? '—'}<i>%</i></strong></div></div><div className="weather-stat"><span className="stat-icon"><Sun size={15} /></span><div><small>UV INDEX</small><strong>{daily?.uv_index_max?.[0] ?? '—'}<i> today</i></strong></div></div></div></> : <div className="hero-loading"><div className="loading-sun"><Sun size={35} /></div><span>{loading ? 'Finding the shape of your day…' : 'Your live forecast is on its way.'}</span></div>}
        </article>

        <aside className="sidebar-stack">
          <article className="sunrise-card"><div className="card-kicker"><Sunrise size={15} /> THE DAY’S LIGHT <span>{todayKey ? localDate(`${todayKey}T12:00:00`, zone, { weekday: 'short', month: 'short', day: 'numeric' }) : 'TODAY'}</span></div><div className="sun-times"><div><span className="sun-time-icon sunrise"><Sunrise size={18} /></span><small>FIRST LIGHT</small><strong>{daily?.sunrise?.[0] ? timeOnly(daily.sunrise[0], zone) : '—'}</strong></div><div><span className="sun-time-icon sunset"><Sunset size={18} /></span><small>GOLDEN HOUR</small><strong>{daily?.sunset?.[0] ? timeOnly(daily.sunset[0], zone) : '—'}</strong></div></div><div className="daylight-bar"><span /><i /><span /></div><div className="sun-caption">Make a little room for the light.</div></article>
          <article className="air-card"><div className="air-top"><span className="air-icon"><Activity size={16} /></span><span className="card-kicker">THE AIR, TOO</span><span className="air-status">{weather?.air_quality ? 'LIVE' : '—'}</span></div>{weather?.air_quality ? <><div className="air-value">{Math.round(weather.air_quality.us_aqi ?? weather.air_quality.european_aqi ?? 0)} <span>AQI</span></div><div className="air-caption"><span className="air-dot" />{(weather.air_quality.us_aqi ?? 0) <= 50 ? 'Looking good for a deep breath.' : (weather.air_quality.us_aqi ?? 0) <= 100 ? 'Okay outside; sensitive folks take note.' : 'Air quality is worth checking before heading out.'}</div></> : <div className="air-unavailable">Air quality data unavailable for this spot right now.</div>}</article>
          <article className="tip-card"><span className="tip-spark">✳</span><p><strong>A kinder forecast.</strong> There’s more to going out than temperature. We factor in wind, rain and UV to help find your window.</p></article>
        </aside>
      </section>

      <section className="planner-section" id="planner"><div className="section-heading"><div><span className="eyebrow"><span className="eyebrow-line" /> THE PART OTHER FORECASTS MISS</span><h2>When’s your window?</h2><p>The best time depends on what you have in mind. Pick your plan; we’ll find a pocket of good.</p></div><div className="planner-caption"><CalendarDays size={15} /><span>LOOKING AHEAD · 36 HOURS</span></div></div>
        <div className="activity-tabs" role="tablist" aria-label="Choose an outdoor activity">{ACTIVITIES.map((activity) => <button key={activity.id} role="tab" aria-selected={selected === activity.id} className={`activity-tab ${selected === activity.id ? 'active' : ''}`} onClick={() => setSelected(activity.id)}><span className="activity-emoji">{activity.emoji}</span>{activity.name}{selected === activity.id && <span className="selected-marker"><Check size={11} /></span>}</button>)}</div>
        {bestPick ? <div className="planner-content"><div className={`best-window ${verdict(bestPick.assessment.score).color}`}><div className="best-topline"><span className="best-tag"><span /> YOUR BEST WINDOW</span><span className="score-chip">{bestPick.assessment.score}<small>/100</small></span></div><div className="best-time">{localDate(bestPick.time, zone, { weekday: 'long' })}, <strong>{timeOnly(bestPick.time, zone)}</strong></div><div className="best-verdict">{verdict(bestPick.assessment.score).label} {currentActivity?.emoji}</div><div className="best-reasons">{bestPick.assessment.reasons.map((reason) => <span key={reason}><Check size={12} />{reason}</span>)}</div><div className="best-progress"><span style={{ width: `${bestPick.assessment.score}%` }} /></div><div className="best-foot"><span>YOUR PLAN: <strong>{currentActivity?.name}</strong></span><span>Clear skies aren’t the whole story.</span></div></div><div className="other-windows"><div className="other-heading"><span>A FEW MORE WINDOWS</span><span>Local time</span></div>{currentActivity?.options.slice(0, 3).map((option, index) => { const state = verdict(option.assessment.score); const ForecastIcon = conditions(hourly.weather_code[option.index]).Icon; return <div className={`window-row ${index === 0 ? 'recommended' : ''}`} key={option.time}><div className="window-index">0{index + 1}</div><div className="window-when"><strong>{localDate(option.time, zone, { weekday: 'short' })}</strong><small>{timeOnly(option.time, zone)}</small></div><span className="window-weather-icon"><ForecastIcon size={17} /></span><div className="window-explainer"><strong>{state.label}</strong><small>{option.assessment.reasons[0]}</small></div><div className={`window-score ${state.color}`}>{option.assessment.score}<small> / 100</small></div><ArrowRight className="window-arrow" size={15} /></div>; })}{currentActivity?.options.length === 0 && <div className="no-window"><Cloud size={19} /> No daylight forecast windows are available. Check back as the forecast updates.</div>}</div></div> : <div className="planner-empty"><CalendarDays size={20} /><span>{loading ? 'Finding your best window…' : 'Choose a place above to find your best window outdoors.'}</span></div>}
        <div className="planner-note"><span>✳</span> A good-time score reflects weather comfort, rain, wind and UV for your chosen activity. It’s a planning guide, not a safety alert.</div>
      </section>

      <section className="hourly-section"><div className="section-heading compact"><div><span className="eyebrow"><span className="eyebrow-line" /> THE NEXT 24 HOURS</span><h2>A day, at a glance.</h2></div><div className="scroll-hint">SCROLL FOR YOUR FORECAST <ArrowRight size={13} /></div></div><div className="hourly-strip">{hourly?.time?.slice(0, 24).map((time, index) => { const ForecastIcon = conditions(hourly.weather_code[index]).Icon; return <article className={`hour-card ${index === 0 ? 'now-card' : ''}`} key={time}><span className="hour-label">{index === 0 ? 'NOW' : timeOnly(time, zone).toUpperCase()}</span><ForecastIcon className="hour-icon" size={20} strokeWidth={1.6} /><strong>{temp(hourly.temperature_2m[index])}</strong><small><Droplets size={11} /> {hourly.precipitation_probability?.[index] ?? 0}%</small></article>; }) || <div className="forecast-placeholder">{loading ? 'Building your hourly forecast…' : 'Search for a place to see the hourly outlook.'}</div>}</div></section>

      <section className="week-section"><div className="section-heading compact"><div><span className="eyebrow"><span className="eyebrow-line" /> A LITTLE FURTHER OUT</span><h2>The week, unfolding.</h2></div><div className="week-location"><Compass size={14} /> {location.name}{weather?.timezone_abbreviation ? ` · ${weather.timezone_abbreviation}` : ''}</div></div><div className="week-strip">{week.map((date, index) => { const DayIcon = conditions(daily.weather_code[index]).Icon; const candidates = ACTIVITIES.map((activity) => ({ activity, ...evaluate(Object.fromEntries(Object.keys(hourly || {}).filter((key) => Array.isArray(hourly[key])).map((key) => [key, hourly[key][index * 24 + 14]])), activity, unit) })).sort((a, b) => b.score - a.score); const best = candidates[0]; return <article className={`week-card ${index === 0 ? 'today' : ''}`} key={date}><div className="week-day">{index === 0 ? 'TODAY' : localDate(`${date}T12:00:00`, zone, { weekday: 'short' }).toUpperCase()}</div><div className="week-icon"><DayIcon size={21} strokeWidth={1.6} /></div><div className="week-condition">{conditions(daily.weather_code[index]).label}</div><div className="week-temps"><strong>{temp(daily.temperature_2m_max[index])}</strong><span>{temp(daily.temperature_2m_min[index])}</span></div><div className="week-rain"><Droplets size={11} /> {daily.precipitation_probability_max?.[index] ?? 0}% <span>rain</span></div><div className={`week-score ${verdict(best?.score || 0).color}`}><span>✳</span> {best?.score ?? '—'} <small>outside</small></div></article>; }) || <div className="forecast-placeholder">{loading ? 'Looking ahead to the week…' : 'Search for a place to see the weekly outlook.'}</div>}</div></section>
    </>}

    {!location && <section className="welcome-card"><div className="welcome-orbit"><Sun size={55} strokeWidth={1} /></div><div className="welcome-copy"><span className="eyebrow"><span className="eyebrow-line" /> YOUR NEXT GOOD DAY STARTS HERE</span><h2>Weather for getting out there.</h2><p>Search for a place to unlock a clearer forecast, fresh air details and your best outdoor window.</p><button onClick={() => input.current?.focus()}>Pick a place <ArrowRight size={15} /></button></div><div className="welcome-side-note"><span>01 — FIND YOUR PLACE</span><span>02 — PICK YOUR PLAN</span><span>03 — MAKE IT OUTSIDE</span></div></section>}

    <footer className="footer"><a className="footer-brand" href="#top"><span className="brand-mark"><Sun size={14} /></span> goodoutside<span className="brand-dot">.</span></a><span>Weather with a little more context. Powered by Open-Meteo.</span><span>Location is only used to find your forecast.</span></footer>
    {toast && <div role="status" className="toast"><Check size={14} />{toast}<button className="icon-button toast-dismiss" aria-label="Dismiss notification" onClick={() => setToast('')}><X size={13} /></button></div>}
  </main>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
