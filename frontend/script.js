// =================================================================
// 1. MOCK TRAVEL DATA (GLOBAL DATA)
// =================================================================
const TRAVEL_DATA = {
    'paris': {
        country: 'France',
        coordinates: { lat: 48.8566, lng: 2.3522 },
        transportTips: ['Use Navigo weekly pass for Metro/RER', 'Airport transfer via RER B is budget-friendly', 'Most attractions are walkable in central zones'],
        budgetPerDay: 80, 
        visaRequired: 'No (for EU/US citizens)',
        localFood: ['Croissants (a breakfast staple)', 'Steak Frites (classic bistro meal)', 'Macarons (a famous colorful dessert)'],
        stayInfo: 'Budget hostels widely available near Gare du Nord.',
        itinerary: [
            "Arrival, Eiffel Tower, and Seine River Walk.",
            "Louvre Museum (Culture) and Notre Dame (from outside).",
            "Day trip to Versailles Palace (Culture).",
            "Montmartre, Sacre-Coeur Basilica, and local market (Food/Culture).",
            "Shopping near Champs-Elysees and Arc de Triomphe.",
            "Musee d'Orsay and Tuileries Garden stroll.",
            "Le Marais neighborhood walk and Place des Vosges.",
            "Latin Quarter, Pantheon, and Luxembourg Gardens.",
            "Canal Saint-Martin cafes and evening riverbank walk.",
            "Final souvenir shopping and departure."
        ],
        currency: 'EUR', 
        rateToUSD: 1.08,
        imageUrl: 'https://images.unsplash.com/photo-1431274172761-fca41d930114?auto=format&fit=crop&w=1400&q=80',
        bannerTitle: 'PARIS: THE CITY OF LIGHTS', 
        bannerSubtitle: 'Romantic Escapes and Grand History',
        history: 'Paris is the historic heart of France, known for its pivotal role in the French Revolution and its flourishing as a global hub for art, fashion, and literature during the 19th and 20th centuries. Key cultural sites like the Louvre and the Palace of Versailles define its legacy.' 
    },
    'tokyo': {
        country: 'Japan',
        coordinates: { lat: 35.6762, lng: 139.6503 },
        transportTips: ['Get a Suica/PASMO card', 'JR lines are fast for city travel', 'Use airport limousine bus for luggage-heavy transfers'],
        budgetPerDay: 110,
        visaRequired: 'Yes (check current policy)',
        localFood: ['Ramen (noodles in savory broth)', 'Sushi (fresh seafood served with rice)', 'Street Yakitori (grilled chicken skewers)'],
        stayInfo: 'Capsule hotels are excellent for budget travelers.',
        itinerary: [
            "Arrival, Shinjuku Gyoen National Garden, and Robot Restaurant (high cost).",
            "Shibuya Crossing and Harajuku shopping (Adventure/Culture).",
            "Asakusa (Senso-ji Temple - Culture) and Ueno Park.",
            "Day trip to Mount Fuji area (Adventure/Nature).",
            "Imperial Palace grounds (Culture) and Ginza walk.",
            "Odaiba waterfront attractions and teamLab digital art.",
            "Akihabara district exploration and themed cafes.",
            "Meiji Shrine, Yoyogi Park, and Omotesando streets.",
            "Tsukiji food market and Tokyo Skytree viewpoint.",
            "Final souvenir shopping and departure."
        ],
        currency: 'JPY', 
        rateToUSD: 0.0068,
        imageUrl: 'images/tokyo_aesthetic.jpg', 
        bannerTitle: "TOKYO: Unlocking the City's Hidden Future and Past", 
        bannerSubtitle: 'A JOURNEY TO HARMONY',
        history: "Formerly Edo, Tokyo became the capital of Japan in 1868. Its culture is a vibrant blend of ultra-modern technology (Shibuya) and deep tradition (Asakusa's Senso-ji Temple). Respect for ceremony, politeness, and efficiency are core cultural values."
    },
    'london': {
        country: 'United Kingdom',
        coordinates: { lat: 51.5072, lng: -0.1276 },
        transportTips: ['Use Oyster or contactless card', 'Tube + bus combo is most efficient', 'Heathrow Express is fastest but costlier'],
        budgetPerDay: 95,
        visaRequired: 'No (for EU/US/Canadian citizens)',
        localFood: ['Fish and Chips (a must-try classic)', 'Sunday Roast (traditional large meal)', 'Afternoon Tea (sandwiches and scones)'],
        stayInfo: 'Hostels are scattered around Central London (Zone 1/2) near tube stations.',
        itinerary: [
            "Arrival, visit Big Ben/Palace of Westminster (Culture), and ride the London Eye.",
            "Explore the British Museum (Culture) and Trafalgar Square.",
            "Visit the Tower of London (History/Culture) and Tower Bridge.",
            "Day trip to Stonehenge or Oxford (Culture/Adventure).",
            "Shopping in Covent Garden and Soho evening walk.",
            "Greenwich (Royal Observatory) and Thames riverside route.",
            "Camden Market food trail and Regent's Canal stroll.",
            "Notting Hill streets and Portobello Road Market.",
            "Hyde Park, Kensington area, and museum cluster.",
            "Final shopping and departure."
        ],
        currency: 'GBP', 
        rateToUSD: 1.25,
        imageUrl: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1400&q=80',
        bannerTitle: 'LONDON: WHERE HISTORY UNFOLDS', 
        bannerSubtitle: 'Iconic Sights, Timeless Charm',
        history: "London's history stretches back to Roman times. It has been the capital of a global empire, survived the Blitz in WWII, and remains a center of royal tradition and powerful government (Westminster). Its culture is globally diverse yet retains core British identity."
    },
    'rome': {
        country: 'Italy',
        coordinates: { lat: 41.9028, lng: 12.4964 },
        transportTips: ['Metro + buses cover major sights', 'Validate paper tickets before boarding', 'City center is best explored on foot'],
        budgetPerDay: 70,
        visaRequired: 'No (for EU/US citizens)',
        localFood: ['Cacio e Pepe (pasta dish)', 'Pizza al taglio (pizza by the slice)', 'Gelato (Italian ice cream)'],
        stayInfo: 'Stay near the Termini station for budget and transit access.',
        itinerary: [
            "Arrival, Colosseum (Culture) and Roman Forum exploration (Culture).",
            "Visit the Vatican City (St. Peter's Basilica - Culture) and Vatican Museums.",
            "Pantheon, Trevi Fountain, and Spanish Steps.",
            "Explore the Borghese Gallery and Gardens (Culture).",
            "Trastevere neighborhood exploration (Food/Culture).",
            "Piazza Navona, Campo de' Fiori, and historic center walk.",
            "Appian Way and Catacombs half-day history route.",
            "Aventine Hill and Orange Garden sunset view.",
            "Testaccio food district and local market stops.",
            "Final gelato trail, shopping, and departure."
        ],
        currency: 'EUR', 
        rateToUSD: 1.08,
        imageUrl: 'https://images.unsplash.com/photo-1529260830199-42c24126f198?auto=format&fit=crop&w=1400&q=80',
        bannerTitle: 'ROME: ETERNAL CITY DISCOVERY', 
        bannerSubtitle: 'A Journey Through Ancient Wonders',
        history: 'Rome is the capital of Italy and the former center of the Roman Empire. Its historical legacy, including the Colosseum and Pantheon, is unmatched. The city is also home to the Vatican, the center of the Catholic Church, profoundly influencing its culture and art.'
    },
    'kathmandu': {
        country: 'Nepal',
        coordinates: { lat: 27.7172, lng: 85.3240 },
        transportTips: ['Use pre-paid taxis from airport', 'Local buses are cheap but crowded', 'Hire a guide for valley heritage tours'],
        budgetPerDay: 35,
        visaRequired: 'Yes (Visa on arrival available)',
        localFood: ['Momo (dumplings)', 'Dal Bhat (rice and lentil soup)', 'Sel Roti (sweet rice bread)'],
        stayInfo: 'Thamel district has many budget guesthouses and hotels.',
        itinerary: [
            "Arrival, explore Thamel and Durbar Square (Culture).",
            "Visit Boudhanath Stupa (Culture) and Pashupatinath Temple (Culture).",
            "Day trip to Bhaktapur (ancient city - Culture).",
            "Hike to Swayambhunath (Adventure/Nature).",
            "Souvenir shopping in Thamel and local food tour.",
            "Patan Durbar Square and traditional craft workshops.",
            "Garden of Dreams and Ason local market walk.",
            "Nagarkot sunrise viewpoint excursion.",
            "Dakshinkali or nearby village cultural route.",
            "Final shopping and departure."
        ],
        currency: 'NPR', 
        rateToUSD: 0.0075,
        imageUrl: 'https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=1400&q=80',
        bannerTitle: 'KATHMANDU: HIMALAYAN SERENITY', 
        bannerSubtitle: 'Spiritual Journeys, Breathtaking Views',
        history: 'Kathmandu, the capital of Nepal, sits in a valley known for its syncretic blend of Hindu and Buddhist cultures. It is famous for its UNESCO World Heritage sites like Durbar Square and its ancient temples, which reflect centuries of history from the Malla and Shah dynasties.'
    }
};

window.TRAVEL_DATA = TRAVEL_DATA;
// =================================================================
// 2. EVENT LISTENERS AND DOM INTERACTION (General)
// =================================================================

document.addEventListener('DOMContentLoaded', () => {
    // ---------------------------------------------
    // Results Page Fallback Logic
    // ---------------------------------------------
    if (window.location.pathname.includes('results.html')) {
        const resultsContainer = document.querySelector('.results-container');
        if (resultsContainer) {
            const tripJSON = localStorage.getItem('currentTrip'); 
            if (!tripJSON) {
                resultsContainer.innerHTML = '<h1>No Trip Found</h1><p>No complete trip data found. Please start planning a trip from the Destinations page.</p>';
            }
        }
    }

    // ---------------------------------------------
    // Scroll Reveal Animations
    // ---------------------------------------------
    const revealTargets = document.querySelectorAll(
        '.hero-content, .hero-badges span, .card, .activity-card, .info-card, .stat-card, .itinerary-section, .activity-preview, .planning-form, .results-banner-content, .page-header, .destination-image-banner'
    );
    revealTargets.forEach((el, index) => {
        el.classList.add('reveal');
        el.style.setProperty('--reveal-delay', `${Math.min(index * 55, 420)}ms`);
    });

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries, io) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12 });

        revealTargets.forEach((el) => observer.observe(el));
    } else {
        revealTargets.forEach((el) => el.classList.add('visible'));
    }

    initInteractiveUX();
});

document.addEventListener('DOMContentLoaded', initSessionNav);

async function initSessionNav() {
    const nav = document.querySelector('.navbar nav');
    if (!nav) return;
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    if (currentPage === 'signin.html' || currentPage === 'signup.html') return;

    let signInLink = nav.querySelector('a[href^="signin.html"]');
    if (!signInLink) {
        signInLink = Array.from(nav.querySelectorAll('a[href^="signin.html"]'))
            .find((link) => /sign\s*in/i.test(String(link.textContent || '')));
    }
    if (signInLink) {
        signInLink.classList.add('nav-signin-link');
        updateSignInRedirect(signInLink);
    }

    let profileWrapper = nav.querySelector('.nav-profile-wrapper');
    let profileLink = nav.querySelector('.nav-profile-link');
    if (!profileWrapper) {
        profileWrapper = document.createElement('div');
        profileWrapper.className = 'nav-profile-wrapper';
        nav.appendChild(profileWrapper);
    }

    if (!profileLink) {
        profileLink = document.createElement('a');
        profileLink.href = 'signin.html';
        profileLink.className = 'nav-profile-link';
        profileLink.setAttribute('aria-label', 'My profile');
        profileLink.innerHTML = `
      <span class="nav-profile-avatar" aria-hidden="true">
        <img class="nav-profile-avatar-img" src="images/default-profile.svg" alt="">
      </span>
      <span class="nav-profile-name">User</span>
    `;
        profileWrapper.appendChild(profileLink);
    }

    let profileMenu = profileWrapper.querySelector('.nav-profile-menu');
    if (!profileMenu) {
        profileMenu = document.createElement('div');
        profileMenu.className = 'nav-profile-menu';
        profileMenu.innerHTML = `
      <a href="results.html" class="nav-profile-menu-item">Saved Trips</a>
      <a href="results.html" class="nav-profile-menu-item nav-profile-account-link">Account</a>
      <button type="button" class="nav-profile-menu-item nav-profile-logout">Logout</button>
    `;
        profileWrapper.appendChild(profileMenu);
    }

    profileLink.addEventListener('click', (event) => {
        event.preventDefault();
        profileWrapper.classList.toggle('is-open');
    });

    document.addEventListener('click', (event) => {
        if (!profileWrapper.contains(event.target)) {
            profileWrapper.classList.remove('is-open');
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') profileWrapper.classList.remove('is-open');
    });

    const logoutBtn = profileWrapper.querySelector('.nav-profile-logout');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            try {
                await fetch('/api/auth/logout', { method: 'POST' });
            } catch (_error) {
                // no-op
            }
            document.body.classList.remove('authenticated');
            window.location.href = 'index.html';
        });
    }

    try {
        const response = await fetch('/api/auth/me');
        if (!response.ok) {
            document.body.classList.remove('authenticated');
            return;
        }

        const body = await response.json();
        const user = body?.user;
        if (!user) return;

        const avatar = profileLink.querySelector('.nav-profile-avatar');
        const avatarImg = profileLink.querySelector('.nav-profile-avatar-img');
        const nameEl = profileLink.querySelector('.nav-profile-name');
        const accountLink = profileMenu.querySelector('.nav-profile-account-link');
        const initials = getInitials(user.name || user.email || 'U');

        if (avatar) avatar.setAttribute('data-initials', initials);
        if (avatarImg && user.profileImageUrl) avatarImg.src = user.profileImageUrl;
        if (nameEl) nameEl.textContent = user.name || user.email;
        if (accountLink) {
            accountLink.href = user.isAdmin ? 'admin.html' : 'results.html';
        }
        profileLink.title = `${user.name || 'User'} (${user.email || ''})`;

        document.body.classList.add('authenticated');
    } catch (_error) {
        document.body.classList.remove('authenticated');
        profileWrapper.classList.remove('is-open');
    }
}

function getInitials(value) {
    const parts = String(value).trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function updateSignInRedirect(linkEl) {
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    if (currentPage === 'signin.html' || currentPage === 'signup.html') return;
    const nextValue = `${currentPage}${window.location.search || ''}${window.location.hash || ''}`;
    linkEl.href = `signin.html?next=${encodeURIComponent(nextValue)}`;
}

function initInteractiveUX() {
    const interactiveCards = document.querySelectorAll('.card, .activity-card, .info-card, .timeline-day-card, .stat-card, .results-banner, .destination-image-banner');
    const interactiveButtons = document.querySelectorAll('.btn-primary, .btn-secondary, .select-activity-btn, .chat-btn');
    const finePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;

    if (finePointer) {
        interactiveCards.forEach((card) => {
            card.classList.add('ux-tilt-card');
            card.addEventListener('mousemove', (event) => {
                const rect = card.getBoundingClientRect();
                const x = event.clientX - rect.left;
                const y = event.clientY - rect.top;
                const rx = ((y / rect.height) - 0.5) * -6;
                const ry = ((x / rect.width) - 0.5) * 8;
                card.style.setProperty('--ux-tilt-x', `${rx.toFixed(2)}deg`);
                card.style.setProperty('--ux-tilt-y', `${ry.toFixed(2)}deg`);
                card.style.setProperty('--ux-glow-x', `${((x / rect.width) * 100).toFixed(2)}%`);
                card.style.setProperty('--ux-glow-y', `${((y / rect.height) * 100).toFixed(2)}%`);
                card.classList.add('is-hovering');
            });
            card.addEventListener('mouseleave', () => {
                card.classList.remove('is-hovering');
                card.style.removeProperty('--ux-tilt-x');
                card.style.removeProperty('--ux-tilt-y');
            });
        });
    }

    interactiveButtons.forEach((button) => {
        button.classList.add('ux-pressable');
        button.addEventListener('pointerdown', () => {
            button.classList.add('is-pressed');
            window.setTimeout(() => button.classList.remove('is-pressed'), 180);
        });
    });

    const floatingSurfaces = document.querySelectorAll('.hero-badges span, .stat-card, .info-card');
    floatingSurfaces.forEach((surface, index) => {
        surface.style.setProperty('--float-delay', `${index * 0.12}s`);
    });
}

