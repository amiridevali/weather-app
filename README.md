# Weatherly — Weather App

A responsive weather application powered by the Open-Meteo Geocoding and Forecast APIs.

## Features

- Search for a city and view current weather conditions.
- Uses one shared loading screen for startup, profile setup and city searches.
- Validates saved profile data and saves new profile details only after weather loads successfully.
- Current temperature, feels-like temperature, humidity, wind, pressure and visibility.
- Next 24 hours displayed as dynamically generated hourly cards from one HTML template.
- Five-day weather forecast.
- Celsius and Fahrenheit display.
- Saves the user's profile and last searched city in browser storage.
- Caches city searches and weather responses for five minutes to make repeat searches faster.
- Responsive layout for desktop, tablet and mobile.

## Run

Open the folder with VS Code and use a local development server (for example, the Live Server extension). The app uses JavaScript ES modules, so do not open `index.html` directly with a `file://` URL.

## APIs

- Open-Meteo Geocoding API
- Open-Meteo Forecast API

No API key is required.
