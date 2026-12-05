import React, { useState } from "react";

import WeatherRouteMap from "./WeatherRouteMap";
import NominatimAutocomplete from "./NominatimAutocomplete";
import WeatherPathGrid from "./WeatherPathGrid";


const TripPlanner = () => {

  // ==================================================
  // State
  // ==================================================

  const [isClicked, setIsClicked] =
    useState(false);

  const [start, setStart] =
    useState({});

  const [destination, setDestination] =
    useState({});

  const [Pathweather, setPathweather] =
    useState([]);

  const [route, setRoute] =
    useState([]);

  const [isLoading, setIsLoading] =
    useState(false);


  // ==================================================
  // Get route + weather
  // ==================================================

  const getIntermediateLocations =
    async (
      start,
      destination
    ) => {

      console.log(
        "Got clicked by Find"
      );


      setIsLoading(true);

      setPathweather([]);

      setRoute([]);


      try {

        const response =
          await fetch(
            "http://localhost:3000/route/intermediate-locations",
            {
              method: "POST",

              headers: {
                "Content-Type":
                  "application/json",
              },

              body: JSON.stringify({

                start: [

                  Number(start.lon),

                  Number(start.lat),

                ],

                end: [

                  Number(
                    destination.lon
                  ),

                  Number(
                    destination.lat
                  ),

                ],

              }),

            }
          );


        // ==========================================
        // Handle backend error
        // ==========================================

        if (!response.ok) {

          let errorData = {};

          try {

            errorData =
              await response.json();

          }
          catch {

            errorData = {};

          }


          console.error(
            "Backend error:",
            errorData
          );


          let message =
            errorData.details ||
            errorData.error ||
            `Server error: ${response.status}`;


          // If Axios returned an object

          if (
            typeof message ===
            "object"
          ) {

            message =
              message.error?.message ||
              message.message ||
              JSON.stringify(
                message
              );

          }


          throw new Error(
            message
          );

        }


        // ==========================================
        // Read successful response
        // ==========================================

        const data =
          await response.json();


        console.log(
          "Route response:",
          data
        );


        // ==========================================
        // Weather points
        // ==========================================

        setPathweather(

          Array.isArray(
            data.results
          )
            ? data.results
            : []

        );


        // ==========================================
        // Complete road route
        // ==========================================

        setRoute(

          Array.isArray(
            data.route
          )
            ? data.route
            : []

        );

      }

      catch (error) {

        console.error(
          "Failed to fetch route:",
          error
        );


        alert(
          `Unable to get route.\n\n${error.message}`
        );

      }

      finally {

        setIsLoading(false);

      }

    };


  // ==================================================
  // Find button
  // ==================================================

  const handleClick =
    async () => {

      if (
        !Object.keys(start).length ||
        !Object.keys(destination).length
      ) {

        alert(
          "Please select both starting point and destination."
        );

        return;

      }


      setIsClicked(true);


      await getIntermediateLocations(
        start,
        destination
      );

    };


  // ==================================================
  // UI
  // ==================================================

  return (

    <div className="min-h-full py-32">


      {/* ============================================ */}
      {/* SEARCH SECTION */}
      {/* ============================================ */}

      <div
        className="
          w-[90vw]
          rounded-2xl
          min-h-[50vh]
          bg-slate-900
          mx-auto
          p-8
        "
      >

        <div
          className="
            flex
            w-full
            min-h-[35vh]
            gap-10
          "
        >


          {/* ======================================== */}
          {/* START */}
          {/* ======================================== */}

          <section
            className="
              w-1/2
              flex
              items-center
              justify-center
            "
          >

            <div
              className="
                flex
                flex-col
                gap-4
              "
            >

              <div
                className="
                  font-bold
                  text-2xl
                  text-white
                  text-center
                "
              >
                Starting Point
              </div>


              <NominatimAutocomplete
                onSelect={(place) => {

                  setStart(place);

                }}

                className="rounded-lg"
              />

            </div>

          </section>


          {/* ======================================== */}
          {/* DESTINATION */}
          {/* ======================================== */}

          <section
            className="
              w-1/2
              flex
              items-center
              justify-center
            "
          >

            <div
              className="
                flex
                flex-col
                gap-4
              "
            >

              <div
                className="
                  font-bold
                  text-2xl
                  text-white
                  text-center
                "
              >
                Destination Point
              </div>


              <NominatimAutocomplete
                onSelect={(place) => {

                  setDestination(place);

                }}

                className="rounded-lg"
              />

            </div>

          </section>

        </div>


        {/* ============================================ */}
        {/* FIND BUTTON */}
        {/* ============================================ */}

        <div
          className="
            flex
            justify-center
            items-center
            text-white
            mt-4
          "
        >

          <button
            onClick={handleClick}
            disabled={isLoading}
            className="
              bg-amber-400
              text-slate-900
              px-8
              font-bold
              text-lg
              py-2
              rounded-lg
              cursor-pointer
              disabled:opacity-50
              disabled:cursor-not-allowed
            "
          >

            {isLoading
              ? "Finding Route..."
              : "Find"}

          </button>

        </div>

      </div>


      {/* ============================================ */}
      {/* WEATHER GRID */}
      {/* ============================================ */}

      {isClicked && (

        <div
          className="
            w-[80vw]
            rounded-2xl
            py-10
            min-h-[50vh]
            my-10
            mx-auto
          "
        >

          <WeatherPathGrid
            Pathweather={Pathweather}
            isLoading={isLoading}
            className="w-full"
          />

        </div>

      )}


      {/* ============================================ */}
      {/* MAP */}
      {/* ============================================ */}

      {isClicked &&
        !isLoading &&
        route.length > 0 && (

          <div
            className="
              w-[80vw]
              rounded-2xl
              py-10
              min-h-[50vh]
              my-10
              mx-auto
            "
          >

            <div>

              <h1
                className="
                  text-2xl
                  font-semibold
                  mb-4
                "
              >
                Route Map with Weather
              </h1>


              <WeatherRouteMap
                stops={Pathweather}
                route={route}
              />

            </div>

          </div>

        )}

    </div>

  );

};


export default TripPlanner;