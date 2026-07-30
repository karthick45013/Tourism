document.addEventListener('DOMContentLoaded', () => {
    const MAX_TRIP_DAYS = 10;
    const MAX_TRAVELERS = 10;
    const fromSelect = document.getElementById('from-select');
    const destinationSelect = document.getElementById('destination-select');
    const monthSelect = document.getElementById('month-select');
    const durationInput = document.getElementById('duration-input');
    const travelersInput = document.getElementById('travelers-input');
    const nextButton = document.getElementById('next-activity-btn');

    const travelData = window.TRAVEL_DATA || {};
    Object.entries(travelData).forEach(([key, value]) => {
        const option = document.createElement('option');
        option.value = key;
        const displayName = key.charAt(0).toUpperCase() + key.slice(1);
        option.textContent = value.country ? `${displayName}, ${value.country}` : displayName;
        destinationSelect.appendChild(option);
        fromSelect.appendChild(option.cloneNode(true));
    });

    function syncFromDestinationOptions() {
        const selectedFrom = fromSelect.value;
        const selectedDestination = destinationSelect.value;

        Array.from(destinationSelect.options).forEach((option) => {
            if (!option.value) return;
            option.disabled = Boolean(selectedFrom && option.value === selectedFrom);
        });
        Array.from(fromSelect.options).forEach((option) => {
            if (!option.value) return;
            option.disabled = Boolean(selectedDestination && option.value === selectedDestination);
        });
    }

    fromSelect.addEventListener('change', () => {
        if (fromSelect.value && fromSelect.value === destinationSelect.value) {
            alert('From and Destination cannot be the same.');
            fromSelect.value = '';
        }
        syncFromDestinationOptions();
    });

    destinationSelect.addEventListener('change', () => {
        if (destinationSelect.value && destinationSelect.value === fromSelect.value) {
            alert('From and Destination cannot be the same.');
            destinationSelect.value = '';
        }
        syncFromDestinationOptions();
    });

    durationInput.addEventListener('input', () => {
        const value = parseInt(durationInput.value, 10);
        if (Number.isNaN(value)) return;
        if (value > MAX_TRIP_DAYS) durationInput.value = String(MAX_TRIP_DAYS);
        if (value < 1) durationInput.value = '1';
    });
    travelersInput.addEventListener('input', () => {
        const value = parseInt(travelersInput.value, 10);
        if (Number.isNaN(value)) return;
        if (value > MAX_TRAVELERS) travelersInput.value = String(MAX_TRAVELERS);
        if (value < 1) travelersInput.value = '1';
    });
    nextButton.addEventListener('click', () => {
        const fromKey = fromSelect.value.toLowerCase();
        const destinationKey = destinationSelect.value.toLowerCase();
        const travelMonth = parseInt(monthSelect.value, 10);
        const rawDuration = parseInt(durationInput.value, 10);
        const duration = Math.min(MAX_TRIP_DAYS, Math.max(1, Number.isNaN(rawDuration) ? 0 : rawDuration));
        const rawTravelers = parseInt(travelersInput.value, 10);
        const travelers = Math.min(MAX_TRAVELERS, Math.max(1, Number.isNaN(rawTravelers) ? 0 : rawTravelers));

        if (!fromKey || !destinationKey || destinationKey.length === 0 || Number.isNaN(travelMonth) || isNaN(rawDuration) || isNaN(rawTravelers) || duration < 1 || travelers < 1) {
            alert("Please select From, Destination, Travel Month, and valid Days and Travelers.");
            return;
        }
        if (fromKey === destinationKey) {
            alert("From and Destination cannot be the same.");
            return;
        }
        if (rawDuration > MAX_TRIP_DAYS) {
            alert(`Maximum trip duration is ${MAX_TRIP_DAYS} days.`);
            return;
        }
        if (rawTravelers > MAX_TRAVELERS) {
            alert(`Maximum travelers allowed is ${MAX_TRAVELERS}.`);
            return;
        }

        const fromName = fromKey.charAt(0).toUpperCase() + fromKey.slice(1);
        const destinationName = destinationKey.charAt(0).toUpperCase() + destinationKey.slice(1);
        const travelMonthLabel = monthSelect.options[monthSelect.selectedIndex]?.textContent || '';
        const stageOneDetails = {
            from: fromName,
            fromKey: fromKey,
            destination: destinationName,
            destinationKey: destinationKey,
            travelMonth: travelMonth,
            travelMonthLabel: travelMonthLabel,
            duration: duration,
            travelers: travelers
        };

        localStorage.setItem('stageOneTrip', JSON.stringify(stageOneDetails));

        window.location.href = 'activities.html';
    });

    syncFromDestinationOptions();
});
