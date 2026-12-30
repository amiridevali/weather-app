import { fetchWeather, searchCities } from "./fetch.js";

// DOM elements
const loadingScreen = document.getElementById("loading-screen");
const welcomeScreen = document.getElementById("welcome-screen");
const profileForm = document.getElementById("profile-form");

const userNameInput = document.getElementById("user-name");
const temperatureUnitInput = document.getElementById("temperature-unit");
const welcomeCityInput = document.getElementById("welcome-city-input");

const welcomeSearchButton = document.getElementById("welcome-search-button");
const welcomeStatus = document.getElementById("welcome-status");

const mainApp = document.querySelector(".app");
const topbar = document.querySelector(".topbar");

const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchButton = document.getElementById("search-button");
const statusMessage = document.getElementById("status-message");

// Current weather elements
const cityName = document.getElementById("city-name");
const currentDate = document.getElementById("current-date");
const temperatureElement = document.getElementById("temperature");
const weatherIcon = document.getElementById("weather-icon");
const weatherDescription = document.getElementById("weather-description");

const feelsLike = document.getElementById("feels-like");
const humidity = document.getElementById("humidity");
const windSpeed = document.getElementById("wind-speed");
const pressure = document.getElementById("pressure");
const visibility = document.getElementById("visibility");

// Forecast elements
const hourlyContainer = document.getElementById("hourly-forecast");
const hourlyTemplate = document.getElementById("hourly-card-template");
const dailyContainer = document.getElementById("weekly-forecast");

const dailyRows = [...dailyContainer.querySelectorAll(".day-row")];

// Application settings
const validUnits = ["celsius", "fahrenheit"];

let temperatureUnit = "celsius";
let activeController = null;

// Weather codes provided by Open-Meteo.
const weatherTypes = {
  0: ["Clear sky", "fa-sun"],
  1: ["Mainly clear", "fa-sun"],
  2: ["Partly cloudy", "fa-cloud-sun"],
  3: ["Overcast", "fa-cloud"],

  45: ["Fog", "fa-smog"],
  48: ["Depositing rime fog", "fa-smog"],

  51: ["Light drizzle", "fa-cloud-rain"],
  53: ["Moderate drizzle", "fa-cloud-rain"],
  55: ["Dense drizzle", "fa-cloud-showers-heavy"],
  56: ["Light freezing drizzle", "fa-cloud-rain"],
  57: ["Dense freezing drizzle", "fa-cloud-showers-heavy"],

  61: ["Slight rain", "fa-cloud-rain"],
  63: ["Moderate rain", "fa-cloud-rain"],
  65: ["Heavy rain", "fa-cloud-showers-heavy"],
  66: ["Light freezing rain", "fa-cloud-rain"],
  67: ["Heavy freezing rain", "fa-cloud-showers-heavy"],

  71: ["Slight snow", "fa-snowflake"],
  73: ["Moderate snow", "fa-snowflake"],
  75: ["Heavy snow", "fa-snowflake"],
  77: ["Snow grains", "fa-snowflake"],

  80: ["Rain showers", "fa-cloud-showers-heavy"],
  81: ["Moderate rain showers", "fa-cloud-showers-heavy"],
  82: ["Violent rain showers", "fa-cloud-showers-heavy"],

  85: ["Slight snow showers", "fa-snowflake"],
  86: ["Heavy snow showers", "fa-snowflake"],

  95: ["Thunderstorm", "fa-cloud-bolt"],
  96: ["Thunderstorm with hail", "fa-cloud-bolt"],
  99: ["Thunderstorm with heavy hail", "fa-cloud-bolt"],
};

// Get weather description and icon.
function getWeatherInfo(code) {
  const [description, icon] = weatherTypes[code] || [
    "Unknown weather",
    "fa-cloud",
  ];

  return { description, icon };
}

// Change an icon without removing its Font Awesome base classes.
function updateIcon(element, icon) {
  const oldIcons = [...element.classList].filter(
    (className) =>
      className.startsWith("fa-") &&
      !["fa-solid", "fa-regular", "fa-brands"].includes(className),
  );

  element.classList.remove(...oldIcons);
  element.classList.add(icon);
}

// Convert temperature according to user preference.
function formatTemperature(value) {
  const temperature =
    temperatureUnit === "fahrenheit" ? (value * 9) / 5 + 32 : value;

  const unit = temperatureUnit === "fahrenheit" ? "°F" : "°C";

  return `${Math.round(temperature)}${unit}`;
}

// Format a date without changing the city's calendar date.
function formatDate(dateString, options) {
  return new Date(`${dateString}T12:00:00Z`).toLocaleDateString("en-US", {
    ...options,
    timeZone: "UTC",
  });
}

// Manage loading and prevent overlapping requests.
function startLoading() {
  activeController?.abort();

  activeController = new AbortController();

  loadingScreen.hidden = false;
  loadingScreen.setAttribute("aria-busy", "true");

  welcomeSearchButton.disabled = true;
  searchButton.disabled = true;

  return activeController;
}

function stopLoading(controller) {
  if (activeController !== controller) return;

  activeController = null;

  loadingScreen.hidden = true;
  loadingScreen.setAttribute("aria-busy", "false");

  welcomeSearchButton.disabled = false;
  searchButton.disabled = false;
}

function isActive(controller) {
  return activeController === controller && !controller.signal.aborted;
}

// Choose an exact city match when available.
function resolveCity(cities, query) {
  const normalizedQuery = query.trim().toLowerCase();

  return (
    cities.find((city) => city.name.toLowerCase() === normalizedQuery) ||
    cities[0]
  );
}

// Display current weather information.
function displayCurrentWeather(data, city) {
  const current = data.current;
  const info = getWeatherInfo(current.weather_code);

  cityName.textContent = city.name;
  weatherDescription.textContent = info.description;

  updateIcon(weatherIcon, info.icon);

  temperatureElement.textContent = formatTemperature(current.temperature_2m);

  feelsLike.textContent = formatTemperature(current.apparent_temperature);

  humidity.textContent = `${current.relative_humidity_2m}%`;
  windSpeed.textContent = `${current.wind_speed_10m} km/h`;
  pressure.textContent = `${Math.round(current.surface_pressure)} hPa`;

  currentDate.textContent = formatDate(current.time.slice(0, 10), {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  // Visibility is measured in meters by Open-Meteo.
  const index = data.hourly.time.findIndex((time) => time >= current.time);

  const visibilityValue = data.hourly.visibility[index];

  visibility.textContent =
    index >= 0 && Number.isFinite(visibilityValue)
      ? `${(visibilityValue / 1000).toFixed(1)} km`
      : "Unavailable";
}

// Display the next 24 hourly forecast cards.
function displayHourlyForecast(data) {
  const hourly = data.hourly;
  const currentTime = data.current.time;

  // Find the first hour after the current time.
  const nextHour = hourly.time.findIndex((time) => time > currentTime);

  // Include the current hour as the first card.
  const start = Math.max(0, nextHour - 1);

  const hours = hourly.time.slice(start, start + 24);

  if (hours.length !== 24) {
    throw new Error("The 24-hour forecast is incomplete.");
  }

  const template = hourlyTemplate.content.firstElementChild;

  const cards = hours.map((time, index) => {
    const card = template.cloneNode(true);

    const timeElement = card.querySelector(".forecast-item__time");
    const iconElement = card.querySelector(".forecast-item__icon");
    const temperature = card.querySelector("strong");

    const dataIndex = start + index;
    const weatherInfo = getWeatherInfo(hourly.weather_code[dataIndex]);

    // API times are already in the city's local timezone.
    timeElement.textContent = index === 0 ? "Now" : time.slice(11, 16);

    temperature.textContent = formatTemperature(
      hourly.temperature_2m[dataIndex],
    );

    updateIcon(iconElement, weatherInfo.icon);

    return card;
  });

  hourlyContainer.replaceChildren(...cards);
}

// Display the five-day forecast.
function displayDailyForecast(data) {
  const daily = data.daily;

  dailyRows.forEach((row, index) => {
    const date = daily.time[index];
    const info = getWeatherInfo(daily.weather_code[index]);

    const name = row.querySelector(".day-row__name");
    const icon = row.querySelector(".day-row__icon");
    const condition = row.querySelector(".day-row__condition");
    const high = row.querySelector(":scope > strong");
    const low = row.querySelector(":scope > .muted");

    name.textContent =
      index === 0 ? "Today" : formatDate(date, { weekday: "long" });

    condition.textContent = info.description;

    high.textContent = formatTemperature(daily.temperature_2m_max[index]);

    low.textContent = formatTemperature(daily.temperature_2m_min[index]);

    updateIcon(icon, info.icon);
  });
}

// Update all weather sections.
function displayWeather(data, city) {
  displayCurrentWeather(data, city);
  displayHourlyForecast(data);
  displayDailyForecast(data);
}

// Switch between welcome and main screens.
function showWelcome(message = "") {
  mainApp.hidden = true;
  welcomeScreen.hidden = false;
  welcomeStatus.textContent = message;
}

function showMainApp(name) {
  welcomeScreen.hidden = true;
  mainApp.hidden = false;

  let greeting = document.getElementById("user-greeting");

  if (!greeting) {
    greeting = document.createElement("p");
    greeting.id = "user-greeting";
    greeting.className = "user-greeting";
    topbar.prepend(greeting);
  }

  greeting.textContent = `Welcome, ${name}!`;
}

// Check saved user preferences.
function isValidProfile(profile) {
  return Boolean(
    profile &&
    typeof profile.name === "string" &&
    profile.name.trim() &&
    validUnits.includes(profile.unit),
  );
}

// Save user preferences and the last selected city.
function saveUserData(profile, city) {
  localStorage.setItem("userProfile", JSON.stringify(profile));
  localStorage.setItem("lastCity", JSON.stringify(city));
}

// Handle the first-time welcome form.
async function handleWelcomeSubmit(event) {
  event.preventDefault();

  const name = userNameInput.value.trim();
  const query = welcomeCityInput.value.trim();
  const unit = temperatureUnitInput.value;

  if (!name || !query || !validUnits.includes(unit)) {
    welcomeStatus.textContent = "Please complete all fields.";
    return;
  }

  welcomeStatus.textContent = "";

  const controller = startLoading();

  try {
    const cities = await searchCities(query, {
      signal: controller.signal,
    });

    const city = resolveCity(cities, query);

    const data = await fetchWeather(city.latitude, city.longitude, {
      signal: controller.signal,
    });

    if (!isActive(controller)) return;

    temperatureUnit = unit;

    displayWeather(data, city);

    saveUserData(
      { name, unit },
      {
        name: city.name,
        latitude: city.latitude,
        longitude: city.longitude,
      },
    );

    showMainApp(name);
  } catch (error) {
    if (isActive(controller)) {
      welcomeStatus.textContent = error.message || "Unable to load weather.";

      console.error(error);
    }
  } finally {
    stopLoading(controller);
  }
}

// Handle searches from the main application.
async function handleSearch(event) {
  event.preventDefault();

  const query = cityInput.value.trim();

  if (!query) {
    statusMessage.textContent = "Please enter a city name.";
    return;
  }

  statusMessage.textContent = "";

  const controller = startLoading();

  try {
    const cities = await searchCities(query, {
      signal: controller.signal,
    });

    const city = resolveCity(cities, query);

    const data = await fetchWeather(city.latitude, city.longitude, {
      signal: controller.signal,
    });

    if (!isActive(controller)) return;

    displayWeather(data, city);

    // Save the selected city without interrupting weather display.
    try {
      localStorage.setItem(
        "lastCity",
        JSON.stringify({
          name: city.name,
          latitude: city.latitude,
          longitude: city.longitude,
        }),
      );
    } catch {
      statusMessage.textContent =
        "Weather loaded, but the city could not be saved.";
    }

    cityInput.value = "";
  } catch (error) {
    if (isActive(controller)) {
      statusMessage.textContent = error.message || "Unable to load weather.";

      console.error(error);
    }
  } finally {
    stopLoading(controller);
  }
}

// Restore saved data when the application starts.
async function initializeApp() {
  const controller = startLoading();

  try {
    const profileValue = localStorage.getItem("userProfile");
    const cityValue = localStorage.getItem("lastCity");

    if (!profileValue || !cityValue) {
      showWelcome();
      return;
    }

    const profile = JSON.parse(profileValue);
    const city = JSON.parse(cityValue);

    if (
      !isValidProfile(profile) ||
      !city ||
      typeof city.name !== "string" ||
      !Number.isFinite(city.latitude) ||
      !Number.isFinite(city.longitude)
    ) {
      localStorage.removeItem("userProfile");
      localStorage.removeItem("lastCity");

      showWelcome("Your saved information is invalid. Please enter it again.");
      return;
    }

    userNameInput.value = profile.name;
    temperatureUnitInput.value = profile.unit;
    welcomeCityInput.value = city.name;

    temperatureUnit = profile.unit;

    const data = await fetchWeather(city.latitude, city.longitude, {
      signal: controller.signal,
    });

    if (!isActive(controller)) return;

    displayWeather(data, city);
    showMainApp(profile.name);
  } catch (error) {
    if (isActive(controller)) {
      showWelcome(
        "Could not load saved weather. Check your connection and try again.",
      );

      console.error(error);
    }
  } finally {
    stopLoading(controller);
  }
}

// Event listeners
profileForm.addEventListener("submit", handleWelcomeSubmit);
searchForm.addEventListener("submit", handleSearch);

// Start the application.
initializeApp();
