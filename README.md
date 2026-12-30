# Atmosphere

**Current weather and a 5-day forecast for any city.**

**[Try it in your browser](https://leilabtl.github.io/Atmosphere-Weather-App/)**

![Weather in Helsinki](screenshot.png)

## What it does

- Finds cities around the world as you type
- Shows temperature, humidity, wind and chance of rain for the current hour
- Shows a 5-day forecast
- Changes the background with the weather

## How it works

The page asks [Open-Meteo](https://open-meteo.com/) for the place and the forecast. Open-Meteo is free and needs no API key, so the app has no server and no secrets.

## Run it on your computer

```bash
git clone https://github.com/Leilabtl/Atmosphere-Weather-App.git
cd Atmosphere-Weather-App
python -m http.server 8080
```

Open http://localhost:8080.

## Built with

HTML, CSS, JavaScript
