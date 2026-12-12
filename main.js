import { fetchWeather, searchCities } from "./fetch.js";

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

const cityName = document.getElementById("city-name");
const currentDate = document.getElementById("current-date");
const currentTemperature = document.getElementById("temperature");
const currentWeatherIcon = document.getElementById("weather-icon");
const weatherDescription = document.getElementById("weather-description");
const feelsLikeTemperature = document.getElementById("feels-like");
const humidityValue = document.getElementById("humidity");
const windSpeedValue = document.getElementById("wind-speed");
const pressureValue = document.getElementById("pressure");
const visibilityValue = document.getElementById("visibility");
const hourlyForecastContainer = document.getElementById("hourly-forecast");
const hourlyCardTemplate = document.getElementById("hourly-card-template");
const dailyForecastContainer = document.getElementById("weekly-forecast");

const dailyElements = [...dailyForecastContainer.querySelectorAll(".day-row")].map(
  (row) => ({
    name: row.querySelector(".day-row__name"),
    icon: row.querySelector(".day-row__icon"),
    condition: row.querySelector(".day-row__condition"),
    high: row.querySelector(".day-row__name ~ strong"),
    low: row.querySelector(".day-row__name ~ .muted"),
  }),
);

const validUnits = ["celsius", "fahrenheit"];
const iconClasses = [
  "fa-cloud-sun",
  "fa-sun",
  "fa-cloud",
  "fa-smog",
  "fa-cloud-rain",
  "fa-cloud-showers-heavy",
  "fa-snowflake",
  "fa-cloud-bolt",
];
let temperatureUnit = "celsius";
let activeOperation = null;

const weatherTypes = {
  0: { description: "Clear sky", icon: "fa-sun" },
  1: { description: "Mainly clear", icon: "fa-sun" },
  2: { description: "Partly cloudy", icon: "fa-cloud-sun" },
  3: { description: "Overcast", icon: "fa-cloud" },
  45: { description: "Fog", icon: "fa-smog" },
  48: { description: "Depositing rime fog", icon: "fa-smog" },
  51: { description: "Light drizzle", icon: "fa-cloud-rain" },
  53: { description: "Moderate drizzle", icon: "fa-cloud-rain" },
  55: { description: "Dense drizzle", icon: "fa-cloud-showers-heavy" },
  61: { description: "Slight rain", icon: "fa-cloud-rain" },
  63: { description: "Moderate rain", icon: "fa-cloud-rain" },
  65: { description: "Heavy rain", icon: "fa-cloud-showers-heavy" },
  71: { description: "Slight snow", icon: "fa-snowflake" },
  73: { description: "Moderate snow", icon: "fa-snowflake" },
  75: { description: "Heavy snow", icon: "fa-snowflake" },
  80: { description: "Rain showers", icon: "fa-cloud-showers-heavy" },
  81: { description: "Moderate rain showers", icon: "fa-cloud-showers-heavy" },
  82: { description: "Violent rain showers", icon: "fa-cloud-showers-heavy" },
  95: { description: "Thunderstorm", icon: "fa-cloud-bolt" },
  96: { description: "Thunderstorm with hail", icon: "fa-cloud-bolt" },
  99: { description: "Thunderstorm with heavy hail", icon: "fa-cloud-bolt" },
};

function getWeatherInfo(code) {
  return weatherTypes[code] || { description: "Unknown weather", icon: "fa-cloud" };
}

function updateWeatherIcon(element, iconClass) {
  element.classList.remove(...iconClasses);
  element.classList.add(iconClass);
}

function formatTemperature(temperature) {
  const converted =
    temperatureUnit === "fahrenheit" ? (temperature * 9) / 5 + 32 : temperature;
  const unit = temperatureUnit === "fahrenheit" ? "°F" : "°C";
  return `${Math.round(converted)}${unit}`;
}

function beginOperation() {
  if (activeOperation) activeOperation.abort();

  const controller = new AbortController();
  activeOperation = controller;
  loadingScreen.hidden = false;
  welcomeSearchButton.disabled = true;
  searchButton.disabled = true;
  return controller;
}

function endOperation(controller) {
  if (activeOperation !== controller) return;

  activeOperation = null;
  loadingScreen.hidden = true;
  welcomeSearchButton.disabled = false;
  searchButton.disabled = false;
}

function isCurrentOperation(controller) {
  return activeOperation === controller && !controller.signal.aborted;
}

function resolveCity(cities, query) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return (
    cities.find((city) => city.name.trim().toLocaleLowerCase() === normalizedQuery) ||
    cities[0]
  );
}

function displayCurrentWeather(weatherData, selectedCity) {
  const current = weatherData.current;
  const weatherInfo = getWeatherInfo(current.weather_code);

  cityName.textContent = selectedCity.name;
  weatherDescription.textContent = weatherInfo.description;
  updateWeatherIcon(currentWeatherIcon, weatherInfo.icon);
  currentTemperature.textContent = formatTemperature(current.temperature_2m);
  feelsLikeTemperature.textContent = formatTemperature(current.apparent_temperature);
  humidityValue.textContent = `${current.relative_humidity_2m}%`;
  windSpeedValue.textContent = `${current.wind_speed_10m} km/h`;
  pressureValue.textContent = `${Math.round(current.surface_pressure)} hPa`;

  const date = new Date(`${weatherData.current.time.slice(0, 10)}T12:00:00Z`);
  currentDate.textContent = date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

  const hourly = weatherData.hourly;
  const visibilityIndex = hourly.time.findIndex(
    (time) => time >= weatherData.current.time,
  );
  const visibility = hourly.visibility[visibilityIndex];
  visibilityValue.textContent =
    visibilityIndex >= 0 && Number.isFinite(visibility)
      ? `${(visibility / 1000).toFixed(1)} km`
      : "Unavailable";
}

function displayHourlyForecast(weatherData) {
  const hourly = weatherData.hourly;
  const template = hourlyCardTemplate.content.firstElementChild;
  if (!template) throw new Error("Hourly forecast template is missing.");

  const nextHourIndex = hourly.time.findIndex(
    (time) => time > weatherData.current.time,
  );
  const startIndex = Math.max(0, nextHourIndex - 1);
  const next24Hours = hourly.time
    .slice(startIndex, startIndex + 24)
    .map((time, offset) => ({
      time,
      temperature: hourly.temperature_2m[startIndex + offset],
      weatherCode: hourly.weather_code[startIndex + offset],
    }));

  if (next24Hours.length !== 24) {
    throw new Error("The 24-hour forecast is incomplete. Please try again.");
  }

  const cards = next24Hours.map((hour, index) => {
    const card = template.cloneNode(true);

    const timeElement = card.querySelector(".forecast-item__time");
    const iconElement = card.querySelector(".forecast-item__icon");
    const temperatureElement = card.querySelector("strong");
    const hourDate = new Date(`${hour.time}:00Z`);

    timeElement.textContent =
      index === 0
        ? "Now"
        : hourDate.toLocaleTimeString("en-US", {
            hour: "numeric",
            timeZone: "UTC",
          });
    temperatureElement.textContent = formatTemperature(hour.temperature);
    updateWeatherIcon(iconElement, getWeatherInfo(hour.weatherCode).icon);
    return card;
  });

  hourlyForecastContainer.replaceChildren(...cards);
}

function displayDailyForecast(weatherData) {
  const daily = weatherData.daily;

  dailyElements.forEach((elements, index) => {
    const date = new Date(`${daily.time[index]}T12:00:00Z`);
    const weatherInfo = getWeatherInfo(daily.weather_code[index]);
    const dayName =
      index === 0
        ? "Today"
        : date.toLocaleDateString("en-US", {
            weekday: "long",
            timeZone: "UTC",
          });

    elements.name.textContent = dayName;
    elements.condition.textContent = weatherInfo.description;
    elements.high.textContent = formatTemperature(daily.temperature_2m_max[index]);
    elements.low.textContent = formatTemperature(daily.temperature_2m_min[index]);
    updateWeatherIcon(elements.icon, weatherInfo.icon);
  });
}

function displayWeather(weatherData, selectedCity) {
  displayCurrentWeather(weatherData, selectedCity);
  displayHourlyForecast(weatherData);
  displayDailyForecast(weatherData);
}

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

function isValidProfile(profile) {
  return (
    profile &&
    typeof profile.name === "string" &&
    profile.name.trim().length > 0 &&
    validUnits.includes(profile.unit)
  );
}

function isValidCity(city) {
  return (
    city &&
    typeof city.name === "string" &&
    city.name.trim().length > 0 &&
    Number.isFinite(Number(city.latitude)) &&
    Number(city.latitude) >= -90 &&
    Number(city.latitude) <= 90 &&
    Number.isFinite(Number(city.longitude)) &&
    Number(city.longitude) >= -180 &&
    Number(city.longitude) <= 180
  );
}

function saveOnboardingData(profile, city) {
  try {
    localStorage.setItem("lastCity", JSON.stringify(city));
    localStorage.setItem("userProfile", JSON.stringify(profile));
  } catch {
    try {
      localStorage.removeItem("lastCity");
      localStorage.removeItem("userProfile");
    } catch {
      // Report the original storage failure to the user below.
    }
    throw new Error("Could not save your profile. Check browser storage and try again.");
  }
}

async function handleWelcomeSubmit(event) {
  event.preventDefault();
  const name = userNameInput.value.trim();
  const cityQuery = welcomeCityInput.value.trim();
  const selectedUnit = temperatureUnitInput.value;

  if (!name || !cityQuery || !validUnits.includes(selectedUnit)) {
    welcomeStatus.textContent = "Please enter your name, city, and a valid temperature unit.";
    return;
  }

  welcomeStatus.textContent = "";
  const controller = beginOperation();

  try {
    const cities = await searchCities(cityQuery, { signal: controller.signal });
    const selectedCity = resolveCity(cities, cityQuery);
    const weatherData = await fetchWeather(
      selectedCity.latitude,
      selectedCity.longitude,
      { signal: controller.signal },
    );
    if (!isCurrentOperation(controller)) return;

    temperatureUnit = selectedUnit;
    displayWeather(weatherData, selectedCity);
    saveOnboardingData(
      { name, unit: selectedUnit },
      {
        name: selectedCity.name,
        latitude: selectedCity.latitude,
        longitude: selectedCity.longitude,
      },
    );
    showMainApp(name);
  } catch (error) {
    if (isCurrentOperation(controller)) {
      welcomeStatus.textContent = error.message || "Unable to load weather. Please try again.";
      console.error("Welcome request failed:", error);
    }
  } finally {
    endOperation(controller);
  }
}

async function handleSearch(event) {
  event.preventDefault();
  const cityQuery = cityInput.value.trim();

  if (!cityQuery) {
    statusMessage.textContent = "Please enter a city name.";
    return;
  }

  statusMessage.textContent = "";
  const controller = beginOperation();

  try {
    const cities = await searchCities(cityQuery, { signal: controller.signal });
    const selectedCity = resolveCity(cities, cityQuery);
    const weatherData = await fetchWeather(
      selectedCity.latitude,
      selectedCity.longitude,
      { signal: controller.signal },
    );
    if (!isCurrentOperation(controller)) return;

    displayWeather(weatherData, selectedCity);
    cityInput.value = "";
    try {
      localStorage.setItem(
        "lastCity",
        JSON.stringify({
          name: selectedCity.name,
          latitude: selectedCity.latitude,
          longitude: selectedCity.longitude,
        }),
      );
      statusMessage.textContent = "";
    } catch (error) {
      statusMessage.textContent = "Weather loaded, but the selected city could not be saved.";
      console.error("Could not save selected city:", error);
    }
  } catch (error) {
    if (isCurrentOperation(controller)) {
      statusMessage.textContent = error.message || "Unable to load weather. Please try again.";
      console.error("City search failed:", error);
    }
  } finally {
    endOperation(controller);
  }
}

async function initializeApp() {
  const controller = beginOperation();

  try {
    const profileValue = localStorage.getItem("userProfile");
    const cityValue = localStorage.getItem("lastCity");

    if (!profileValue && !cityValue) {
      showWelcome();
      return;
    }

    let profile;
    let city;
    try {
      profile = JSON.parse(profileValue);
      city = JSON.parse(cityValue);
    } catch {
      profile = null;
      city = null;
    }

    if (!isValidProfile(profile) || !isValidCity(city)) {
      localStorage.removeItem("userProfile");
      localStorage.removeItem("lastCity");
      showWelcome("Your saved profile is incomplete. Please enter your details again.");
      return;
    }

    userNameInput.value = profile.name;
    temperatureUnitInput.value = profile.unit;
    welcomeCityInput.value = city.name;
    temperatureUnit = profile.unit;

    const weatherData = await fetchWeather(city.latitude, city.longitude, {
      signal: controller.signal,
    });
    if (!isCurrentOperation(controller)) return;

    displayWeather(weatherData, city);
    showMainApp(profile.name);
  } catch (error) {
    if (isCurrentOperation(controller)) {
      showWelcome("Could not load saved weather. Check your connection and try again.");
      console.error("Initialization failed:", error);
    }
  } finally {
    endOperation(controller);
  }
}

profileForm.addEventListener("submit", handleWelcomeSubmit);
searchForm.addEventListener("submit", handleSearch);

initializeApp();
