// Open-Meteo is free and needs no API key.
const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const DEFAULT_PLACE = { name: "London, United Kingdom", latitude: 51.5085, longitude: -0.1257 };

// The API describes the weather with a number. This turns it into text and an icon.
const WEATHER_CODES = {
  0: ["Clear sky", "☀️"],
  1: ["Mostly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"],
  48: ["Freezing fog", "🌫️"],
  51: ["Light drizzle", "🌦️"],
  53: ["Drizzle", "🌦️"],
  55: ["Heavy drizzle", "🌧️"],
  56: ["Light freezing drizzle", "🌧️"],
  57: ["Freezing drizzle", "🌧️"],
  61: ["Light rain", "🌦️"],
  63: ["Rain", "🌧️"],
  65: ["Heavy rain", "🌧️"],
  66: ["Light freezing rain", "🌧️"],
  67: ["Freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"],
  73: ["Snow", "🌨️"],
  75: ["Heavy snow", "❄️"],
  77: ["Snow grains", "🌨️"],
  80: ["Light showers", "🌦️"],
  81: ["Showers", "🌧️"],
  82: ["Heavy showers", "🌧️"],
  85: ["Light snow showers", "🌨️"],
  86: ["Heavy snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm with hail", "⛈️"],
  99: ["Thunderstorm with heavy hail", "⛈️"],
};

// Icons that show a sun are swapped for these at night
const NIGHT_ICONS = { "☀️": "🌙", "🌤️": "🌙", "⛅": "☁️", "🌦️": "🌧️" };

const $ = (id) => document.getElementById(id);

let unit = localStorage.getItem("unit") === "F" ? "F" : "C";
let currentPlace = null;
let currentData = null;
let latestRequest = 0; // lets us ignore old, slow responses
let latestSearch = 0;
let typingTimer;

// ---------- API calls ----------

async function getJson(url, params) {
  const response = await fetch(`${url}?${new URLSearchParams(params)}`);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

async function findCities(name) {
  const data = await getJson(GEO_URL, { name, count: 5, language: "en" });
  return (data.results || []).map((city) => ({
    name: [city.name, city.admin1, city.country].filter(Boolean).join(", "),
    latitude: city.latitude,
    longitude: city.longitude,
  }));
}

function getWeather(place) {
  return getJson(WEATHER_URL, {
    latitude: place.latitude,
    longitude: place.longitude,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,pressure_msl,wind_speed_10m",
    hourly: "temperature_2m,weather_code,precipitation_probability,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max",
    timezone: "auto",
    forecast_days: 7,
  });
}

// ---------- Helpers ----------

function showMessage(text, isError = false) {
  $("message").textContent = text;
  $("message").classList.toggle("error", isError);
}

function describe(code, isDay = 1) {
  const [text, icon] = WEATHER_CODES[code] || ["Unknown", "❔"];
  return { text, icon: isDay ? icon : NIGHT_ICONS[icon] || icon };
}

// The API always sends Celsius, so we convert only when displaying.
function formatTemp(celsius) {
  return `${Math.round(unit === "C" ? celsius : (celsius * 9) / 5 + 32)}°`;
}

// API times look like "2026-01-31T14:00" and are already in the city's local time.
// Reading and showing them as UTC stops the browser from shifting them to your own time zone.
function formatTime(isoTime, options = { hour: "numeric", minute: "2-digit" }) {
  return new Date(`${isoTime}Z`).toLocaleTimeString([], { ...options, timeZone: "UTC" });
}

// The real time right now in the chosen city, e.g. timezone "Asia/Tokyo"
function updateClock() {
  if (!currentData) return;
  const now = new Date();
  const timeZone = currentData.timezone;
  const date = now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", timeZone });
  const time = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone });
  $("local-time").textContent = `${date}, ${time} local time`;
}

function formatRain(percent) {
  return percent == null ? "–" : `💧${percent}%`;
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

// ---------- Drawing the page ----------

function render() {
  const { current, hourly, daily } = currentData;
  const now = describe(current.weather_code, current.is_day);

  document.body.classList.toggle("night", !current.is_day);
  $("place").textContent = currentPlace.name;
  updateClock();
  $("temperature").textContent = formatTemp(current.temperature_2m) + unit;
  $("description").textContent = now.text;
  $("icon").textContent = now.icon;
  $("unit-btn").textContent = `Show °${unit === "C" ? "F" : "C"}`;

  $("feels-like").textContent = formatTemp(current.apparent_temperature);
  $("humidity").textContent = `${current.relative_humidity_2m}%`;
  $("wind").textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  $("pressure").textContent = `${Math.round(current.pressure_msl)} hPa`;
  $("sunrise").textContent = formatTime(daily.sunrise[0]);
  $("sunset").textContent = formatTime(daily.sunset[0]);

  renderHourly(hourly, current);
  renderDaily(daily);
  $("weather").hidden = false;
}

function renderHourly(hourly, current) {
  // Compare only "YYYY-MM-DDTHH" to find the current hour in the list
  const start = Math.max(0, hourly.time.findIndex((t) => t.slice(0, 13) === current.time.slice(0, 13)));
  const items = hourly.time.slice(start, start + 24).map((time, offset) => {
    const i = start + offset;
    const isNow = offset === 0; // "Now" uses the live values so it matches the top of the page
    const weather = isNow
      ? describe(current.weather_code, current.is_day)
      : describe(hourly.weather_code[i], hourly.is_day[i]);
    const icon = makeElement("span", "icon", weather.icon);
    icon.title = weather.text;
    const li = document.createElement("li");
    li.append(
      makeElement("div", "muted", isNow ? "Now" : formatTime(time, { hour: "numeric" })),
      icon,
      makeElement("div", "", formatTemp(isNow ? current.temperature_2m : hourly.temperature_2m[i])),
      makeElement("div", "rain", formatRain(hourly.precipitation_probability[i])),
    );
    return li;
  });
  $("hourly").replaceChildren(...items);
}

function renderDaily(daily) {
  const items = daily.time.map((date, i) => {
    const weather = describe(daily.weather_code[i]);
    const day = new Date(`${date}T00:00Z`).toLocaleDateString([], { weekday: "long", timeZone: "UTC" });
    const li = document.createElement("li");
    li.append(
      makeElement("span", "", i === 0 ? "Today" : day),
      makeElement("span", "icon", weather.icon),
      makeElement("span", "text muted", weather.text),
      makeElement("span", "rain", formatRain(daily.precipitation_probability_max[i])),
      makeElement("span", "range", `${formatTemp(daily.temperature_2m_max[i])} / ${formatTemp(daily.temperature_2m_min[i])}`),
    );
    return li;
  });
  $("daily").replaceChildren(...items);
}

function hideSuggestions() {
  clearTimeout(typingTimer);
  latestSearch++; // cancels any search still in progress
  $("suggestions").hidden = true;
}

function showSuggestions(cities) {
  const items = cities.map((city) => {
    const button = makeElement("button", "", city.name);
    button.type = "button";
    button.addEventListener("click", () => loadWeather(city));
    const li = document.createElement("li");
    li.append(button);
    return li;
  });
  $("suggestions").replaceChildren(...items);
  $("suggestions").hidden = cities.length === 0;
}

// ---------- Actions ----------

async function loadWeather(place, remember = true) {
  const request = ++latestRequest;
  hideSuggestions();
  $("city-input").value = "";
  showMessage("Loading weather…");
  try {
    const data = await getWeather(place);
    if (request !== latestRequest) return;
    currentPlace = place;
    currentData = data;
    render();
    showMessage("");
    if (remember) localStorage.setItem("place", JSON.stringify(place));
  } catch (error) {
    if (request !== latestRequest) return;
    console.error(error);
    showMessage("Could not load the weather. Check your internet connection and try again.", true);
  }
}

$("search-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = $("city-input").value.trim();
  if (name.length < 2) {
    showMessage("Type at least 2 letters of a city name.", true);
    return;
  }
  hideSuggestions();
  const request = ++latestRequest;
  showMessage("Searching…");
  try {
    const [city] = await findCities(name);
    if (request !== latestRequest) return;
    if (city) loadWeather(city);
    else showMessage(`No city found for "${name}". Check the spelling.`, true);
  } catch (error) {
    if (request !== latestRequest) return;
    console.error(error);
    showMessage("Search failed. Check your internet connection and try again.", true);
  }
});

// Suggest cities while typing, after a short pause so we don't call the API on every key
$("city-input").addEventListener("input", () => {
  hideSuggestions();
  const name = $("city-input").value.trim();
  if (name.length < 2) return;
  typingTimer = setTimeout(async () => {
    const search = ++latestSearch;
    try {
      const cities = await findCities(name);
      if (search === latestSearch) showSuggestions(cities);
    } catch (error) {
      console.error(error); // suggestions are optional; pressing Search shows the error
    }
  }, 300);
});

document.addEventListener("click", (event) => {
  if (!$("search-form").contains(event.target)) hideSuggestions();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") hideSuggestions();
});

$("location-btn").addEventListener("click", () => {
  if (!navigator.geolocation) {
    showMessage("Your browser does not support location.", true);
    return;
  }
  const request = ++latestRequest;
  showMessage("Finding your location…");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      if (request !== latestRequest) return;
      // Not remembered, so your position is never saved
      loadWeather({ name: "My location", latitude: coords.latitude, longitude: coords.longitude }, false);
    },
    () => {
      if (request === latestRequest) showMessage("Could not get your location. Search for a city instead.", true);
    },
    { timeout: 10000 },
  );
});

$("unit-btn").addEventListener("click", () => {
  unit = unit === "C" ? "F" : "C";
  localStorage.setItem("unit", unit);
  render();
});

// ---------- Start: show the last city, or the default ----------

function getSavedPlace() {
  try {
    return JSON.parse(localStorage.getItem("place"));
  } catch {
    return null;
  }
}

loadWeather(getSavedPlace() || DEFAULT_PLACE);
setInterval(updateClock, 1000); // keep the clock correct while the page is open
