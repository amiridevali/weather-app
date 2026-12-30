# Weather App

A responsive weather application built with HTML, CSS, and JavaScript, powered by the Open-Meteo API.

The application allows users to search for cities, view current weather conditions, and explore hourly and five-day weather forecasts.

## Features

- Search for cities by name.
- View current weather conditions.
- Display temperature and feels-like temperature.
- View humidity, wind speed, atmospheric pressure, and visibility.
- Explore a 24-hour hourly forecast.
- View a five-day weather forecast.
- Switch between Celsius and Fahrenheit.
- Save the last searched city and user preferences.
- Responsive layout for desktop, tablet, and mobile devices.
- Loading indicators and error handling.
- Cache weather data to reduce unnecessary API requests.

## Technologies

- HTML5
- CSS3
- JavaScript (ES6+)
- Open-Meteo Geocoding API
- Open-Meteo Forecast API

## Getting Started

### 1. Clone the Repository

git clone https://github.com/amiridevali/weather-app.git

### 2. Open the Project

Open the project directory in your preferred code editor.

### 3. Run the Application

Start a local development server, such as the Live Server extension in Visual Studio Code.

Since the application uses JavaScript modules, it must be served through a local development server.

## API

This project uses the following Open-Meteo services:

- **Geocoding API:** Searches for cities and retrieves their geographic coordinates.
- **Forecast API:** Retrieves current weather conditions and hourly and daily forecasts.

No API key is required.

## Project Structure

```text
weather-app/
├── index.html
├── style.css
├── main.js
├── fetch.js
└── README.md
```

## Author

**Ali Amiri**

[GitHub Profile](https://github.com/amiridevali)
