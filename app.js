/*
 * app.js
 *
 * This script implements the core functionality of the Okeechobee
 * Distance Map.  It initializes a MapLibre GL JS map centered on
 * Okeechobee, Florida, draws circular buffers around the city,
 * allows users to click anywhere on the map to measure distances,
 * and provides a simple search bar that uses the Nominatim API to
 * geocode addresses.  All calculations for distances and circles
 * are performed using Turf.js.
 */

// Okeechobee coordinates (longitude, latitude)
const okeechobeeCoords = [-80.83028, 27.24667];

// Track the user's marker across clicks
let userMarker = null;

document.addEventListener('DOMContentLoaded', () => {
    // Initialise MapLibre with the Carto Voyager basemap.  This public
    // style includes major highways, cities and labels without an API key.
    const map = new maplibregl.Map({
        container: 'map',
        style: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
        center: okeechobeeCoords,
        zoom: 7
    });

    // Add navigation controls
    map.addControl(new maplibregl.NavigationControl(), 'top-right');

    // Marker at Okeechobee
    new maplibregl.Marker({ color: '#e63946' })
        .setLngLat(okeechobeeCoords)
        .setPopup(new maplibregl.Popup().setText('Okeechobee, FL'))
        .addTo(map);

    // Draw radius circles once the basemap is loaded
    map.on('load', () => {
        const radii = [120, 140];                // Radii in miles
        const colors = ['#2196f3', '#4caf50'];   // Colour palette for rings
        radii.forEach((radius, index) => {
            const circle = turf.circle(okeechobeeCoords, radius, {
                steps: 64,
                units: 'miles'
            });
            const sourceId = `circle-${radius}`;
            const fillId = `circle-fill-${radius}`;
            const outlineId = `circle-outline-${radius}`;
            // Add GeoJSON source
            map.addSource(sourceId, {
                type: 'geojson',
                data: circle
            });
            // Fill layer with semi‑transparent colour
            map.addLayer({
                id: fillId,
                type: 'fill',
                source: sourceId,
                paint: {
                    'fill-color': colors[index],
                    'fill-opacity': 0.1
                }
            });
            // Outline layer with a dashed line
            map.addLayer({
                id: outlineId,
                type: 'line',
                source: sourceId,
                paint: {
                    'line-color': colors[index],
                    'line-width': 2,
                    'line-dasharray': [2, 2]
                }
            });
        });
    });

    // Handle map clicks: drop marker, draw line, and compute distance
    map.on('click', (event) => {
        const clickCoords = [event.lngLat.lng, event.lngLat.lat];

        // Remove previous marker if any
        if (userMarker) {
            userMarker.remove();
        }

        // Remove previous line if any
        if (map.getSource('line')) {
            map.removeLayer('line');
            map.removeSource('line');
        }

        // Place a new marker at the clicked location
        userMarker = new maplibregl.Marker({ color: '#f57c00' })
            .setLngLat(clickCoords)
            .addTo(map);

        // Create a GeoJSON LineString connecting Okeechobee to the clicked point
        const lineFeature = {
            type: 'Feature',
            geometry: {
                type: 'LineString',
                coordinates: [okeechobeeCoords, clickCoords]
            }
        };

        // Add the line to the map
        map.addSource('line', { type: 'geojson', data: lineFeature });
        map.addLayer({
            id: 'line',
            type: 'line',
            source: 'line',
            paint: {
                'line-color': '#d32f2f',
                'line-width': 3
            }
        });

        // Compute the straight‑line (geodesic) distance in miles
        const fromPoint = turf.point(okeechobeeCoords);
        const toPoint = turf.point(clickCoords);
        const distanceMiles = turf.distance(fromPoint, toPoint, { units: 'miles' });

        // Show the distance with two decimal places
        document.getElementById('distance-info').innerText =
            `Distance from Okeechobee: ${distanceMiles.toFixed(2)} miles`;
    });

    // Simple search bar using Nominatim for geocoding
    const searchInput = document.getElementById('search-input');
    const searchButton = document.getElementById('search-button');

    function performSearch() {
        const query = searchInput.value.trim();
        if (!query) {
            return;
        }
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
        fetch(url)
            .then((response) => response.json())
            .then((results) => {
                if (results && results.length > 0) {
                    const result = results[0];
                    const lon = parseFloat(result.lon);
                    const lat = parseFloat(result.lat);

                    // Fly to the found location at a city‑level zoom
                    map.flyTo({ center: [lon, lat], zoom: 10 });

                    // Update the user marker
                    if (userMarker) {
                        userMarker.remove();
                    }
                    userMarker = new maplibregl.Marker({ color: '#00796b' })
                        .setLngLat([lon, lat])
                        .addTo(map);

                    // Display the name of the result
                    document.getElementById('distance-info').innerText =
                        `Centered on: ${result.display_name}`;
                } else {
                    alert('Location not found. Please try a different query.');
                }
            })
            .catch((err) => {
                console.error('Geocoding error', err);
                alert('An error occurred while searching.');
            });
    }

    // Trigger geocoding on button click or Enter key
    searchButton.addEventListener('click', () => performSearch());
    searchInput.addEventListener('keypress', (event) => {
        if (event.key === 'Enter') {
            performSearch();
        }
    });
});