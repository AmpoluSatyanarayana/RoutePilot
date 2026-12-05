
import express from "express";
import axios from "axios";
import dotenv from "dotenv";
import haversine from "haversine-distance";

dotenv.config();

const router = express.Router();

const ORS_API_KEY = process.env.ORS_API_KEY;
const OWM_API_KEY = process.env.OWM_API_KEY;

const ORS_URL = "https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson";
const HTTP_TIMEOUT = 20000;

const NOMINATIM_HEADERS = {
    "User-Agent": "RoutePilot/1.0"
};

// ======================================================
// SEARCH PLACES
// ======================================================

router.get("/search-places", async (req, res) => {
    const { q } = req.query;

    console.log("Place search:", q);

    if (!q || q.trim().length < 2) {
        return res.json([]);
    }

    try {
        const response = await axios.get("https://nominatim.openstreetmap.org/search", {
            params: {
                q: q.trim(),
                format: "json",
                limit: 5,
                addressdetails: 1
            },
            headers: NOMINATIM_HEADERS,
            timeout: HTTP_TIMEOUT
        });

        res.json(response.data);

    } catch (error) {
        console.error("Nominatim search error:", error.response?.data || error.message);

        res.status(502).json({
            error: "Failed to search places"
        });
    }
});

// ======================================================
// INTERMEDIATE LOCATIONS
// ======================================================

router.post("/intermediate-locations", async (req, res) => {
    const { start, end } = req.body;

    console.log("Start:", start);
    console.log("End:", end);

    if (!validateCoordinates(start, end)) {
        return res.status(400).json({
            error: "Invalid start or end coordinates"
        });
    }

    if (!ORS_API_KEY || !OWM_API_KEY) {
        return res.status(500).json({
            error: "API keys are missing from the backend .env file"
        });
    }

    try {
        const result = await getRouteWeather(start, end);

        console.log("Sampled points:", result.results.length);

        res.json({
            results: result.results,
            route: result.route
        });

    } catch (error) {
        console.error("Failed to get route:", error.response?.data || error.message);

        res.status(502).json({
            error: error.message || "Failed to get intermediate towns"
        });
    }
});

// ======================================================
// COORDINATE VALIDATION
// ======================================================

function validateCoordinates(start, end) {
    const valid = (coord) => {
        return Array.isArray(coord) &&
            coord.length >= 2 &&
            Number.isFinite(Number(coord[0])) &&
            Number.isFinite(Number(coord[1])) &&
            Number(coord[0]) >= -180 &&
            Number(coord[0]) <= 180 &&
            Number(coord[1]) >= -90 &&
            Number(coord[1]) <= 90;
    };

    return valid(start) && valid(end);
}

// ======================================================
// FETCH ROUTE FROM HEIGIT / OPENROUTESERVICE
// ======================================================

async function fetchRoute(start, end) {
    if (!ORS_API_KEY) {
        throw new Error("ORS_API_KEY is missing from .env file");
    }

    try {
        const response = await axios.post(ORS_URL, {
            coordinates: [
                [Number(start[0]), Number(start[1])],
                [Number(end[0]), Number(end[1])]
            ]
        }, {
            headers: {
                Authorization: ORS_API_KEY,
                "Content-Type": "application/json",
                Accept: "application/geo+json, application/json"
            },
            timeout: HTTP_TIMEOUT
        });

        const feature = response.data?.features?.[0];
        const coords = feature?.geometry?.coordinates;

        if (!Array.isArray(coords) || coords.length < 2) {
            throw new Error("Invalid route received from routing service");
        }

        return response.data;

    } catch (error) {
        const status = error.response?.status;

        console.error("Routing API error:", status || error.code || "");
        console.error("Routing API response:", error.response?.data || error.message);

        if (status === 401 || status === 403) {
            throw new Error("Invalid API key. Check your ORS_API_KEY in .env");
        }

        if (status === 429) {
            throw new Error("Routing API request limit reached");
        }

        if (status === 404) {
            throw new Error("Routing API endpoint not found");
        }

        if (error.code === "ECONNABORTED") {
            throw new Error("Routing API request timed out");
        }

        throw new Error(error.message || "Unable to fetch route");
    }
}

// ======================================================
// CUMULATIVE DISTANCES
// ======================================================

function computeCumulativeDistances(coords) {
    const distances = [0];

    for (let i = 1; i < coords.length; i++) {
        const prev = {
            lat: coords[i - 1][1],
            lon: coords[i - 1][0]
        };

        const curr = {
            lat: coords[i][1],
            lon: coords[i][0]
        };

        const distance = haversine(prev, curr);

        distances.push(distances[i - 1] + distance);
    }

    return distances;
}

// ======================================================
// SAMPLING INTERVAL
// ======================================================

function getSamplingInterval(totalDistanceMeters) {
    const maxPoints = 15;
    const interval = totalDistanceMeters / maxPoints;

    if (interval < 10000) return 10000;
    if (interval < 20000) return 20000;
    if (interval < 30000) return 30000;

    return Math.ceil(interval / 10000) * 10000;
}

// ======================================================
// SAMPLE ROUTE POINTS
// ======================================================

function samplePoints(coords, distances, interval) {
    const sampled = [];
    let nextTarget = interval;

    for (let i = 0; i < distances.length; i++) {
        if (distances[i] >= nextTarget) {
            sampled.push({
                coord: coords[i],
                distance: distances[i],
                index: i
            });

            nextTarget += interval;
        }
    }

    // Always include starting point

    if (sampled[0]?.index !== 0) {
        sampled.unshift({
            coord: coords[0],
            distance: 0,
            index: 0
        });
    }

    // Always include destination

    if (sampled.at(-1)?.index !== coords.length - 1) {
        sampled.push({
            coord: coords.at(-1),
            distance: distances.at(-1),
            index: coords.length - 1
        });
    }

    return sampled;
}

// ======================================================
// ARRIVAL TIMES
// ======================================================

function computeBlendedArrivalTimes(coords, steps, distances) {
    if (!Array.isArray(steps) || steps.length === 0) {
        throw new Error("ORS steps missing or malformed");
    }

    const orsArrival = Array(coords.length).fill(0);
    const avgSpeed = 11.89;

    for (const step of steps) {
        if (!Array.isArray(step.way_points) || !Number.isFinite(Number(step.duration))) {
            continue;
        }

        const [startIdx, endIdx] = step.way_points;
        const stepLength = endIdx - startIdx;

        if (stepLength <= 0 || startIdx < 0 || endIdx >= coords.length) {
            continue;
        }

        const durationPerStep = step.duration / stepLength;

        for (let i = startIdx + 1; i <= endIdx; i++) {
            orsArrival[i] = orsArrival[i - 1] + durationPerStep;
        }
    }

    const distanceBased = distances.map(distance => distance / avgSpeed);

    const blended = orsArrival.map((time, index) => {
        return (time + distanceBased[index]) / 2;
    });

    return blended;
}

// ======================================================
// WEATHER
// ======================================================

async function fetchWeather(lat, lon, timestamp) {
    if (!OWM_API_KEY) {
        throw new Error("OWM_API_KEY is missing from .env file");
    }

    const weatherRes = await axios.get("https://api.openweathermap.org/data/2.5/forecast", {
        params: {
            lat,
            lon,
            appid: OWM_API_KEY,
            units: "metric"
        },
        timeout: HTTP_TIMEOUT
    });

    const forecasts = weatherRes.data?.list;

    if (!Array.isArray(forecasts) || forecasts.length === 0) {
        throw new Error("No weather forecast data received");
    }

    const closest = forecasts.reduce((prev, curr) => {
        return Math.abs(curr.dt * 1000 - timestamp) <
            Math.abs(prev.dt * 1000 - timestamp) ? curr : prev;
    });

    return closest;
}

// ======================================================
// REVERSE GEOCODING
// ======================================================

async function reverseGeocode(lat, lon) {
    const geoRes = await axios.get("https://nominatim.openstreetmap.org/reverse", {
        params: {
            lat,
            lon,
            format: "json"
        },
        headers: NOMINATIM_HEADERS,
        timeout: HTTP_TIMEOUT
    });

    const addr = geoRes.data?.address || {};

    return (
        addr.city ||
        addr.town ||
        addr.village ||
        addr.municipality ||
        addr.county ||
        addr.state ||
        "Unknown"
    );
}

// ======================================================
// MAIN ROUTE WEATHER FUNCTION
// ======================================================

export async function getRouteWeather(start, end) {
    try {
        // Fetch route

        const routeData = await fetchRoute(start, end);
        const feature = routeData.features?.[0];

        if (!feature) {
            throw new Error("No route found between selected locations");
        }

        const coords = feature.geometry?.coordinates;

        if (!Array.isArray(coords) || coords.length < 2) {
            throw new Error("Invalid route coordinates received");
        }

        const steps = feature.properties?.segments?.[0]?.steps;

        // Calculate cumulative distances

        const distances = computeCumulativeDistances(coords);
        const totalDistance = distances.at(-1);

        // Calculate sampling interval

        const interval = getSamplingInterval(totalDistance);

        // Sample route points

        const sampled = samplePoints(coords, distances, interval);

        // Calculate arrival times

        const allArrivalTimes = computeBlendedArrivalTimes(coords, steps, distances);

        const arrivalTimes = sampled.map(point => {
            return allArrivalTimes[point.index];
        });

        const now = Date.now();
        const results = [];

        // Fetch weather and location for every sampled point

        for (let i = 0; i < sampled.length; i++) {
            const point = sampled[i];
            const [lon, lat] = point.coord;

            const timestamp = now + arrivalTimes[i] * 1000;

            const forecast = await fetchWeather(lat, lon, timestamp);
            const location = await reverseGeocode(lat, lon);

            results.push({
                town: location,
                lat,
                lon,
                distance_km: (point.distance / 1000).toFixed(1),
                arrival_time: new Date(timestamp).toISOString(),

                forecast: {
                    temperature: forecast.main?.temp ?? null,
                    weather: forecast.weather?.[0]?.description ?? "Unavailable",
                    wind_speed: forecast.wind?.speed ?? null
                }
            });
        }

        return {
            results,
            route: coords
        };

    } catch (error) {
        console.error(
            "Error generating weather forecast route:",
            error.response?.data || error.message
        );

        throw error;
    }
}

export default router;
