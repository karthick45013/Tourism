document.addEventListener('DOMContentLoaded', () => {
    const MAX_TRIP_DAYS = 10;
    const MAX_TRAVELERS = 10;

    const stageOneJSON = localStorage.getItem('stageOneTrip');
    if (!stageOneJSON) {
        alert("Trip details not found. Please start planning again.");
        window.location.href = 'destinations.html';
        return;
    }
    const stageOneDetails = JSON.parse(stageOneJSON);
    const { from, fromKey, destination, destinationKey, travelMonth, travelMonthLabel } = stageOneDetails;
    const duration = Math.min(MAX_TRIP_DAYS, Math.max(1, parseInt(stageOneDetails.duration, 10) || 1));
    const travelers = Math.min(MAX_TRAVELERS, Math.max(1, parseInt(stageOneDetails.travelers, 10) || 1));
    const monthNumber = Math.min(12, Math.max(1, parseInt(travelMonth, 10) || (new Date().getMonth() + 1)));
    const monthLabel = String(travelMonthLabel || '').trim() || new Date(2000, monthNumber - 1, 1).toLocaleString('en-US', { month: 'long' });
    const dataKey = (destinationKey || String(destination).toLowerCase()).toLowerCase();
    const destinationName = destination || (dataKey.charAt(0).toUpperCase() + dataKey.slice(1));
    const fromName = String(from || '').trim();
    const fromDataKey = (fromKey || String(fromName).toLowerCase()).toLowerCase();
    let selectedActivity = null;

    // Retrieve full destination data from the global TRAVEL_DATA object
    const destinationData = window.TRAVEL_DATA[dataKey];

    // --- IMAGE DISPLAY LOGIC ---
    const bannerElement = document.getElementById('destination-banner');

    if (destinationData && destinationData.imageUrl) {
        // Set the image as a background property
        bannerElement.style.backgroundImage = `url('${destinationData.imageUrl}')`;
    } else {
        // Use local fallback image when destination image is unavailable
        bannerElement.style.backgroundImage = 'url("images/hero-jungle.jpg")';
    }
    // ---------------------------

    // --- BANNER TEXT DISPLAY LOGIC ---
    const bannerTitleElement = document.getElementById('banner-title');
    const bannerSubtitleElement = document.getElementById('banner-subtitle');

    if (destinationData && destinationData.bannerTitle) {
        bannerTitleElement.textContent = destinationData.bannerTitle;
    } else {
        bannerTitleElement.textContent = `${destinationName.toUpperCase()}: DISCOVER YOUR ADVENTURE`;
    }
    if (destinationData && destinationData.bannerSubtitle) {
        bannerSubtitleElement.textContent = destinationData.bannerSubtitle;
    } else {
        bannerSubtitleElement.textContent = `${duration} Days of Discovery`;
    }
    // ---------------------------------

    // Update Header and Summary
    document.getElementById('activity-header').textContent = `Select Your Interest for ${destinationName}!`;
    document.getElementById('trip-summary').textContent = `${fromName ? `${fromName} to ` : ''}${destinationName} for ${duration} day${duration > 1 ? 's' : ''} with ${travelers} traveler${travelers > 1 ? 's' : ''}.`;

    const previewSection = document.getElementById('activity-preview');
    const previewTitle = document.getElementById('preview-title');
    const previewLocation = document.getElementById('preview-location');
    const previewTopicDetails = document.getElementById('preview-topic-details');
    const previewItineraryTitle = document.getElementById('preview-itinerary-title');
    const previewItinerary = document.getElementById('preview-itinerary');
    const viewFinalPlanBtn = document.getElementById('view-final-plan-btn');

    function getPreferenceKeywords(activity) {
        const keywordMap = {
            culture: ['museum', 'temple', 'palace', 'history', 'heritage', 'cathedral', 'basilica', 'stupa', 'vatican'],
            adventure: ['hike', 'mount', 'mountain', 'park', 'explore', 'trip', 'nature', 'garden'],
            food: ['food', 'market', 'dining', 'street', 'restaurant', 'local', 'shopping']
        };
        return keywordMap[activity] || [];
    }

    function toRadians(value) {
        return (Number(value) * Math.PI) / 180;
    }

    function haversineKm(a, b) {
        if (!a || !b) return 0;
        const lat1 = Number(a.lat);
        const lon1 = Number(a.lng);
        const lat2 = Number(b.lat);
        const lon2 = Number(b.lng);
        if ([lat1, lon1, lat2, lon2].some((n) => Number.isNaN(n))) return 0;

        const earthRadiusKm = 6371;
        const dLat = toRadians(lat2 - lat1);
        const dLon = toRadians(lon2 - lon1);
        const aa =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
        const c = 2 * Math.atan2(Math.sqrt(aa), Math.sqrt(1 - aa));
        return earthRadiusKm * c;
    }

    function estimateRoundTripFlightUSD(fromData, toData, totalDays, totalTravelers) {
        if (!fromData || !toData || !fromData.coordinates || !toData.coordinates) return 0;
        const distanceOneWayKm = haversineKm(fromData.coordinates, toData.coordinates);
        if (!distanceOneWayKm || distanceOneWayKm < 1) return 0;

        const roundTripDistanceKm = distanceOneWayKm * 2;
        const baseFarePerTraveler = 70;
        const perKmFare = 0.09;
        let perTravelerRoundTrip = baseFarePerTraveler + (roundTripDistanceKm * perKmFare);

        if (totalDays >= 8) perTravelerRoundTrip *= 1.08;
        if (totalDays >= 12) perTravelerRoundTrip *= 1.12;

        const total = perTravelerRoundTrip * Math.max(1, totalTravelers);
        return Math.round(total / 10) * 10;
    }

    function estimateActivitiesCostUSD(activity, totalDays, totalTravelers) {
        const perPersonPerDay = {
            culture: 28,
            adventure: 42,
            food: 34
        };
        const key = String(activity || '').toLowerCase();
        const rate = perPersonPerDay[key] || 30;
        const total = rate * Math.max(1, totalDays) * Math.max(1, totalTravelers);
        return Math.round(total / 10) * 10;
    }

    function getSeasonalFactors(month) {
        const peakMonths = [6, 7, 8, 12];
        const shoulderMonths = [3, 4, 5, 9, 10, 11];
        if (peakMonths.includes(month)) {
            return { flight: 1.24, stay: 1.18, activities: 1.12, season: 'Peak' };
        }
        if (shoulderMonths.includes(month)) {
            return { flight: 1.08, stay: 1.06, activities: 1.04, season: 'Shoulder' };
        }
        return { flight: 0.93, stay: 0.95, activities: 0.96, season: 'Off-season' };
    }

    function getSeasonalPopularityHints(season, destinationName, activity) {
        const act = String(activity || '').toLowerCase();
        if (season === 'Peak') {
            const base = [
                `Start early for top spots in ${destinationName} before peak crowds.`,
                `Reserve must-visit experiences in advance due to high demand.`,
                `Prefer sunset/evening windows for popular attractions and photo points.`
            ];
            if (act === 'food') base[1] = `Book famous restaurants early and explore night food streets in ${destinationName}.`;
            if (act === 'adventure') base[2] = `Choose early outdoor slots for better weather and lighter trail traffic.`;
            return base;
        }
        if (season === 'Shoulder') {
            return [
                `Balanced city exploration with moderate crowd levels in ${destinationName}.`,
                `Mix iconic places and local neighborhoods for better pace.`,
                `Use flexible time slots to cover both highlights and hidden gems.`
            ];
        }
        return [
            `Focus on local culture and indoor highlights for comfort in ${destinationName}.`,
            `Add cozy cafes, museum time, and shorter walks between landmarks.`,
            `Keep a flexible weather-safe evening plan with local experiences.`
        ];
    }

    function getSeasonalPlacePool(destinationKey, season, activity, destinationName) {
        const key = String(destinationKey || '').toLowerCase();
        const act = String(activity || '').toLowerCase();
        const seasonalPlaces = {
            tokyo: {
                Peak: ['Shibuya Sky sunrise slot', 'Asakusa evening lanes', 'Ueno Park summer events', 'TeamLab night entry', 'Tokyo Bay promenade'],
                Shoulder: ['Meiji Shrine', 'Yanaka old streets', 'Odaiba waterfront', 'Kichijoji/Inokashira Park', 'Akihabara walk'],
                'Off-season': ['Tokyo National Museum', 'Ginza indoor arcades', 'Senso-ji early visit', 'Roppongi Art Triangle', 'Tsukiji indoor market']
            },
            paris: {
                Peak: ['Eiffel Tower early access', 'Seine sunset cruise', 'Louvre timed slot', 'Montmartre evening walk', 'Tuileries Garden'],
                Shoulder: ['Le Marais lanes', 'Musee d Orsay', 'Luxembourg Gardens', 'Canal Saint-Martin', 'Latin Quarter walk'],
                'Off-season': ['Louvre wings and galleries', 'Covered passages', 'Opera Garnier interiors', 'Sainte-Chapelle', 'Indoor cafe trail']
            },
            london: {
                Peak: ['Tower Bridge riverside', 'South Bank sunset', 'Camden Market', 'Sky Garden booking slot', 'Hyde Park loop'],
                Shoulder: ['Greenwich day route', 'Notting Hill lanes', 'Borough Market', 'Kensington Museums', 'Covent Garden'],
                'Off-season': ['British Museum deep route', 'National Gallery', 'West End indoor plan', 'Leadenhall Market', 'Historic pubs trail']
            },
            rome: {
                Peak: ['Colosseum early slot', 'Trevi Fountain at dusk', 'Roman Forum morning', 'Trastevere food lanes', 'Piazza Navona'],
                Shoulder: ['Aventine Hill', 'Villa Borghese', 'Pantheon + old streets', 'Testaccio district', 'Campo de Fiori'],
                'Off-season': ['Vatican Museums long route', 'Capitoline Museums', 'Basilica interiors trail', 'Local trattoria crawl', 'Underground catacomb tour']
            },
            kathmandu: {
                Peak: ['Swayambhunath sunrise', 'Pashupatinath riverside', 'Boudhanath evening lights', 'Bhaktapur day trip', 'Thamel night market'],
                Shoulder: ['Patan Durbar Square', 'Garden of Dreams', 'Local monastery circuit', 'Ason market lanes', 'Nagarkot viewpoint'],
                'Off-season': ['Kathmandu museums', 'Indoor craft workshops', 'Temple heritage circuit', 'Cafe + local food route', 'Cultural performance evening']
            }
        };

        const destinationSeasonPool = seasonalPlaces[key]?.[season] || [];
        if (destinationSeasonPool.length) {
            return destinationSeasonPool;
        }

        const byActivity = {
            culture: [`Main heritage district in ${destinationName}`, `Top museum route in ${destinationName}`, `Historic center walk in ${destinationName}`],
            adventure: [`Scenic viewpoint in ${destinationName}`, `Popular nature route near ${destinationName}`, `Outdoor exploration circuit in ${destinationName}`],
            food: [`Famous market streets in ${destinationName}`, `Top local restaurants in ${destinationName}`, `Street-food lane in ${destinationName}`]
        };
        return byActivity[act] || byActivity.culture;
    }

    function buildSeasonAwareItinerary(baseItinerary, season, days, destinationName, activity, destinationKey) {
        const base = Array.isArray(baseItinerary) ? baseItinerary : [];
        const hints = getSeasonalPopularityHints(season, destinationName, activity);
        const placePool = getSeasonalPlacePool(destinationKey, season, activity, destinationName);
        const totalDays = Math.max(1, days);
        const adapted = [];

        for (let i = 0; i < totalDays; i += 1) {
            const preferredPlace = placePool[i % placePool.length];
            const fallbackPlan = base[i] || base[base.length - 1] || `Explore ${destinationName}`;
            const planCore = preferredPlace ? `${preferredPlace}` : fallbackPlan;
            const hint = hints[i % hints.length];
            adapted.push(`${planCore}. ${hint}`);
        }
        return adapted;
    }

    function buildFinalTripDetails(activity) {
        const data = destinationData;
        const fromData = window.TRAVEL_DATA[fromDataKey];
        const seasonalFactors = getSeasonalFactors(monthNumber);
        const seasonAwareItinerary = buildSeasonAwareItinerary(
            data.itinerary,
            seasonalFactors.season,
            duration,
            destinationName,
            activity,
            dataKey
        );

        const userBudget = stageOneDetails.budget ? Number(stageOneDetails.budget) : Math.round((data.budgetPerDay * duration * travelers) * seasonalFactors.stay + estimateRoundTripFlightUSD(fromData, data, duration, travelers) * seasonalFactors.flight);
        const flightRoundTripUSD = Math.round(estimateRoundTripFlightUSD(fromData, data, duration, travelers) * seasonalFactors.flight);

        let remainingBudget = userBudget - flightRoundTripUSD;
        if (remainingBudget < 0) remainingBudget = 0;

        const activitiesCostUSD = Math.round(remainingBudget * 0.2);
        const stayUSD = Math.round(remainingBudget * 0.4);
        const foodUSD = Math.round(remainingBudget * 0.3);
        const localTransportUSD = Math.max(0, remainingBudget - activitiesCostUSD - stayUSD - foodUSD);
        const stayAndLocalBudget = stayUSD + foodUSD + localTransportUSD;

        const totalBudget = flightRoundTripUSD + stayAndLocalBudget + activitiesCostUSD; // Which should equal userBudget, unless flight alone > userBudget
        const budgetEstimate = `$${totalBudget.toLocaleString()} (for ${travelers} people)`;

        return {
            from: fromName || null,
            fromKey: fromDataKey || null,
            destination: destinationName,
            destinationKey: dataKey,
            travelMonth: monthNumber,
            travelMonthLabel: monthLabel,
            seasonBand: seasonalFactors.season,
            duration: duration,
            travelers: travelers,
            budget: budgetEstimate,
            budgetBreakdown: {
                stayLocal: stayAndLocalBudget,
                stay: stayUSD,
                food: foodUSD,
                localTransport: localTransportUSD,
                activities: activitiesCostUSD,
                flightRoundTrip: flightRoundTripUSD,
                total: totalBudget
            },
            itinerary: seasonAwareItinerary,
            requirements: {
                visa: data.visaRequired,
                food: data.localFood,
                stay: data.stayInfo
            },
            targetCurrency: data.currency,
            targetRateToUSD: data.rateToUSD,
            activityPreference: activity
        };
    }

    function renderActivityPreview(activity) {
        const data = destinationData;
        const country = data.country || 'Unknown Country';
        const keywords = getPreferenceKeywords(activity);
        const seasonalFactors = getSeasonalFactors(monthNumber);
        const recommended = data.itinerary
            .filter(item => keywords.some(k => item.toLowerCase().includes(k)))
            .slice(0, 3);
        const previewSource = recommended.length ? recommended : data.itinerary.slice(0, 3);
        const itineraryToShow = buildSeasonAwareItinerary(
            previewSource,
            seasonalFactors.season,
            Math.min(3, previewSource.length || 3),
            destinationName,
            activity,
            dataKey
        );
        const cultureSummary = data.history || 'Cultural details are not available yet.';
        const adventureSummary = `Top outdoor experiences in ${destinationName} with stay guidance: ${data.stayInfo}`;
        const foodSummary = `Signature local foods in ${destinationName}: ${data.localFood.join(', ')}`;

        previewTitle.textContent = `${activity.charAt(0).toUpperCase() + activity.slice(1)} Plan for ${destinationName}`;
        previewLocation.textContent = `Place: ${destinationName}, Country: ${country}`;

        if (activity === 'culture') {
            previewTopicDetails.textContent = `${cultureSummary} Season: ${seasonalFactors.season} (${monthLabel}).`;
            previewItineraryTitle.textContent = 'Cultural Highlights';
        } else if (activity === 'adventure') {
            previewTopicDetails.textContent = `${adventureSummary} Season: ${seasonalFactors.season} (${monthLabel}).`;
            previewItineraryTitle.textContent = 'Adventure Highlights';
        } else {
            previewTopicDetails.textContent = `${foodSummary} Season: ${seasonalFactors.season} (${monthLabel}).`;
            previewItineraryTitle.textContent = 'Food Highlights';
        }

        previewItinerary.innerHTML = itineraryToShow.map(item => `<li>${item}</li>`).join('');
        previewSection.classList.remove('is-hidden');
        previewSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // ATTACH LISTENERS TO ACTIVITY BUTTONS
    document.querySelectorAll('.select-activity-btn').forEach(button => {
        button.addEventListener('click', (e) => {

            const activity = e.target.closest('.activity-card').getAttribute('data-activity');
            const data = destinationData;

            if (!data) {
                alert(`Sorry, we don't have detailed information for ${destinationName} yet.`);
                return;
            }

            selectedActivity = activity;
            renderActivityPreview(activity);
        });
    });

    viewFinalPlanBtn.addEventListener('click', () => {
        if (!selectedActivity) {
            alert('Please select an activity first.');
            return;
        }

        const finalTripDetails = buildFinalTripDetails(selectedActivity);
        localStorage.setItem('currentTrip', JSON.stringify(finalTripDetails));
        localStorage.removeItem('stageOneTrip');
        window.location.href = 'results.html';
    });
});
