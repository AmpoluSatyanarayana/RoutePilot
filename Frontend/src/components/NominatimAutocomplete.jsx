import React, { useEffect, useRef, useState } from "react";

const NominatimAutocomplete = ({ onSelect, className = "" }) => {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const wrapperRef = useRef(null);

  useEffect(() => {
    const trimmedQuery = query.trim();

    if (!trimmedQuery) {
      setSuggestions([]);
      setShowSuggestions(false);
      setLoading(false);
      return;
    }

    if (trimmedQuery.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        setLoading(true);

        const url =
          "https://nominatim.openstreetmap.org/search" +
          `?format=json` +
          `&q=${encodeURIComponent(trimmedQuery)}` +
          `&limit=5` +
          `&addressdetails=1`;

        console.log("Searching:", trimmedQuery);
        console.log("URL:", url);

        const response = await fetch(url, {
          signal: controller.signal,
          headers: {
            Accept: "application/json",
          },
        });

        if (!response.ok) {
          throw new Error(
            `Nominatim error: ${response.status}`
          );
        }

        const data = await response.json();

        console.log("Nominatim results:", data);

        setSuggestions(Array.isArray(data) ? data : []);
        setShowSuggestions(true);

      } catch (error) {

        if (error.name === "AbortError") {
          return;
        }

        console.error("Nominatim error:", error);

        setSuggestions([]);
        setShowSuggestions(true);

      } finally {
        setLoading(false);
      }
    }, 500);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };

  }, [query]);


  const handleSelect = (place) => {

    console.log("Selected place:", place);

    setQuery(place.display_name);

    setSuggestions([]);
    setShowSuggestions(false);

    if (onSelect) {
      onSelect(place);
    }
  };


  useEffect(() => {

    const handleClickOutside = (event) => {

      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target)
      ) {
        setShowSuggestions(false);
      }

    };

    document.addEventListener(
      "mousedown",
      handleClickOutside
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
    };

  }, []);


  return (
    <div
      ref={wrapperRef}
      className={`relative w-[356px] ${className}`}
    >

      <input
        type="text"
        value={query}

        onChange={(e) => {
          setQuery(e.target.value);
          setShowSuggestions(true);
        }}

        onFocus={() => {
          if (suggestions.length > 0) {
            setShowSuggestions(true);
          }
        }}

        placeholder="Search city or place..."

        className="
          w-full
          h-[64px]
          px-6
          rounded-xl
          bg-amber-400
          text-slate-900
          text-xl
          outline-none
          border-2
          border-transparent
          focus:border-white
          placeholder:text-slate-700
        "
      />


      {loading && (

        <div
          className="
            absolute
            top-[70px]
            left-0
            right-0
            bg-white
            text-slate-700
            px-5
            py-4
            rounded-lg
            shadow-xl
            z-[1000]
          "
        >
          Searching...
        </div>

      )}


      {showSuggestions &&
        !loading &&
        suggestions.length > 0 && (

          <div
            className="
              absolute
              top-[70px]
              left-0
              right-0
              bg-white
              rounded-lg
              shadow-xl
              overflow-hidden
              z-[1000]
              border
              border-slate-200
            "
          >

            {suggestions.map((place) => (

              <button
                key={place.place_id}
                type="button"
                onClick={() => handleSelect(place)}

                className="
                  w-full
                  text-left
                  px-5
                  py-4
                  hover:bg-slate-100
                  transition
                  border-b
                  border-slate-100
                  last:border-b-0
                "
              >

                <div
                  className="
                    font-semibold
                    text-slate-900
                    text-base
                  "
                >
                  {place.name ||
                    place.display_name.split(",")[0]}
                </div>

                <div
                  className="
                    text-sm
                    text-slate-500
                    mt-1
                    line-clamp-2
                  "
                >
                  {place.display_name}
                </div>

              </button>

            ))}

          </div>

        )}


      {showSuggestions &&
        !loading &&
        query.trim().length >= 2 &&
        suggestions.length === 0 && (

          <div
            className="
              absolute
              top-[70px]
              left-0
              right-0
              bg-white
              text-slate-600
              px-5
              py-4
              rounded-lg
              shadow-xl
              z-[1000]
              text-sm
            "
          >
            No places found
          </div>

        )}

    </div>
  );
};

export default NominatimAutocomplete;