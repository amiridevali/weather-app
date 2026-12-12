const CACHE_TTL = 5 * 60 * 1000;
const memoryCache = new Map();

async function fetchJSON(url, signal) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);
  const abortRequest = () => controller.abort();

  if (signal?.aborted) controller.abort();
  else signal?.addEventListener("abort", abortRequest, { once: true });

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`Request failed (${response.status}). Please try again.`);
    }

    return await response.json();
  } catch (error) {
    if (error.name === "AbortError") {
      if (signal?.aborted) throw error;
      throw new Error(
        "The request took too long. Check your internet and try again.",
      );
    }
    if (error instanceof TypeError) {
      throw new Error("Unable to reach the weather service. Check your internet and try again.");
    }
    if (error instanceof SyntaxError) {
      throw new Error("The weather service returned invalid data. Please try again.");
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener("abort", abortRequest);
  }
}

function getCached(key) {
  const cached = memoryCache.get(key);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL) return cached.data;

  try {
    const stored = JSON.parse(localStorage.getItem(key));
    if (
      stored &&
      Number.isFinite(stored.savedAt) &&
      stored.data &&
      Date.now() - stored.savedAt < CACHE_TTL
    ) {
      memoryCache.set(key, stored);
      return stored.data;
    }
  } catch {
    // Ignore invalid or unavailable local cache.
  }

  return null;
}

function saveCache(key, data) {
  const cached = { data, savedAt: Date.now() };
  memoryCache.set(key, cached);

  try {
    localStorage.setItem(key, JSON.stringify(cached));
  } catch {
    // The app still works when browser storage is unavailable.
  }
}

function isCompleteWeatherData(data) {
  const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
  const currentFields = [
    "temperature_2m",
    "relative_humidity_2m",
    "apparent_temperature",
    "weather_code",
    "wind_speed_10m",
    "surface_pressure",
  ];
  const hourlyFields = ["time", "temperature_2m", "weather_code", "visibility"];
  const dailyFields = [
    "time",
    "temperature_2m_max",
    "temperature_2m_min",
    "weather_code",
  ];

  const hasValidData = Boolean(
    data &&
      data.current &&
      typeof data.current.time === "string" &&
      currentFields.every((field) => isNumber(data.current[field])) &&
      data.hourly &&
      hourlyFields.every((field) => Array.isArray(data.hourly[field])) &&
      data.hourly.time.every((time) => typeof time === "string") &&
      data.hourly.temperature_2m.every(isNumber) &&
      data.hourly.weather_code.every(isNumber) &&
      data.hourly.visibility.every(
        (visibility) => visibility === null || isNumber(visibility),
      ) &&
      data.daily &&
      dailyFields.every((field) => Array.isArray(data.daily[field])) &&
      data.daily.time.length >= 5 &&
      data.daily.temperature_2m_max.length >= 5 &&
      data.daily.temperature_2m_min.length >= 5 &&
      data.daily.weather_code.length >= 5 &&
      data.daily.time.every((time) => typeof time === "string") &&
      data.daily.temperature_2m_max.slice(0, 5).every(isNumber) &&
      data.daily.temperature_2m_min.slice(0, 5).every(isNumber) &&
      data.daily.weather_code.slice(0, 5).every(isNumber),
  );

  if (!hasValidData) return false;

  const nextHourIndex = data.hourly.time.findIndex(
    (time) => time > data.current.time,
  );
  if (nextHourIndex === -1) return false;
  const startIndex = Math.max(0, nextHourIndex - 1);
  const requiredLength = startIndex + 24;
  return (
    data.hourly.time.length >= requiredLength &&
    data.hourly.temperature_2m.length >= requiredLength &&
    data.hourly.weather_code.length >= requiredLength &&
    data.hourly.visibility.length >= requiredLength
  );
}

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

export async function searchCities(city, { signal } = {}) {
  const query = city.trim();
  if (!query) throw new Error("Please enter a city name.");

  const cacheKey = `weather-city-search:${query.toLowerCase()}`;
  const cached = getCached(cacheKey);
  const cachedCities = Array.isArray(cached) ? cached.filter(isValidCity) : [];
  if (cachedCities.length) return cachedCities;

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=10&language=en&format=json`;
  const data = await fetchJSON(url, signal);

  const results = Array.isArray(data?.results)
    ? data.results.filter(isValidCity)
    : [];
  if (!results.length) {
    throw new Error("City not found. Check the spelling and try again.");
  }

  saveCache(cacheKey, results);
  return results;
}

export async function fetchWeather(latitude, longitude, { signal } = {}) {
  const numericLatitude = Number(latitude);
  const numericLongitude = Number(longitude);
  if (
    !Number.isFinite(numericLatitude) ||
    numericLatitude < -90 ||
    numericLatitude > 90 ||
    !Number.isFinite(numericLongitude) ||
    numericLongitude < -180 ||
    numericLongitude > 180
  ) {
    throw new Error("The selected city has invalid coordinates. Please search again.");
  }

  const lat = numericLatitude.toFixed(4);
  const lon = numericLongitude.toFixed(4);
  const cacheKey = `weather-data:${lat}:${lon}`;
  const cached = getCached(cacheKey);
  if (isCompleteWeatherData(cached)) return cached;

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

  if (!isCompleteWeatherData(data)) {
    throw new Error("Weather data is incomplete. Please try again.");
  }

  saveCache(cacheKey, data);
  return data;
}
