
const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");

const statusMessage = document.getElementById("statusMessage");

let latestRequest = 0;

const weatherCodes = {
    0: "Clear Sky",
    1: "Mainly Clear",
    2: "Partly Cloudy",
    3: "Overcast",
    45: "Foggy",
    48: "Depositing Rime Fog",
    51: "Light Drizzle",
    53: "Moderate Drizzle",
    55: "Heavy Drizzle",
    61: "Slight Rain",
    63: "Moderate Rain",
    65: "Heavy Rain",
    71: "Slight Snow",
    73: "Moderate Snow",
    75: "Heavy Snow",
    80: "Rain Showers",
    81: "Moderate Showers",
    82: "Violent Showers",
    95: "Thunderstorm",
    96: "Thunderstorm with Hail",
    99: "Thunderstorm with Heavy Hail"
};

function setStatus(message) {
    statusMessage.textContent = message;
}

function getDirection(degrees) {
    const directions = [
        "N", "NE", "E", "SE",
        "S", "SW", "W", "NW"
    ];

    return directions[Math.round(degrees / 45) % 8];
}

function formatTime(value) {
    if (!value) return "--:--";

    return new Date(value).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });
}

function displayDate() {
    document.getElementById("currentDate").textContent =
        new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });
}

async function searchCity(city) {
    city = city.trim();

    if (!city) {
        setStatus("Please enter a city name.");
        return;
    }

    const requestId = ++latestRequest;

    setStatus("Searching city...");

    try {
        const url =
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

        const response = await fetch(url);

        if (!response.ok) throw new Error("City search failed");

        const data = await response.json();

        if (requestId !== latestRequest) return;

        if (!data.results || data.results.length === 0) {
            setStatus("City not found. Try another city.");
            return;
        }

        const place = data.results[0];

        cityInput.value = place.name;

        const fullLocation = [
            place.name,
            place.admin1,
            place.country
        ].filter(Boolean).join(", ");

        await getWeather(
            place.latitude,
            place.longitude,
            fullLocation,
            requestId
        );

    } catch (error) {
        if (requestId === latestRequest) {
            setStatus("Unable to search city. Please try again.");
        }
        console.error(error);
    }
}


async function reverseGeocode(latitude, longitude) {
    try {
        const url =
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&addressdetails=1&lat=${latitude}&lon=${longitude}`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Location lookup failed");
        }

        const data = await response.json();
        const address = data.address || {};

        const city =
            address.city ||
            address.town ||
            address.municipality ||
            address.village ||
            address.district ||
            address.city_district ||
            address.state_district ||
            "Location unavailable";

        const state = address.state || "";
        const country = address.country || "";

        return [city, state, country]
            .filter(Boolean)
            .join(", ");

    } catch (error) {
        console.error(error);
        return "Location unavailable";
    }
}


async function getWeather(latitude, longitude, city, requestId) {
    try {
        setStatus("Loading weather data...");

        const url =
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,visibility&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&forecast_days=1`;

        const response = await fetch(url);

        if (!response.ok) throw new Error("Weather API failed");

        const data = await response.json();

        if (requestId !== latestRequest) return;

        updateWeather(data, city);

        setStatus("");

    } catch (error) {
        if (requestId === latestRequest) {
            setStatus("Unable to load weather. Please try again.");
        }

        console.error(error);
    }
}

function updateWeather(data, city) {
    const current = data.current;
    const daily = data.daily;

    document.getElementById("cityName").textContent = city;

    document.getElementById("weatherDescription").textContent =
        weatherCodes[current.weather_code] || "Unknown Condition";

    document.getElementById("temperature").textContent =
        `${Math.round(current.temperature_2m)}°C`;

    document.getElementById("feelsLike").textContent =
        `${Math.round(current.apparent_temperature)}°C`;

    document.getElementById("minTemp").textContent =
        `${Math.round(daily.temperature_2m_min[0])}°C`;

    document.getElementById("maxTemp").textContent =
        `${Math.round(daily.temperature_2m_max[0])}°C`;

    document.getElementById("humidity").textContent =
        `${current.relative_humidity_2m}%`;

    document.getElementById("windSpeed").textContent =
        `${current.wind_speed_10m} km/h`;

    document.getElementById("pressure").textContent =
        `${Math.round(current.pressure_msl)} hPa`;

    document.getElementById("visibility").textContent =
        `${(current.visibility / 1000).toFixed(1)} km`;

    document.getElementById("clouds").textContent =
        `${current.cloud_cover}%`;

    document.getElementById("windDirection").textContent =
        getDirection(current.wind_direction_10m);

    document.getElementById("sunrise").textContent =
        formatTime(daily.sunrise[0]);

    document.getElementById("sunset").textContent =
        formatTime(daily.sunset[0]);

    displayDate();
}

function detectLocation() {
    if (!navigator.geolocation) {
        setStatus("Location unavailable. Showing Ahmedabad.");
        searchCity("Ahmedabad");
        return;
    }

    const requestId = ++latestRequest;

    setStatus("Detecting your location...");

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            if (requestId !== latestRequest) return;

            const latitude = position.coords.latitude;
            const longitude = position.coords.longitude;
            console.log("Detected Latitude:", latitude);
            console.log("Detected Longitude:", longitude);

            setStatus("Location detected. Updating weather...");

            const city = await reverseGeocode(latitude, longitude);

            if (requestId !== latestRequest) return;

            cityInput.value = city;

            await getWeather(
                latitude,
                longitude,
                city,
                requestId
            );
        },

        () => {
            if (requestId !== latestRequest) return;

            setStatus("Location permission denied. Showing Ahmedabad.");
            searchCity("Ahmedabad");
        },

        {
            enableHighAccuracy: false,
            timeout: 12000,
            maximumAge: 300000
        }
    );
}

searchBtn.addEventListener("click", () => {
    searchCity(cityInput.value);
});

cityInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        searchCity(cityInput.value);
    }
});



displayDate();
detectLocation();
