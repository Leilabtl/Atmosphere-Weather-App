/**
 * Atmosphere - Weather Application Core
 * Uses the Open-Meteo forecast and geocoding APIs
 */

const elements = {
    countrySearch: document.getElementById('countrySearch'),
    countryList: document.getElementById('countryList'),
    weatherContent: document.getElementById('weatherContent'),
    forecastPanel: document.getElementById('forecastPanel'),
    initialState: document.getElementById('initialState'),
    locationName: document.getElementById('locationName'),
    tempValue: document.getElementById('tempValue'),
    currentCondition: document.getElementById('currentCondition'),
    humidityValue: document.getElementById('humidityValue'),
    windValue: document.getElementById('windValue'),
    precipValue: document.getElementById('precipValue'),
    weatherIcon: document.getElementById('weatherIcon'),
    weatherDesc: document.getElementById('weatherDesc'),
    forecastGrid: document.getElementById('forecastGrid')
};

let searchTimeout = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    displayResults(START_PLACES);
    elements.countrySearch.addEventListener('input', handleSearch);
});

// Places shown before the user searches
const START_PLACES = [
    { name: 'Helsinki', country: 'Finland', latitude: 60.17, longitude: 24.94 },
    { name: 'Kotka', country: 'Finland', latitude: 60.47, longitude: 26.95 },
    { name: 'Tampere', country: 'Finland', latitude: 61.50, longitude: 23.79 },
    { name: 'Oulu', country: 'Finland', latitude: 65.01, longitude: 25.47 },
    { name: 'Rovaniemi', country: 'Finland', latitude: 66.50, longitude: 25.73 },
    { name: 'Stockholm', country: 'Sweden', latitude: 59.33, longitude: 18.07 },
    { name: 'Tallinn', country: 'Estonia', latitude: 59.44, longitude: 24.75 },
    { name: 'Berlin', country: 'Germany', latitude: 52.52, longitude: 13.41 },
    { name: 'Paris', country: 'France', latitude: 48.85, longitude: 2.35 },
    { name: 'London', country: 'United Kingdom', latitude: 51.51, longitude: -0.13 },
    { name: 'Istanbul', country: 'Turkey', latitude: 41.01, longitude: 28.95 },
    { name: 'Tehran', country: 'Iran', latitude: 35.69, longitude: 51.42 },
    { name: 'Seoul', country: 'South Korea', latitude: 37.57, longitude: 126.98 },
    { name: 'Tokyo', country: 'Japan', latitude: 35.69, longitude: 139.69 },
    { name: 'New York', country: 'United States', latitude: 40.71, longitude: -74.01 }
];

// Handle search with debounce
function handleSearch() {
    clearTimeout(searchTimeout);
    const query = elements.countrySearch.value.trim();
    
    if (query.length < 2) {
        displayResults(START_PLACES);
        return;
    }

    searchTimeout = setTimeout(async () => {
        const results = await searchLocations(query);
        displayResults(results);
    }, 300);
}

// Search locations (cities/countries) via Geocoding API
async function searchLocations(query) {
    try {
        const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=10&language=en&format=json`);
        if (!response.ok) throw new Error('Search failed');
        const data = await response.json();
        return data.results || [];
    } catch (error) {
        console.error('Search error:', error);
        return [];
    }
}

// Display places in the sidebar list
function displayResults(items) {
    elements.countryList.innerHTML = '';
    
    if (items.length === 0) {
        elements.countryList.innerHTML = '<div class="country-item">No results found</div>';
        return;
    }

    items.forEach(item => {
        const div = document.createElement('div');
        div.className = 'country-item';

        const admin1 = item.admin1 ? `, ${item.admin1}` : '';
        div.innerHTML = `
            <span style="font-size: 1.2rem">📍</span>
            <div style="display: flex; flex-direction: column">
                <span style="font-weight: 600">${item.name}</span>
                <span style="font-size: 0.75rem; color: var(--text-muted)">${item.country}${admin1}</span>
            </div>
        `;
        div.addEventListener('click', () => selectLocation(`${item.name}, ${item.country}`, item.latitude, item.longitude));
        elements.countryList.appendChild(div);
    });
}

// Handle location selection
async function selectLocation(name, lat, lng) {
    // Hide initial state and show content
    elements.initialState.style.display = 'none';
    elements.weatherContent.style.display = 'block';
    elements.forecastPanel.style.display = 'flex';
    
    // Add loading class
    elements.weatherContent.classList.add('loading');
    elements.forecastPanel.classList.add('loading');
    
    try {
        const weather = await fetchWeather(lat, lng);
        updateUI(name, weather);
    } catch (error) {
        console.error('Error fetching weather:', error);
        alert('Could not load weather data for this location.');
    } finally {
        elements.weatherContent.classList.remove('loading');
        elements.forecastPanel.classList.remove('loading');
    }
}

// Fetch weather data from Open-Meteo
async function fetchWeather(lat, lng) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current_weather=true&daily=temperature_2m_max,temperature_2m_min,weathercode&timezone=auto&hourly=relativehumidity_2m,precipitation_probability`;
    
    const response = await fetch(url);
    if (!response.ok) throw new Error('Weather fetch failed');
    return await response.json();
}

// Update UI with fetched data
function updateUI(countryName, weather) {
    const current = weather.current_weather;
    const daily = weather.daily;
    const hourly = weather.hourly;

    // Current weather details
    elements.locationName.textContent = countryName;
    elements.tempValue.textContent = Math.round(current.temperature);
    elements.currentCondition.textContent = getWeatherInfo(current.weathercode).label;
    
    // Stats
    // Hourly values start at midnight, so find the entry for the current hour
    const hour = Math.max(0, hourly.time.indexOf(`${current.time.slice(0, 13)}:00`));
    elements.humidityValue.textContent = `${hourly.relativehumidity_2m[hour]}%`;
    elements.windValue.textContent = `${current.windspeed} km/h`;
    elements.precipValue.textContent = `${hourly.precipitation_probability[hour]}%`;

    // Icon and background
    const weatherInfo = getWeatherInfo(current.weathercode);
    elements.weatherIcon.textContent = weatherInfo.icon;
    elements.weatherDesc.textContent = weatherInfo.label;
    
    // Smooth background change
    document.body.style.background = `var(${weatherInfo.bg})`;

    // Forecast
    renderForecast(daily);
}

// Render 5-day forecast
function renderForecast(daily) {
    elements.forecastGrid.innerHTML = '';
    
    // Skip today (index 0) and take next 5 days
    for (let i = 1; i < 6; i++) {
        const date = new Date(daily.time[i]);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
        const weatherInfo = getWeatherInfo(daily.weathercode[i]);
        const maxTemp = Math.round(daily.temperature_2m_max[i]);
        const minTemp = Math.round(daily.temperature_2m_min[i]);

        const card = document.createElement('div');
        card.className = 'forecast-card';
        card.innerHTML = `
            <span class="forecast-day">${dayName}</span>
            <span class="forecast-icon">${weatherInfo.icon}</span>
            <span class="forecast-temp">${maxTemp}°</span>
            <span style="font-size: 0.8rem; opacity: 0.6">${minTemp}°</span>
        `;
        elements.forecastGrid.appendChild(card);
    }
}

// Map WMO codes to labels, icons, and backgrounds
function getWeatherInfo(code) {
    const mapping = {
        0: { label: 'Clear Sky', icon: '☀️', bg: '--bg-sunny' },
        1: { label: 'Mainly Clear', icon: '🌤️', bg: '--bg-sunny' },
        2: { label: 'Partly Cloudy', icon: '⛅', bg: '--bg-cloudy' },
        3: { label: 'Overcast', icon: '☁️', bg: '--bg-cloudy' },
        45: { label: 'Foggy', icon: '🌫️', bg: '--bg-cloudy' },
        48: { label: 'Foggy', icon: '😶‍🌫️', bg: '--bg-cloudy' },
        51: { label: 'Light Drizzle', icon: '🌦️', bg: '--bg-rainy' },
        53: { label: 'Drizzle', icon: '🌦️', bg: '--bg-rainy' },
        55: { label: 'Heavy Drizzle', icon: '🌦️', bg: '--bg-rainy' },
        56: { label: 'Freezing Drizzle', icon: '🌧️', bg: '--bg-rainy' },
        57: { label: 'Freezing Drizzle', icon: '🌧️', bg: '--bg-rainy' },
        61: { label: 'Light Rain', icon: '🌧️', bg: '--bg-rainy' },
        63: { label: 'Rain', icon: '🌧️', bg: '--bg-rainy' },
        65: { label: 'Heavy Rain', icon: '🌧️', bg: '--bg-rainy' },
        66: { label: 'Freezing Rain', icon: '🌧️', bg: '--bg-rainy' },
        67: { label: 'Freezing Rain', icon: '🌧️', bg: '--bg-rainy' },
        71: { label: 'Light Snow', icon: '❄️', bg: '--bg-snowy' },
        73: { label: 'Snow', icon: '❄️', bg: '--bg-snowy' },
        75: { label: 'Heavy Snow', icon: '❄️', bg: '--bg-snowy' },
        77: { label: 'Snow Grains', icon: '❄️', bg: '--bg-snowy' },
        80: { label: 'Rain Showers', icon: '🌦️', bg: '--bg-rainy' },
        81: { label: 'Rain Showers', icon: '🌦️', bg: '--bg-rainy' },
        82: { label: 'Heavy Showers', icon: '🌧️', bg: '--bg-rainy' },
        85: { label: 'Snow Showers', icon: '🌨️', bg: '--bg-snowy' },
        86: { label: 'Heavy Snow Showers', icon: '🌨️', bg: '--bg-snowy' },
        95: { label: 'Thunderstorm', icon: '🌩️', bg: '--bg-stormy' },
        96: { label: 'Thunderstorm with Hail', icon: '⛈️', bg: '--bg-stormy' },
        99: { label: 'Thunderstorm with Hail', icon: '⛈️', bg: '--bg-stormy' }
    };

    return mapping[code] || { label: 'Unknown', icon: '🌍', bg: '--bg-default' };
}
