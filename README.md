# Weather App

A responsive weather app that shows current conditions, a 24-hour forecast and a 7-day forecast for cities around the world. Built with plain HTML, CSS and JavaScript, with no frameworks, build step or API key.

**[View the live app](https://phantomhackur.github.io/weather-app/)**

![Weather app showing current conditions and forecasts for London](screenshots/day.png)

## Features

- **City search** with suggestions as you type
- **Current weather**: temperature, "feels like", humidity, wind, pressure, sunrise and sunset
- **24-hour and 7-day forecasts** with the chance of rain
- **Live local clock** in the time zone of the chosen city
- **Day and night themes** that follow the time of day in that city
- **°C / °F switch**
- **My location** option using the browser's location permission
- **Remembers** your last city and temperature unit
- **Responsive layout** for phones, tablets and desktops

## Screenshots

### Night theme

![Night theme showing the weather in Tokyo](screenshots/night.png)

### City search

![City suggestions shown while typing Paris](screenshots/search.png)

### Mobile

<img src="screenshots/mobile.png" alt="Weather app on a phone-sized screen" width="320">

## Built with

- HTML5
- CSS3: Grid, Flexbox and custom properties
- JavaScript: Fetch API, async/await, Geolocation and localStorage
- [Open-Meteo](https://open-meteo.com/) for weather and city data
- GitHub Pages for hosting

## Getting started

```bash
git clone https://github.com/PHANTOMhackur/weather-app.git
cd weather-app
```

Open `index.html` in a browser. There is nothing to install, but you need an internet connection to load the weather.

## How it works

1. The city name is sent to the Open-Meteo **Geocoding API**, which returns matching places with their latitude and longitude.
2. Those coordinates are sent to the Open-Meteo **Forecast API**, which returns the current, hourly and daily weather.
3. `script.js` turns the response into text and icons, and updates the page.

| API | Endpoint |
| --- | --- |
| Geocoding | `https://geocoding-api.open-meteo.com/v1/search` |
| Forecast | `https://api.open-meteo.com/v1/forecast` |

## Project structure

```text
weather-app/
├── index.html      Page structure
├── style.css       Layout, colors and themes
├── script.js       API calls and page updates
├── screenshots/    Images used in this README
└── README.md
```

To change the look of the app, edit the color variables at the top of `style.css`.

## Privacy

The last city and temperature unit are saved only in your browser. If you use **My location**, your coordinates are sent to Open-Meteo to get the forecast, and the app does not save them.

## Credits

Weather data by [Open-Meteo](https://open-meteo.com/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Author

[PHANTOMhackur](https://github.com/PHANTOMhackur)
