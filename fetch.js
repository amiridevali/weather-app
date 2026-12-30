const CACHE_TIME = 5 * 60 * 1000;
const cache = new Map();

// Send a request with timeout and optional cancellation.
async function fetchJSON(url, signal) {
  if (signal?.aborted) {
    throw new DOMException("Request cancelled.", "AbortError");
  }

  const controller = new AbortController();
  let timedOut = false;

  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 12000);

  const cancelRequest = () => controller.abort();

  signal?.addEventListener("abort", cancelRequest, { once: true });

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`Request failed (${response.status}).`);
    }

    return await response.json();
  } catch (error) {
    if (error.name === "AbortError") {
      if (signal?.aborted) throw error;

      if (timedOut) {
        throw new Error("Request timed out. Check your internet connection.");
      }
    }

    if (error instanceof TypeError) {
      throw new Error("Unable to connect to the weather service.");
    }

    if (error instanceof SyntaxError) {
      throw new Error("The weather service returned invalid data.");
    }

    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", cancelRequest);
  }
}

// Check whether a city has valid coordinates.
function isValidCity(city) {
  return Boolean(
    city &&
    typeof city.name === "string" &&
    city.name.trim() &&
    Number.isFinite(city.latitude) &&
    city.latitude >= -90 &&
    city.latitude <= 90 &&
    Number.isFinite(city.longitude) &&
    city.longitude >= -180 &&
    city.longitude <= 180,
  );
}

// Read cached data from memory or localStorage.
function getCache(key) {
  const saved = cache.get(key);

  if (saved && Date.now() - saved.time < CACHE_TIME) {
    return saved.data;
  }

  try {
    const stored = JSON.parse(localStorage.getItem(key));

    if (stored && Date.now() - stored.time < CACHE_TIME && stored.data) {
      cache.set(key, stored);
      return stored.data;
    }
  } catch {
    // Continue without localStorage.
  }

  return null;
}

// Save data in memory and localStorage.
function setCache(key, data) {
  const saved = {
    data,
    time: Date.now(),
  };

  cache.set(key, saved);

  try {
    localStorage.setItem(key, JSON.stringify(saved));
  } catch {
    // Memory cache is still available.
  }
}

// Validate the weather response before using it.
function isValidWeather(data) {
  const isNumber = (value) =>
    typeof value === "number" && Number.isFinite(value);

  if (!data?.current || !data?.hourly || !data?.daily) {
    return false;
  }

  const currentFields = [
    "temperature_2m",
    "relative_humidity_2m",
    "apparent_temperature",
    "weather_code",
    "wind_speed_10m",
    "surface_pressure",
  ];

  if (
    typeof data.current.time !== "string" ||
    !currentFields.every((field) => isNumber(data.current[field]))
  ) {
    return false;
  }

  const hourly = data.hourly;
  const hourlyFields = [
    hourly.time,
    hourly.temperature_2m,
    hourly.weather_code,
    hourly.visibility,
  ];

  if (
    !hourlyFields.every(Array.isArray) ||
    !hourlyFields.every((field) => field.length === hourly.time.length)
  ) {
    return false;
  }

  if (
    !hourly.time.every((time) => typeof time === "string") ||
    !hourly.temperature_2m.every(isNumber) ||
    !hourly.weather_code.every(isNumber) ||
    !hourly.visibility.every((value) => value === null || isNumber(value))
  ) {
    return false;
  }

  const nextHour = hourly.time.findIndex((time) => time > data.current.time);

  if (nextHour === -1 || hourly.time.length < Math.max(0, nextHour - 1) + 24) {
    return false;
  }

  const daily = data.daily;
  const dailyFields = [
    daily.time,
    daily.temperature_2m_max,
    daily.temperature_2m_min,
    daily.weather_code,
  ];

  if (
    !dailyFields.every(Array.isArray) ||
    !dailyFields.every((field) => field.length >= 5)
  ) {
    return false;
  }

  return (
    dailyFields.every((field) => field.length === daily.time.length) &&
    daily.time.every((time) => typeof time === "string") &&
    daily.temperature_2m_max.every(isNumber) &&
    daily.temperature_2m_min.every(isNumber) &&
    daily.weather_code.every(isNumber)
  );
}

// Search for cities by name.
export async function searchCities(name, { signal } = {}) {
  const query = name.trim();

  if (!query) {
    throw new Error("Please enter a city name.");
  }

  if (signal?.aborted) {
    throw new DOMException("Request cancelled.", "AbortError");
  }

  const cacheKey = `weather-city:${query.toLowerCase()}`;
  const cached = getCache(cacheKey);

  if (cached) return cached;

  const params = new URLSearchParams({
    name: query,
    count: "10",
    language: "en",
    format: "json",
  });

  const data = await fetchJSON(
    `https://geocoding-api.open-meteo.com/v1/search?${params}`,
    signal,
  );

  const cities = Array.isArray(data.results)
    ? data.results.filter(isValidCity)
    : [];

  if (!cities.length) {
    throw new Error("City not found. Check the spelling and try again.");
  }

  setCache(cacheKey, cities);

  return cities;
}

// Get current weather, hourly forecast and five-day forecast.
export async function fetchWeather(latitude, longitude, { signal } = {}) {
  const lat = Number(latitude);
  const lon = Number(longitude);

  if (
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90 ||
    !Number.isFinite(lon) ||
    lon < -180 ||
    lon > 180
  ) {
    throw new Error("Invalid city coordinates.");
  }

  if (signal?.aborted) {
    throw new DOMException("Request cancelled.", "AbortError");
  }

  const cacheKey = `weather:${lat.toFixed(4)}:${lon.toFixed(4)}`;
  const cached = getCache(cacheKey);

  if (isValidWeather(cached)) {
    return cached;
  }

  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,

    current:
      "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,surface_pressure",

    hourly: "temperature_2m,weather_code,visibility",

    daily: "temperature_2m_max,temperature_2m_min,weather_code",

    forecast_days: "5",
    timezone: "auto",
  });

  const data = await fetchJSON(
    `https://api.open-meteo.com/v1/forecast?${params}`,
    signal,
  );

  if (!isValidWeather(data)) {
    throw new Error("The weather service returned incomplete data.");
  }

  setCache(cacheKey, data);

  return data;
}
