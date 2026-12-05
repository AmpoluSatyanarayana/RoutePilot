import React from "react";
import ReactDOMServer from "react-dom/server";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  Tooltip,
  useMap,
} from "react-leaflet";

import L from "leaflet";
import "leaflet/dist/leaflet.css";

import {
  Cloud,
  CloudRain,
  Wind,
  Sun,
} from "react-feather";

import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import iconUrl from "leaflet/dist/images/marker-icon.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";

import startIconUrl from "../assets/start.svg";
import endIconUrl from "../assets/end.svg";


// ======================================================
// FIX LEAFLET DEFAULT ICON
// ======================================================

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl,
  iconUrl,
  shadowUrl,
});


// ======================================================
// WEATHER ICON COMPONENT
// ======================================================

function getWeatherIconComponent(
  weather,
  size = 24,
  color = "white"
) {
  const w = weather?.toLowerCase() || "";

  if (w.includes("rain")) {
    return <CloudRain color={color} size={size} />;
  }

  if (w.includes("cloud")) {
    return <Cloud color={color} size={size} />;
  }

  if (w.includes("wind")) {
    return <Wind color={color} size={size} />;
  }

  if (
    w.includes("sunny") ||
    w.includes("clear")
  ) {
    return <Sun color={color} size={size} />;
  }

  return <Sun color={color} size={size} />;
}


// ======================================================
// WEATHER MARKER
// ======================================================

function createWeatherIcon(weather) {
  let bgColor = "#facc15";

  const w = weather?.toLowerCase() || "";

  let WeatherIcon = Sun;

  if (w.includes("rain")) {
    bgColor = "#3b82f6";
    WeatherIcon = CloudRain;
  }

  else if (w.includes("cloud")) {
    bgColor = "#64748b";
    WeatherIcon = Cloud;
  }

  else if (w.includes("wind")) {
    bgColor = "#fbbf24";
    WeatherIcon = Wind;
  }

  else if (
    w.includes("sunny") ||
    w.includes("clear")
  ) {
    WeatherIcon = Sun;
  }


  // Convert the React Feather icon into SVG markup
  const iconMarkup =
    ReactDOMServer.renderToStaticMarkup(
      <WeatherIcon
        color="white"
        size={22}
        strokeWidth={2.5}
      />
    );


  const html = `
    <div style="
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background-color: ${bgColor};
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0 5px rgba(0,0,0,0.3);
      border: 2px solid white;
      user-select: none;
      cursor: pointer;
    ">
      ${iconMarkup}
    </div>
  `;


  return new L.DivIcon({
    html,
    className: "",
    iconSize: [40, 40],
    iconAnchor: [20, 40],
    popupAnchor: [0, -40],
  });
}


// ======================================================
// START ICON
// ======================================================

const greenFlagIcon = new L.Icon({
  iconUrl: startIconUrl,
  iconSize: [40, 40],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
});


// ======================================================
// END ICON
// ======================================================

const redFlagIcon = new L.Icon({
  iconUrl: endIconUrl,
  iconSize: [40, 40],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
});


// ======================================================
// FIT MAP TO ROUTE
// ======================================================

function FitRoute({ route, stops }) {

  const map = useMap();


  React.useEffect(() => {

    if (!route?.length && !stops?.length) {
      return;
    }


    let points = [];


    // Full ORS route
    if (route?.length) {

      points = route.map(([lon, lat]) => [
        lat,
        lon,
      ]);

    }


    // Fallback to weather points
    else if (stops?.length) {

      points = stops.map((stop) => [
        Number(stop.lat),
        Number(stop.lon),
      ]);

    }


    if (points.length > 0) {

      const bounds = L.latLngBounds(points);

      map.fitBounds(bounds, {
        padding: [40, 40],
      });

    }

  }, [route, stops, map]);


  return null;
}


// ======================================================
// MAIN MAP COMPONENT
// ======================================================

const WeatherRouteMap = ({
  stops = [],
  route = [],
}) => {


  // ----------------------------------------------------
  // Safety check
  // ----------------------------------------------------

  if (
    (!stops || stops.length === 0) &&
    (!route || route.length === 0)
  ) {

    return (
      <div className="
        flex
        items-center
        justify-center
        h-[600px]
        bg-slate-200
        rounded-lg
      ">
        <p className="text-lg text-slate-700">
          No route data available
        </p>
      </div>
    );

  }


  // ----------------------------------------------------
  // Weather marker path
  // ----------------------------------------------------

  const stopPath = (stops || []).map((stop) => [

    Number(stop.lat),

    Number(stop.lon),

  ]);


  // ----------------------------------------------------
  // FULL ORS ROAD ROUTE
  //
  // ORS gives:
  //
  // [longitude, latitude]
  //
  // Leaflet needs:
  //
  // [latitude, longitude]
  // ----------------------------------------------------

  const routePath = (route || []).map(
    ([lon, lat]) => [
      Number(lat),
      Number(lon),
    ]
  );


  // ----------------------------------------------------
  // Initial map center
  // ----------------------------------------------------

  let center = [20, 78];


  if (routePath.length > 0) {

    center = routePath[0];

  }

  else if (stopPath.length > 0) {

    center = stopPath[0];

  }


  return (

    <MapContainer
      center={center}
      zoom={7}
      scrollWheelZoom={true}
      style={{
        height: "600px",
        width: "100%",
        border: "6px solid #101828",
        borderRadius: "10px",
      }}
    >


      {/* ================================================= */}
      {/* MAP TILES */}
      {/* ================================================= */}

      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />


      {/* ================================================= */}
      {/* AUTOMATICALLY FIT MAP TO COMPLETE ROUTE */}
      {/* ================================================= */}

      <FitRoute
        route={route}
        stops={stops}
      />


      {/* ================================================= */}
      {/* ACTUAL ROAD ROUTE */}
      {/* ================================================= */}

      {routePath.length > 1 && (

        <Polyline
          positions={routePath}
          pathOptions={{
            color: "#2563eb",
            weight: 6,
            opacity: 0.8,
          }}
        />

      )}


      {/* ================================================= */}
      {/* WEATHER / LOCATION MARKERS */}
      {/* ================================================= */}

      {(stops || []).map((stop, idx) => {


        let icon;


        // START
        if (idx === 0) {

          icon = greenFlagIcon;

        }


        // END
        else if (
          idx === stops.length - 1
        ) {

          icon = redFlagIcon;

        }


        // WEATHER POINT
        else {

          icon = createWeatherIcon(
            stop.forecast?.weather
          );

        }


        return (

          <Marker
            key={`${stop.town}-${idx}`}
            position={[
              Number(stop.lat),
              Number(stop.lon),
            ]}
            icon={icon}
          >


            {/* ----------------------------------------- */}
            {/* TOWN TOOLTIP */}
            {/* ----------------------------------------- */}

            <Tooltip
              direction="right"
              offset={[10, 0]}
            >

              <span
                style={{
                  fontWeight: "600",
                  fontSize: "14px",
                  color: "#333",
                }}
              >
                {stop.town}
              </span>

            </Tooltip>


            {/* ----------------------------------------- */}
            {/* WEATHER POPUP */}
            {/* ----------------------------------------- */}

            <Popup>

              <div
                style={{
                  fontFamily: "sans-serif",
                  lineHeight: 1.5,
                  textAlign: "center",
                }}
              >


                {/* Weather icon */}

                <div
                  style={{
                    marginBottom: 8,
                    display: "flex",
                    justifyContent: "center",
                  }}
                >

                  {getWeatherIconComponent(
                    stop.forecast?.weather,
                    48,
                    "#facc15"
                  )}

                </div>


                {/* Town */}

                <div
                  style={{
                    fontWeight: "bold",
                    fontSize: "1.4rem",
                    marginBottom: 12,
                  }}
                >
                  {stop.town}
                </div>


                {/* Weather information */}

                <div
                  style={{
                    fontSize: "1rem",
                    color: "#333",
                  }}
                >

                  <div>
                    <strong>Arrival:</strong>{" "}
                    {new Date(
                      stop.arrival_time
                    ).toLocaleString()}
                  </div>


                  <div>
                    <strong>Distance:</strong>{" "}
                    {stop.distance_km} km
                  </div>


                  <div>
                    <strong>Weather:</strong>{" "}
                    {stop.forecast?.weather}
                  </div>


                  <div>
                    <strong>Temp:</strong>{" "}
                    {stop.forecast?.temperature} °C
                  </div>


                  <div>
                    <strong>Wind:</strong>{" "}
                    {stop.forecast?.wind_speed} m/s
                  </div>

                </div>

              </div>

            </Popup>

          </Marker>

        );

      })}


    </MapContainer>

  );

};


export default WeatherRouteMap;