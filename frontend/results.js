// =================================================================
// RESULTS PAGE CONTROLLER (results.html)
// =================================================================

document.addEventListener('DOMContentLoaded', loadTripDetails);

let tripBudgetInUSD = 0;
let tripFlightInUSD = 0;
let tripLandInUSD = 0;
let tripStayInUSD = 0;
let tripFoodInUSD = 0;
let tripTransportInUSD = 0;
let tripActivitiesInUSD = 0;
let tripTravelMonthLabel = '';
let tripSeasonBand = '';
let savedTripsMode = 'local';
let savedTripsState = [];

function getTripFromQuery() {
    const params = new URLSearchParams(window.location.search);
    const encodedTrip = params.get('trip');
    if (!encodedTrip) return null;

    try {
        const parsed = JSON.parse(encodedTrip);
        localStorage.setItem('currentTrip', JSON.stringify(parsed));
        return parsed;
    } catch (error) {
        return null;
    }
}

function updateBudgetDisplay(selectedCurrencyRateToUSD, selectedCurrencyCode, travelersCount) {
    const budgetOutput = document.getElementById('budget-output');
    const travelersOutput = document.getElementById('travelers-output');
    const seasonOutput = document.getElementById('season-output');
    const flightOutput = document.getElementById('flight-output');
    const landOutput = document.getElementById('land-output');

    const targetBudgetAmount = tripBudgetInUSD / selectedCurrencyRateToUSD;
    const formattedAmount = targetBudgetAmount.toLocaleString('en-US', {
        style: 'currency',
        currency: selectedCurrencyCode,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    });

    if (budgetOutput) budgetOutput.textContent = formattedAmount;
    if (travelersOutput) {
        travelersOutput.textContent = `Total estimate for ${travelersCount} traveler${travelersCount > 1 ? 's' : ''} (${selectedCurrencyCode}), including round-trip flights.`;
    }
    if (seasonOutput) {
        if (tripTravelMonthLabel) {
            seasonOutput.textContent = `Travel month: ${tripTravelMonthLabel}${tripSeasonBand ? ` (${tripSeasonBand} season)` : ''}.`;
        } else {
            seasonOutput.textContent = '';
        }
    }
    if (flightOutput) {
        if (tripFlightInUSD > 0) {
            const flightConverted = tripFlightInUSD / selectedCurrencyRateToUSD;
            const flightFormatted = flightConverted.toLocaleString('en-US', {
                style: 'currency',
                currency: selectedCurrencyCode,
                minimumFractionDigits: 0,
                maximumFractionDigits: 0
            });
            flightOutput.textContent = `Round-trip flights: ${flightFormatted}`;
        } else {
            flightOutput.textContent = 'Round-trip flights: N/A';
        }
    }
    if (landOutput) {
        if (tripLandInUSD > 0) {
            const landConverted = tripLandInUSD / selectedCurrencyRateToUSD;
            const landFormatted = landConverted.toLocaleString('en-US', {
                style: 'currency',
                currency: selectedCurrencyCode,
                minimumFractionDigits: 0,
                maximumFractionDigits: 0
            });
            landOutput.textContent = `Stay + local + activities: ${landFormatted}`;
        } else {
            landOutput.textContent = '';
        }
    }

    renderCostBreakdown(selectedCurrencyRateToUSD, selectedCurrencyCode);
}

function formatCurrency(amount, currencyCode) {
    return Number(amount || 0).toLocaleString('en-US', {
        style: 'currency',
        currency: currencyCode,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    });
}

function renderCostBreakdown(rateToUSD, currencyCode) {
    const flightEl = document.getElementById('cost-flight');
    const stayEl = document.getElementById('cost-stay');
    const foodEl = document.getElementById('cost-food');
    const transportEl = document.getElementById('cost-transport');
    const activitiesEl = document.getElementById('cost-activities');
    const totalEl = document.getElementById('cost-total');
    if (!flightEl || !stayEl || !foodEl || !transportEl || !activitiesEl || !totalEl) return;

    const divisor = Number(rateToUSD) || 1;
    flightEl.textContent = formatCurrency(tripFlightInUSD / divisor, currencyCode);
    stayEl.textContent = formatCurrency(tripStayInUSD / divisor, currencyCode);
    foodEl.textContent = formatCurrency(tripFoodInUSD / divisor, currencyCode);
    transportEl.textContent = formatCurrency(tripTransportInUSD / divisor, currencyCode);
    activitiesEl.textContent = formatCurrency(tripActivitiesInUSD / divisor, currencyCode);
    totalEl.textContent = formatCurrency(tripBudgetInUSD / divisor, currencyCode);
}

function setupCurrencyConverter(trip) {
    const sourceSelect = document.getElementById('source-currency-select');
    const sourceAmountInput = document.getElementById('source-amount');
    const targetAmountInput = document.getElementById('target-amount');
    const targetCurrencyLabel = document.getElementById('target-currency-label');
    const destCurrencyDisplay = document.getElementById('destination-currency-code');
    const rateDisplay = document.getElementById('conversion-rate-display');

    if (!sourceSelect || !sourceAmountInput) return;

    const destinationCurrency = trip.targetCurrency;
    const destinationRateToUSD = trip.targetRateToUSD || 1;

    if (targetCurrencyLabel) targetCurrencyLabel.textContent = destinationCurrency;
    if (destCurrencyDisplay) destCurrencyDisplay.textContent = destinationCurrency;

    const existingOptions = Array.from(sourceSelect.options).map(opt => opt.value);
    if (!existingOptions.includes(destinationCurrency)) {
        const newOption = document.createElement('option');
        newOption.value = destinationCurrency;
        newOption.setAttribute('data-rate', destinationRateToUSD);
        newOption.textContent = `${destinationCurrency} (${destinationCurrency})`;
        sourceSelect.appendChild(newOption);
    }
    sourceSelect.value = destinationCurrency;

    function performConversion() {
        const sourceOption = sourceSelect.options[sourceSelect.selectedIndex];
        const sourceRateToUSD = parseFloat(sourceOption.getAttribute('data-rate'));
        const sourceCurrency = sourceOption.value;
        const sourceAmount = Math.max(0, parseFloat(sourceAmountInput.value) || 0);

        const amountInUSD = sourceAmount * sourceRateToUSD;
        const targetAmount = amountInUSD / destinationRateToUSD;
        if (targetAmountInput) targetAmountInput.value = targetAmount.toFixed(2);

        const rate = sourceRateToUSD / destinationRateToUSD;
        if (rateDisplay) rateDisplay.textContent = `1 ${sourceCurrency} ~ ${rate.toFixed(4)} ${destinationCurrency}`;
        updateBudgetDisplay(sourceRateToUSD, sourceCurrency, trip.travelers);
    }

    sourceSelect.addEventListener('change', performConversion);
    sourceAmountInput.addEventListener('input', performConversion);
    performConversion();
}

function parseBudgetToUSD(budgetString) {
    const budgetMatch = String(budgetString || '').match(/[\d,]+/);
    if (!budgetMatch) return 0;
    return parseFloat(budgetMatch[0].replace(/,/g, '')) || 0;
}

function estimateActivitiesCostUSD(activityPreference, totalDays, totalTravelers) {
    const perPersonPerDay = {
        culture: 28,
        adventure: 42,
        food: 34
    };
    const key = String(activityPreference || '').toLowerCase();
    const rate = perPersonPerDay[key] || 30;
    const total = rate * Math.max(1, Number(totalDays) || 1) * Math.max(1, Number(totalTravelers) || 1);
    return Math.round(total / 10) * 10;
}

function renderTransportTips(destinationData) {
    const transportList = document.getElementById('transport-list');
    if (!transportList) return;
    const tips = destinationData && Array.isArray(destinationData.transportTips) ? destinationData.transportTips : [];
    transportList.innerHTML = tips.length ? tips.map(item => `<li>${item}</li>`).join('') : '<li>No local transport guide available.</li>';
}

function encodeTripToQuery(trip) {
    return encodeURIComponent(JSON.stringify(trip));
}

function getSavedTrips() {
    try {
        return JSON.parse(localStorage.getItem('savedTrips') || '[]');
    } catch (_e) {
        return [];
    }
}

function setSavedTrips(trips) {
    localStorage.setItem('savedTrips', JSON.stringify(trips));
}

function renderSavedTrips() {
    const list = document.getElementById('saved-trips-list');
    if (!list) return;
    const trips = savedTripsState;
    if (!trips || !trips.length) {
        list.innerHTML = '<li>No saved trips yet.</li>';
        return;
    }

    list.innerHTML = trips.map((trip, index) => `
        <li>
            ${trip.destination} (${trip.duration} days, ${trip.travelers} traveler${trip.travelers > 1 ? 's' : ''})
            <button class="load-saved-trip btn-secondary" data-index="${index}" data-backend-id="${trip._backendId || ''}">Load</button>
            <button class="delete-saved-trip btn-secondary" data-index="${index}" data-backend-id="${trip._backendId || ''}">Delete</button>
        </li>
    `).join('');
}

function setupShareAndSave(trip) {
    const saveBtn = document.getElementById('save-trip-btn');
    const shareBtn = document.getElementById('share-trip-btn');
    const copyBtn = document.getElementById('copy-link-btn');
    const whatsappBtn = document.getElementById('whatsapp-share-btn');
    const pdfBtn = document.getElementById('export-pdf-btn');
    const status = document.getElementById('share-status');
    const savedTripsList = document.getElementById('saved-trips-list');
    if (!saveBtn || !shareBtn || !copyBtn || !whatsappBtn || !pdfBtn) return;

    const shareLink = `${window.location.origin}${window.location.pathname}?trip=${encodeTripToQuery(trip)}`;

    saveBtn.addEventListener('click', () => {
        if (savedTripsMode === 'backend') {
            syncTripToBackend(trip)
                .then(async () => {
                    await refreshSavedTripsState();
                    if (status) status.textContent = 'Trip saved to your account.';
                })
                .catch(() => {
                    if (status) status.textContent = 'Could not save to account right now.';
                });
            return;
        }

        const trips = getSavedTrips();
        trips.unshift(trip);
        setSavedTrips(trips.slice(0, 15));
        refreshSavedTripsState();
        if (status) status.textContent = 'Trip saved locally.';
    });

    shareBtn.addEventListener('click', async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: `Trip to ${trip.destination}`,
                    text: 'Check out this trip plan',
                    url: shareLink
                });
                if (status) status.textContent = 'Trip shared.';
            } catch (_e) {
                if (status) status.textContent = 'Share canceled.';
            }
        } else {
            if (status) status.textContent = 'Native share is not supported. Use Copy Link.';
        }
    });

    copyBtn.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(shareLink);
            if (status) status.textContent = 'Link copied.';
        } catch (_e) {
            if (status) status.textContent = 'Unable to copy link.';
        }
    });

    whatsappBtn.addEventListener('click', () => {
        const text = encodeURIComponent(`My trip plan to ${trip.destination}: ${shareLink}`);
        window.open(`https://wa.me/?text=${text}`, '_blank');
    });

    pdfBtn.addEventListener('click', () => {
        window.print();
    });

    if (savedTripsList) {
        savedTripsList.addEventListener('click', async (e) => {
            const target = e.target;
            if (!(target instanceof HTMLElement)) return;
            const index = parseInt(target.getAttribute('data-index') || '-1', 10);
            if (index < 0) return;

            if (savedTripsMode === 'backend') {
                const trips = savedTripsState;
                if (target.classList.contains('load-saved-trip')) {
                    localStorage.setItem('currentTrip', JSON.stringify(trips[index]));
                    window.location.reload();
                    return;
                }
                if (target.classList.contains('delete-saved-trip')) {
                    const backendId = Number(target.getAttribute('data-backend-id'));
                    if (!Number.isNaN(backendId) && backendId > 0) {
                        await deleteBackendTrip(backendId);
                    }
                    await refreshSavedTripsState();
                }
                return;
            }

            const trips = getSavedTrips();
            if (target.classList.contains('load-saved-trip')) {
                localStorage.setItem('currentTrip', JSON.stringify(trips[index]));
                window.location.reload();
            }
            if (target.classList.contains('delete-saved-trip')) {
                trips.splice(index, 1);
                setSavedTrips(trips);
                refreshSavedTripsState();
            }
        });
    }

    refreshSavedTripsState();
}

async function syncTripToBackend(trip) {
    const response = await fetch('/api/trips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trip })
    });
    if (!response.ok) {
        throw new Error('Failed to sync trip');
    }
}

async function deleteBackendTrip(id) {
    const response = await fetch(`/api/my/trips/${id}`, {
        method: 'DELETE'
    });
    if (!response.ok) {
        throw new Error('Failed to delete backend trip');
    }
}

async function refreshSavedTripsState() {
    const backendTrips = await fetchAuthenticatedTrips();
    if (backendTrips) {
        savedTripsMode = 'backend';
        savedTripsState = backendTrips;
        renderSavedTrips();
        return;
    }

    savedTripsMode = 'local';
    savedTripsState = getSavedTrips();
    renderSavedTrips();
}

async function fetchAuthenticatedTrips() {
    try {
        const meResponse = await fetch('/api/auth/me');
        if (!meResponse.ok) return null;

        const tripsResponse = await fetch('/api/my/trips');
        if (!tripsResponse.ok) return null;

        const payload = await tripsResponse.json();
        const rows = Array.isArray(payload.trips) ? payload.trips : [];
        return rows.map((row) => ({
            ...(typeof row.tripData === 'object' && row.tripData ? row.tripData : {}),
            _backendId: row.id
        }));
    } catch (_error) {
        return null;
    }
}

function renderItinerary(trip, preference) {
    const itineraryList = document.getElementById('itinerary-list');
    if (!itineraryList) return;
    itineraryList.innerHTML = '';

    const highlightItinerary = (day, plan, pref) => {
        const lowerPlan = plan.toLowerCase();
        const keywords = {
            culture: ['museum', 'temple', 'palace', 'historic', 'gallery', 'heritage'],
            adventure: ['hike', 'mountain', 'explore', 'park', 'nature', 'outdoor'],
            food: ['food', 'market', 'dining', 'restaurant', 'street', 'local']
        };
        const isMatch = (keywords[pref] || []).some(keyword => lowerPlan.includes(keyword));
        if (isMatch) return `<strong>Day ${day}: <span style="color: var(--secondary-color);">${plan}</span> (Recommended)</strong>`;
        return `<strong>Day ${day}:</strong> ${plan}`;
    };

    const itineraryLength = trip.itinerary.length;
    for (let day = 1; day <= trip.duration; day++) {
        const dayItem = document.createElement('li');
        let dayPlan = '';
        if (day === trip.duration) {
            dayPlan = getDepartureDayPlan(trip.destination);
        } else if (day === trip.duration - 1) {
            dayPlan = getPreDepartureShoppingPlan(trip.destination);
        } else if (day <= itineraryLength) {
            dayPlan = trip.itinerary[day - 1];
        } else {
            const genericPlans = [
                'Enjoy a free day for optional activities or sightseeing.',
                'Visit local markets and interact with local culture.',
                'Explore a nearby area outside the city center.',
                'Leisure day: rest and recharge.'
            ];
            const genericIndex = (day - 1 - itineraryLength) % genericPlans.length;
            dayPlan = `[Extra Day] ${genericPlans[genericIndex]}`;
        }
        dayItem.innerHTML = highlightItinerary(day, dayPlan, preference);
        itineraryList.appendChild(dayItem);
    }
}

function getDepartureDayPlan(destination) {
    const city = String(destination || 'the destination');
    return `Hotel check-out, last-minute shopping, airport transfer, and departure from ${city}.`;
}

function getPreDepartureShoppingPlan(destination) {
    const city = String(destination || 'the destination');
    return `Souvenir shopping in key markets, final local food experience, and trip wrap-up in ${city}.`;
}

function getStageOneTripDraft() {
    try {
        const raw = localStorage.getItem('stageOneTrip');
        return raw ? JSON.parse(raw) : null;
    } catch (_error) {
        return null;
    }
}

function loadTripDetails() {
    const queryTrip = getTripFromQuery();
    const tripJSON = queryTrip ? JSON.stringify(queryTrip) : localStorage.getItem('currentTrip');
    if (!tripJSON) {
        const stageOneTrip = getStageOneTripDraft();
        if (stageOneTrip && stageOneTrip.destination) {
            const header = document.getElementById('trip-header');
            if (header) {
                header.textContent = `Draft: ${stageOneTrip.duration || 1}-Day Trip to ${stageOneTrip.destination}`;
            }
            renderVoiceTimeline({
                destination: stageOneTrip.destination,
                duration: stageOneTrip.duration || 1,
                travelers: stageOneTrip.travelers || 1,
                itinerary: []
            }, { mode: 'draft' });
            return;
        }
        const header = document.getElementById('trip-header');
        if (header) header.textContent = 'No Trip Found. Please Plan a Trip First!';
        return;
    }

    let trip;
    try {
        trip = JSON.parse(tripJSON);
    } catch (_e) {
        localStorage.removeItem('currentTrip');
        const header = document.getElementById('trip-header');
        if (header) header.textContent = 'Trip data is invalid. Please plan your trip again.';
        return;
    }

    if (!trip || !trip.destination || !trip.requirements || !Array.isArray(trip.itinerary)) {
        localStorage.removeItem('currentTrip');
        const header = document.getElementById('trip-header');
        if (header) header.textContent = 'Trip data is missing fields. Please plan your trip again.';
        return;
    }

    const travelData = window.TRAVEL_DATA || {};
    const destinationKey = String(trip.destinationKey || trip.destination).toLowerCase();
    const destinationData = travelData[destinationKey];
    const preference = trip.activityPreference || 'culture';
    tripTravelMonthLabel = String(trip.travelMonthLabel || '').trim();
    tripSeasonBand = String(trip.seasonBand || '').trim();
    const breakdown = trip.budgetBreakdown || {};
    tripFlightInUSD = Number(breakdown.flightRoundTrip) || 0;
    const hasActivitiesBreakdown = Number.isFinite(Number(breakdown.activities)) && Number(breakdown.activities) > 0;
    tripActivitiesInUSD = hasActivitiesBreakdown
        ? Number(breakdown.activities)
        : estimateActivitiesCostUSD(preference, trip.duration, trip.travelers);

    let baseLandInUSD = Number(breakdown.stayLocal) || 0;
    if (baseLandInUSD <= 0) {
        const parsedTotal = parseBudgetToUSD(trip.budget);
        baseLandInUSD = Math.max(0, parsedTotal - tripFlightInUSD);
    }

    tripStayInUSD = Number(breakdown.stay) || (baseLandInUSD * 0.45);
    tripFoodInUSD = Number(breakdown.food) || (baseLandInUSD * 0.35);
    tripTransportInUSD = Number(breakdown.localTransport) || Math.max(0, baseLandInUSD - tripStayInUSD - tripFoodInUSD);

    tripLandInUSD = tripStayInUSD + tripFoodInUSD + tripTransportInUSD + tripActivitiesInUSD;
    const storedTotal = Number(breakdown.total) || 0;
    tripBudgetInUSD = hasActivitiesBreakdown && storedTotal > 0
        ? storedTotal
        : (tripFlightInUSD + tripLandInUSD);

    const header = document.getElementById('trip-header');
    if (header) header.textContent = `Your ${trip.duration}-Day ${preference.charAt(0).toUpperCase() + preference.slice(1)} Trip to ${trip.destination}`;

    if (document.getElementById('visa-output')) document.getElementById('visa-output').textContent = trip.requirements.visa || 'N/A';
    const foodItems = Array.isArray(trip.requirements.food) ? trip.requirements.food : [];
    if (document.getElementById('food-output')) document.getElementById('food-output').innerHTML = foodItems.map(f => `<li>${f}</li>`).join('');
    if (document.getElementById('stay-output')) document.getElementById('stay-output').textContent = trip.requirements.stay || 'N/A';

    if (destinationData) {
        const banner = document.getElementById('main-banner');
        const bannerTitle = document.getElementById('banner-title');
        const bannerSubtitle = document.getElementById('banner-subtitle');
        if (banner && destinationData.imageUrl) banner.style.backgroundImage = `url(${destinationData.imageUrl})`;
        if (bannerTitle && destinationData.bannerTitle) bannerTitle.textContent = destinationData.bannerTitle;
        if (bannerSubtitle && destinationData.bannerSubtitle) bannerSubtitle.textContent = destinationData.bannerSubtitle;
    }

    const culturalSection = document.getElementById('cultural-details-section');
    const culturalTitle = document.getElementById('cultural-title');
    const culturalSummary = document.getElementById('cultural-summary');
    if (culturalSection && culturalTitle && culturalSummary) {
        if (preference === 'culture' && destinationData && destinationData.history) {
            culturalTitle.textContent = `Cultural & Historical Overview of ${trip.destination}`;
            culturalSummary.textContent = destinationData.history;
            culturalSection.classList.remove('is-hidden');
        } else {
            culturalSection.classList.add('is-hidden');
        }
    }

    setupCurrencyConverter(trip);
    renderTransportTips(destinationData);
    renderItinerary(trip, preference);
    setupShareAndSave(trip);
}

