const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';

const WEATHER_CODE_DESCRIPTIONS = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Freezing drizzle',
  57: 'Freezing drizzle',
  61: 'Light rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Freezing rain',
  67: 'Heavy freezing rain',
  71: 'Light snow',
  73: 'Moderate snow',
  75: 'Heavy snow',
  77: 'Snow grains',
  80: 'Light showers',
  81: 'Moderate showers',
  82: 'Violent showers',
  85: 'Light snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Thunderstorm with heavy hail',
};

const WEATHER_CODE_ICONS = {
  0: '☀️',
  1: '🌤️',
  2: '⛅',
  3: '☁️',
  45: '🌫️',
  48: '🌫️',
  51: '🌦️',
  53: '🌦️',
  55: '🌧️',
  56: '🌧️',
  57: '🌧️',
  61: '🌧️',
  63: '🌧️',
  65: '🌧️',
  66: '🌧️',
  67: '🌧️',
  71: '🌨️',
  73: '🌨️',
  75: '🌨️',
  77: '🌨️',
  80: '🌧️',
  81: '🌧️',
  82: '⛈️',
  85: '🌨️',
  86: '🌨️',
  95: '⛈️',
  96: '⛈️',
  99: '⛈️',
};

const getDescription = (code) => WEATHER_CODE_DESCRIPTIONS[code] || 'Unknown';
const getIcon = (code) => WEATHER_CODE_ICONS[code] || '🌈';
const getShortLabel = (code) => {
  const label = getDescription(code);
  return label.split(':')[0];
};

const handleResponse = async (response) => {
  const text = await response.text();

  if (response.ok) {
    return JSON.parse(text);
  }

  let message = `Failed to fetch weather data (${response.status})`;

  try {
    const data = JSON.parse(text);
    message = data.message || message;
  } catch {
    message = text || message;
  }

  throw new Error(message);
};

const geocodeCity = async (city) => {
  const response = await fetch(
    `${GEOCODE_URL}?name=${encodeURIComponent(city)}&count=1`
  );

  const data = await handleResponse(response);

  if (!data.results || data.results.length === 0) {
    throw new Error('City not found. Try a different name or include a country code.');
  }

  return data.results[0];
};

const buildDailyForecast = (dailyData) => {
  return dailyData.time.map((dateString, index) => {
    const date = new Date(`${dateString}T12:00:00`);
    const weatherCode = dailyData.weathercode[index];
    const tempMax = dailyData.temperature_2m_max[index];
    const tempMin = dailyData.temperature_2m_min[index];

    return {
      dt: Math.floor(date.getTime() / 1000),
      temp: {
        day: (tempMax + tempMin) / 2,
        min: tempMin,
        max: tempMax,
      },
      weather: [
        {
          main: getShortLabel(weatherCode),
          description: getDescription(weatherCode),
          icon: getIcon(weatherCode),
        },
      ],
    };
  });
};

const getCurrentHumidity = (currentTime, hourly) => {
  if (!hourly || !hourly.time || !hourly.relativehumidity_2m) {
    return null;
  }

  const index = hourly.time.indexOf(currentTime);
  if (index === -1) {
    return null;
  }

  return hourly.relativehumidity_2m[index] ?? null;
};

export const getWeather = async (city) => {
  const location = await geocodeCity(city);

  const response = await fetch(
    `${WEATHER_URL}?latitude=${location.latitude}&longitude=${location.longitude}&current_weather=true&hourly=relativehumidity_2m&daily=weathercode,temperature_2m_max,temperature_2m_min&timezone=auto`
  );

  const data = await handleResponse(response);

  const currentWeather = data.current_weather;
  const humidity = getCurrentHumidity(currentWeather.time, data.hourly);
  const weatherCode = currentWeather.weathercode;

  return {
    location: {
      name: location.name,
      country: location.country ?? location.country_code ?? '',
    },
    current: {
      temp: currentWeather.temperature,
      feels_like: currentWeather.temperature,
      humidity: humidity ?? 0,
      wind_speed: currentWeather.windspeed,
      weather: [
        {
          main: getShortLabel(weatherCode),
          description: getDescription(weatherCode),
          icon: getIcon(weatherCode),
        },
      ],
    },
    daily: buildDailyForecast(data.daily),
  };
};
