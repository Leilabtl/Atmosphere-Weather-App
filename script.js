/**
 * Atmosphere - Weather Application Core
 * Using REST Countries API and Open-Meteo API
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

let allCountries = [];
let searchTimeout = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    fetchInitialCountries();
    elements.countrySearch.addEventListener('input', handleSearch);
});

// Fetch initial countries for the "default" view
async function fetchInitialCountries() {
    try {
        const response = await fetch('https://restcountries.com/v3.1/all?fields=name,latlng,flags,cca2');
        if (!response.ok) throw new Error('Failed to fetch countries');
        
        const data = await response.json();
        allCountries = data.sort((a, b) => a.name.common.localeCompare(b.name.common));
        displayResults(allCountries.slice(0, 20), true); // Show first 20 initially
    } catch (error) {
        console.error('Error fetching countries:', error);
        elements.countryList.innerHTML = '<div class="country-item">Error loading initial locations</div>';
    }
}

// Handle search with debounce
function handleSearch() {
    clearTimeout(searchTimeout);
    const query = elements.countrySearch.value.trim();
    
    if (query.length < 2) {
        displayResults(allCountries.slice(0, 20), true);
        return;
    }

    searchTimeout = setTimeout(async () => {
        const results = await searchLocations(query);
        displayResults(results, false);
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

// Display results in the sidebar list (can be countries or cities)
function displayResults(items, isInitialCountries) {
    elements.countryList.innerHTML = '';
    
    if (items.length === 0) {
        elements.countryList.innerHTML = '<div class="country-item">No results found</div>';
        return;
    }

    items.forEach(item => {
        const div = document.createElement('div');
        div.className = 'country-item';
        
        if (isInitialCountries) {
            // Initial country format
            div.innerHTML = `
                <img src="${item.flags.png}" alt="${item.name.common}">
                <span>${item.name.common}</span>
            `;
            div.addEventListener('click', () => selectLocation(item.name.common, item.latlng[0], item.latlng[1]));
        } else {
            // Geocoding API result format
            const admin1 = item.admin1 ? `, ${item.admin1}` : '';
            div.innerHTML = `
                <span style="font-size: 1.2rem">📍</span>
                <div style="display: flex; flex-direction: column">
                    <span style="font-weight: 600">${item.name}</span>
                    <span style="font-size: 0.75rem; color: var(--text-muted)">${item.country}${admin1}</span>
                </div>
            `;
            div.addEventListener('click', () => selectLocation(`${item.name}, ${item.country}`, item.latitude, item.longitude));
        }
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
    // For humidity/precipitation, take the first value from hourly (current hour)
    elements.humidityValue.textContent = `${hourly.relativehumidity_2m[0]}%`;
    elements.windValue.textContent = `${current.windspeed} km/h`;
    elements.precipValue.textContent = `${hourly.precipitation_probability[0]}%`;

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
        61: { label: 'Light Rain', icon: '🌧️', bg: '--bg-rainy' },
        63: { label: 'Rain', icon: '🌧️', bg: '--bg-rainy' },
        65: { label: 'Heavy Rain', icon: '🌧️', bg: '--bg-rainy' },
        71: { label: 'Light Snow', icon: '❄️', bg: '--bg-snowy' },
        73: { label: 'Snow', icon: '❄️', bg: '--bg-snowy' },
        75: { label: 'Heavy Snow', icon: '❄️', bg: '--bg-snowy' },
        80: { label: 'Rain Showers', icon: '🌦️', bg: '--bg-rainy' },
        81: { label: 'Rain Showers', icon: '🌦️', bg: '--bg-rainy' },
        82: { label: 'Heavy Showers', icon: '🌧️', bg: '--bg-rainy' },
        95: { label: 'Thunderstorm', icon: '🌩️', bg: '--bg-stormy' }
    };

    return mapping[code] || { label: 'Unknown', icon: '🌍', bg: '--bg-default' };
}
