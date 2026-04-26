// Application State
const state = {
    lat: null,
    lon: null,
    mode: 'General',
    weatherCode: null,
    lang: 'en'
};

// DOM Elements
const pages = document.querySelectorAll('.page');
const navLinks = document.querySelectorAll('.nav-links a');
const loader = document.getElementById('loader');

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    setupNavigation();
    setupLocation();
    setupForms();
    setupVoiceAssistant();
    
    const citySearchBtn = document.getElementById('btn-search-city');
    if (citySearchBtn) {
        citySearchBtn.addEventListener('click', async () => {
            const city = document.getElementById('city-search-input').value.trim();
            if (!city) return;
            showLoader();
            const res = await API.getCityWeather(city);
            updateSearchedWeatherUI(res);
            hideLoader();
        });
    }

    const langSelect = document.getElementById('global-lang');
    if (langSelect) {
        langSelect.addEventListener('change', (e) => {
            state.lang = e.target.value;
        });
    }
});

function showLoader() { loader.classList.remove('hidden'); }
function hideLoader() { loader.classList.add('hidden'); }

function navigateTo(targetId) {
    pages.forEach(p => p.classList.remove('active'));
    navLinks.forEach(l => l.classList.remove('active'));
    
    const targetPage = document.getElementById(targetId);
    if(targetPage) targetPage.classList.add('active');
    
    const activeLink = document.querySelector(`.nav-links a[data-target="${targetId}"]`);
    if(activeLink) activeLink.classList.add('active');
}

function setupNavigation() {
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            navigateTo(e.target.dataset.target);
        });
    });
}

function setupLocation() {
    document.getElementById('btn-login').addEventListener('click', () => {
        const status = document.getElementById('location-status');
        showLoader();
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    state.lat = position.coords.latitude;
                    state.lon = position.coords.longitude;
                    status.innerText = "Location Acquired!";
                    hideLoader();
                    navigateTo('dashboard');
                    initializeEcosystem(); // Run smoothly in the background
                },
                (error) => {
                    hideLoader();
                    console.warn(`Geolocation Error (${error.code}): ${error.message}`);
                    let errorMsg = "Location access failed.";
                    if (error.code === error.PERMISSION_DENIED) {
                        errorMsg = "Location access denied. Please enable it in your browser settings.";
                    } else if (error.code === error.POSITION_UNAVAILABLE) {
                        errorMsg = "Location information is unavailable.";
                    } else if (error.code === error.TIMEOUT) {
                        errorMsg = "The request to get user location timed out.";
                    }
                    status.innerText = `${errorMsg} Using default (Chennai).`;
                    status.style.color = "#f59e0b";
                    
                    // Fallback to Chennai
                    state.lat = 13.0827;
                    state.lon = 80.2707;
                    
                    setTimeout(() => {
                        navigateTo('dashboard');
                        initializeEcosystem();
                    }, 1500);
                },
                { enableHighAccuracy: false, maximumAge: 60000, timeout: 15000 }
            );
        } else {
            hideLoader();
            status.innerText = "Geolocation is not supported by this browser.";
        }
    });
}

async function initializeEcosystem() {
    try {
        // Load UI from persistent state
        if(document.getElementById('gender')) document.getElementById('gender').value = state.gender || 'Male';
        if(document.getElementById('age')) document.getElementById('age').value = state.age || 30;
        if(document.getElementById('weight')) document.getElementById('weight').value = state.weight || 70;
        if(document.getElementById('height')) document.getElementById('height').value = state.height || 170;
        if(document.getElementById('activity')) document.getElementById('activity').value = state.activity || 'Medium';
        if(document.getElementById('routine')) document.getElementById('routine').value = state.routine || 'Worker';
        if(document.getElementById('sleep')) document.getElementById('sleep').value = state.sleep || 7;
        if(document.getElementById('water')) document.getElementById('water').value = state.water || 2.0;
        if(document.getElementById('preference')) document.getElementById('preference').value = state.preference || 'Any';
        if(document.getElementById('budget')) document.getElementById('budget').value = state.budget || 'Medium';
        if(document.getElementById('health-mode')) document.getElementById('health-mode').value = state.mode || 'General';

        const radius = document.getElementById('filter-radius') ? parseFloat(document.getElementById('filter-radius').value) : 5.0;
        
        const dataAll = await API.getAll(state.lat, state.lon, state.mode, radius, state.preference, state.budget);
        
        // Update UI
        updateWeatherUI(dataAll.weather);
        updateRecommendationsUI(dataAll.recommendations);
    } catch(e) {
        console.error("Initialization error", e);
    }
}

// Weather theme mapper
function applyWeatherTheme(code) {
    // WMO Weather interpretation codes
    // 0: Clear sky
    // 1-3: Partly cloudy
    // 45-48: Fog
    // 51-67: Drizzle / Rain
    // 71-77: Snow
    // ...
    const body = document.body;
    body.className = '';
    
    if (code === 0 || code === 1) {
        body.classList.add('theme-clear');
    } else if (code >= 51 && code <= 67) {
        body.classList.add('theme-rain');
    } else if (code >= 71 && code <= 86) {
        body.classList.add('theme-cold');
    } else {
        body.classList.add('theme-default');
    }
}

function updateWeatherUI(weatherData) {
    const container = document.getElementById('weather-current-display');
    if (!weatherData || !weatherData.current_weather) {
        container.innerHTML = "<p>Real-time data temporarily unavailable.</p>";
        return;
    }
    const cw = weatherData.current_weather;
    state.weatherCode = cw.weathercode;
    applyWeatherTheme(cw.weathercode);
    
    container.innerHTML = `
        <div style="font-size: 1.2rem; color: var(--text-muted); margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 1px;">
            📍 Detected Location Environment
        </div>
        <div style="font-size: 5rem; font-weight: 800; margin-bottom: 0.5rem; color: var(--primary-color); text-shadow: 0 8px 20px rgba(212, 175, 55, 0.4);">
            ${cw.temperature}°C
        </div>
        <div class="weather-info" style="display: flex; gap: 2rem; justify-content: center; font-size: 1.1rem; background: rgba(0,0,0,0.25); border-radius: 12px; padding: 1.2rem; border: 1px solid rgba(255,255,255,0.1);">
            <div>💨 Wind: <strong>${cw.windspeed} km/h</strong></div>
            <div>⏱ Zone: <strong>${weatherData.timezone || 'Auto'}</strong></div>
        </div>
    `;
    if (weatherData.hourly && weatherData.daily) renderForecastUI(weatherData);
}

function updateSearchedWeatherUI(weatherData) {
    const container = document.getElementById('weather-current-display');
    if (weatherData.error) {
        container.innerHTML = `<p style="color:#ef4444; padding: 1rem; background: rgba(239, 68, 68, 0.1); border-radius: 8px;">${weatherData.error}</p>`;
        return;
    }
    const cw = weatherData.current_weather;
    applyWeatherTheme(cw.weathercode);
    
    container.innerHTML = `
        <div style="font-size: 1.2rem; color: var(--text-muted); margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 1px;">
            🌍 ${weatherData.display_name}
        </div>
        <div style="font-size: 5rem; font-weight: 800; margin-bottom: 0.5rem; color: var(--primary-color); text-shadow: 0 8px 20px rgba(212, 175, 55, 0.4);">
            ${cw.temperature}°C
        </div>
        <div class="weather-info" style="display: flex; gap: 2rem; justify-content: center; font-size: 1.1rem; background: rgba(0,0,0,0.25); border-radius: 12px; padding: 1.2rem; border: 1px solid rgba(255,255,255,0.1);">
            <div>💨 Wind: <strong>${cw.windspeed} km/h</strong></div>
            <div>⏱ Zone: <strong>${weatherData.timezone || 'Auto'}</strong></div>
        </div>
    `;
    if (weatherData.hourly && weatherData.daily) renderForecastUI(weatherData);
}

function renderForecastUI(data) {
    if (!data.hourly || !data.daily) return;
    document.getElementById('weather-forecast-container').classList.remove('hidden');

    // 1. Chart.js for next 24 hours
    const ctx = document.getElementById('weather-hourly-chart').getContext('2d');
    if (window.weatherChart) {
        window.weatherChart.destroy();
    }
    
    // Find current hour index
    const now = new Date();
    let startIndex = data.hourly.time.findIndex(t => new Date(t) >= now);
    if(startIndex === -1) startIndex = 0;
    
    // Get next 24 hours
    const times = data.hourly.time.slice(startIndex, startIndex + 24).map(t => {
        const d = new Date(t);
        let h = d.getHours();
        const ampm = h >= 12 ? 'pm' : 'am';
        h = h % 12;
        if(h === 0) h = 12;
        return `${h} ${ampm}`;
    });
    const temps = data.hourly.temperature_2m.slice(startIndex, startIndex + 24);
    
    window.weatherChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: times,
            datasets: [{
                label: 'Temperature °C',
                data: temps,
                borderColor: '#d4af37',
                backgroundColor: 'rgba(212, 175, 55, 0.2)',
                borderWidth: 3,
                tension: 0.4,
                fill: true,
                pointRadius: 0,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
            scales: {
                x: { grid: { display: false, drawBorder: false }, ticks: { color: '#c0c0c0', maxTicksLimit: 8, font: {family: 'Inter'} } },
                y: { display: false, min: Math.min(...temps) - 2, max: Math.max(...temps) + 2 }
            },
            interaction: { mode: 'nearest', axis: 'x', intersect: false }
        }
    });

    // 2. 7-Day Forecast Grid
    const forecastGrid = document.getElementById('weather-7day-forecast');
    forecastGrid.innerHTML = '';
    
    const wmoToIcon = (code) => {
        if (code === 0) return '☀️'; // Clear sky
        if (code >= 1 && code <= 3) return '🌥️'; // Partly cloudy
        if (code >= 45 && code <= 48) return '🌫️'; // Fog
        if (code >= 51 && code <= 67) return '🌧️'; // Rain
        if (code >= 71 && code <= 77) return '❄️'; // Snow
        if (code >= 80 && code <= 82) return '🌦️'; // Rain showers
        if (code >= 95) return '⛈️'; // Thunderstorm
        return '☁️';
    };
    
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    
    for (let i = 0; i < Math.min(7, data.daily.time.length); i++) {
        // Open-Meteo returns YYYY-MM-DD for daily time string. 
        // Adding 'T00:00:00' prevents timezone parsing issues
        const dateObj = new Date(data.daily.time[i] + 'T00:00:00');
        const dayStr = i === 0 ? 'Today' : days[dateObj.getDay()];
        const icon = wmoToIcon(data.daily.weathercode[i]);
        const maxT = Math.round(data.daily.temperature_2m_max[i]);
        const minT = Math.round(data.daily.temperature_2m_min[i]);
        
        forecastGrid.innerHTML += `
            <div class="forecast-day-card">
                <div class="forecast-day">${dayStr}</div>
                <div class="forecast-icon">${icon}</div>
                <div class="forecast-temps">
                    <span class="temp-max">${maxT}°</span>
                    <span class="temp-min">${minT}°</span>
                </div>
            </div>
        `;
    }
}

function updateRecommendationsUI(recs) {
    const container = document.getElementById('recommendation-grid');
    container.innerHTML = '';
    
    if (!recs || recs.length === 0) {
        container.innerHTML = "<p>No suitable recommendations found nearby.</p>";
        return;
    }
    
    recs.forEach(r => {
        let reasonsHtml = r.reason.map(rs => `<li>${rs}</li>`).join('');
        container.innerHTML += `
            <div class="rec-card" style="padding: 1.2rem;">
                <div class="rec-title" style="font-size: 1.15rem;">${r.name}</div>
                <div class="rec-desc" style="margin-bottom: 0.5rem; font-size: 0.85rem;">${(r.cuisine || 'Restaurant').toUpperCase()} • ${r.distance_km}km</div>
                <div class="rec-score" style="margin-bottom: 0.5rem; padding: 0.1rem 0.4rem; font-size: 0.8rem;">AI Match Score: ${r.score}%</div>
                <ul class="rec-reasons" style="font-size: 0.8rem;">
                    ${reasonsHtml}
                </ul>
                <div style="margin-top: 1rem;">
                    <a href="https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lon}" class="btn primary map-btn" style="display:inline-block; text-decoration:none;">Navigate Location</a>
                </div>
            </div>
        `;
    });
}

function updateRecipeUI(recipe) {
    const container = document.getElementById('recipe-display');
    if (!recipe) {
        container.innerHTML = "<p>No recipe matched the criteria. Try again.</p>";
        return;
    }
    
    let ingredientsList = (recipe.ingredients || []).map(i => `<li>${i}</li>`).join('');
    
    let analysisHtml = '';
    if (recipe.health_analysis) {
        let isWarning = recipe.health_analysis.includes('⚠️');
        analysisHtml = `
            <div style="margin-bottom: 1.5rem; padding: 1rem; background: ${isWarning ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)'}; border-left: 4px solid ${isWarning ? '#ef4444' : '#10b981'}; border-radius: 4px; font-size: 0.95rem;">
                <strong>Health Analysis:</strong> <br/> ${recipe.health_analysis}
            </div>
        `;
    }
    
    // YouTube Guarantee Link
    let youtubeLink = recipe.youtube;
    if (!youtubeLink) {
        youtubeLink = `https://www.youtube.com/results?search_query=how+to+cook+${encodeURIComponent(recipe.name)}`;
    }

    // Step-by-Step Instruction Formatting
    let instructionsHtml = recipe.instructions || "No instructions provided.";
    if (typeof instructionsHtml === 'string') {
        let steps = instructionsHtml.split(/(?=\b\d+\.)|\n/).filter(s => s.trim().length > 3);
        if (steps.length <= 1) {
            steps = instructionsHtml.split(/\.\s+/).filter(s => s.trim().length > 3);
            instructionsHtml = `<ol style="padding-left:1.5rem; margin-top:1rem; display:flex; flex-direction:column; gap:0.8rem;">` + 
                steps.map(s => {
                    let text = s.replace(/^\d+\.\s*/, '').trim();
                    if(!text.endsWith('.') && !text.endsWith('!') && !text.endsWith('?')) text += '.';
                    return `<li style="line-height:1.6; font-size: 1.05rem;">${text}</li>`;
                }).join('') + `</ol>`;
        } else {
            instructionsHtml = `<ol style="padding-left:1.5rem; margin-top:1rem; display:flex; flex-direction:column; gap:0.8rem;">` + 
                steps.map(s => `<li style="line-height:1.6; font-size: 1.05rem;">${s.replace(/^\d+\.\s*/, '').trim()}</li>`).join('') + `</ol>`;
        }
    }
    
    let coords = state.lat && state.lon ? `@${state.lat},${state.lon},15z` : '';
    let supermarketHtml = `
        <div style="margin-bottom: 1.5rem; padding: 1rem; background: rgba(212, 175, 55, 0.15); border-left: 4px solid var(--primary-color); border-radius: 4px; font-size: 0.95rem; display: flex; align-items: center; justify-content: space-between; gap: 10px;">
            <div>
                <strong>Need Ingredients?</strong><br>
                <span style="color: var(--text-muted); font-size: 0.85rem;">Find supermarkets nearby effortlessly.</span>
            </div>
            <a href="https://www.google.com/maps/search/supermarket/${coords}" target="_blank" class="btn primary" style="text-decoration:none; white-space: nowrap; padding: 0.5rem 1rem; font-size: 0.85rem;">🗺️ View Map</a>
        </div>
    `;
    
    container.innerHTML = `
        <img src="${recipe.image}" class="recipe-img" alt="${recipe.name}">
        <h3>${recipe.name}</h3>
        ${analysisHtml}
        ${supermarketHtml}
        <div class="recipe-meta">
            <span>Category: ${recipe.category}</span>
            <a href="${youtubeLink}" target="_blank" style="color:#ef4444; text-decoration:none; font-weight:600; display:flex; align-items:center; gap:5px;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"/></svg> 
                Watch Step-by-Step Video
            </a>
        </div>
        <div class="recipe-content">
            <div class="recipe-ingredients">
                <h4>Ingredients</h4>
                <ul>
                    ${recipe.ingredients.map(ing => `<li>${ing}</li>`).join('')}
                </ul>
            </div>
            <div class="recipe-instructions">
                <h4>Detailed Step-by-Step Process</h4>
                ${instructionsHtml}
            </div>
        </div>
    `;
}

document.getElementById('btn-fetch-recipe').addEventListener('click', async () => {
    showLoader();
    const randQueries = ['salad', 'beef', 'vegan', 'fish', 'chicken', 'pasta'];
    let query = randQueries[Math.floor(Math.random()*randQueries.length)];
    if (state.mode.includes("Fitness") || state.mode.includes("Diabetic")) {
        const strictQueries = ['salad', 'vegan', 'fish'];
        query = strictQueries[Math.floor(Math.random()*strictQueries.length)];
    }
    
    // Non-repeat functionality for random fetches
    let history = [];
    try {
        history = JSON.parse(localStorage.getItem('lifebyte_food_history')) || [];
    } catch(e){}
    
    let unrepeatedQueries = randQueries.filter(q => !history.includes(q));
    if(unrepeatedQueries.length === 0) unrepeatedQueries = randQueries; // Reset if all used
    
    query = unrepeatedQueries[Math.floor(Math.random()*unrepeatedQueries.length)];
    
    history.push(query);
    if(history.length > 30) history = history.slice(history.length - 30);
    localStorage.setItem('lifebyte_food_history', JSON.stringify(history));

    const recipe = await API.getRecipe(query, state.mode, state.lang);
    updateRecipeUI(recipe);
    hideLoader();
});

const searchBtn = document.getElementById('btn-search-recipe');
if (searchBtn) {
    searchBtn.addEventListener('click', async () => {
        const query = document.getElementById('recipe-search-input').value.trim();
        if (!query) return;
        showLoader();
        const recipe = await API.getRecipe(query, state.mode, state.lang);
        updateRecipeUI(recipe);
        hideLoader();
    });
}

function getMealTypeByTime() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 11) return 'Breakfast';
    if (hour >= 11 && hour < 16) return 'Lunch';
    if (hour >= 16 && hour < 19) return 'Snack';
    if (hour >= 19 && hour < 23) return 'Dinner';
    return 'Late Night Craving';
}

function getMealIconAndGradient(mealType) {
    switch(mealType) {
        case 'Breakfast': return { icon: '🌅', gradient: 'linear-gradient(135deg, #d4af37, #997a00)' };
        case 'Lunch': return { icon: '☀️', gradient: 'linear-gradient(135deg, #c0c0c0, #808080)' };
        case 'Snack': return { icon: '☕', gradient: 'linear-gradient(135deg, #555555, #222222)' };
        case 'Dinner': return { icon: '🍽️', gradient: 'linear-gradient(135deg, #1a1a1a, #000000)' };
        case 'Late Night Craving': return { icon: '🌙', gradient: 'linear-gradient(135deg, #111111, #0a0a0a)' };
        default: return { icon: '🍽️', gradient: 'linear-gradient(135deg, #d4af37, #111111)' };
    }
}

function getHealthyDishForTime(mealType, mode) {
    const dishes = {
        'Breakfast': ['Idli', 'Dosa', 'Pongal', 'Upma', 'Appam'],
        'Lunch': ['Sambar Rice', 'Lemon Rice', 'Curd Rice', 'Veg Biryani', 'Rasam Rice'],
        'Snack': ['Filter Coffee', 'Masala Chai', 'Sundal', 'Vadai', 'Fruit Bowl'],
        'Dinner': ['Chapati', 'Idiyappam', 'Light Dosa', 'Ragi Malt', 'Jeera Rice'],
        'Late Night Craving': ['Warm Turmeric Milk', 'Oats Porridge', 'Mixed Fruit Bowl', 'Light Pepper Soup']
    };
    
    let options = dishes[mealType] || ['Sambar Rice', 'Dosa', 'Idli'];
    
    if (mode === 'Diabetic Mode') {
        if (mealType === 'Breakfast') options = ['Ragi Dosa', 'Oats Idli', 'Upma'];
        if (mealType === 'Lunch') options = ['Brown Rice Sambar', 'Dal', 'Vegetable Poriyal'];
        if (mealType === 'Snack') options = ['Sundal', 'Green Tea', 'Roasted Gram'];
        if (mealType === 'Dinner') options = ['Chapati', 'Vegetable Soup', 'Ragi Malt'];
        if (mealType === 'Late Night Craving') options = ['Warm Milk', 'Buttermilk'];
    }
    if (mode === 'Fitness Mode') {
        options = options.concat(['Protein Sundal', 'Boiled Egg', 'Sprouted Moong Salad']);
    }
    
    // Ensure no repeats roughly over a week (7 days)
let history = JSON.parse(localStorage.getItem('lifebyte_food_history_time') || '[]');
    
    let unrepeated = options.filter(o => !history.includes(o));
    if (unrepeated.length < 3) {
        unrepeated = options; // If we ran out of unique daily options, reset pool
    }
    
    const shuffled = unrepeated.sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, 3);
    
    history = [...history, ...selected];
    if (history.length > 50) history = history.slice(history.length - 50); // Keep last ~16 meals
    localStorage.setItem('lifebyte_food_history_time', JSON.stringify(history));
    
    return selected;
}

window.navigateToRecipe = function(dishName) {
    const searchInput = document.getElementById('recipe-search-input');
    const searchBtn = document.getElementById('btn-search-recipe');
    if (searchInput && searchBtn) {
        searchInput.value = dishName;
        searchBtn.click();
        navigateTo('recipe');
    }
};

function setupForms() {
    document.getElementById('health-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        // update state
        state.gender = document.getElementById('gender') ? document.getElementById('gender').value : 'Male';
        state.age = document.getElementById('age').value || 30;
        state.weight = document.getElementById('weight').value || 70;
        state.height = document.getElementById('height').value || 170;
        state.activity = document.getElementById('activity').value || 'Medium';
        state.routine = document.getElementById('routine').value || 'Worker';
        state.sleep = document.getElementById('sleep').value || 7;
        state.water = document.getElementById('water').value || 2.0;
        state.preference = document.getElementById('preference').value || 'Any';
        state.budget = document.getElementById('budget').value || 'Medium';
        
        let selectedMode = document.getElementById('health-mode').value || 'General';
        
        // DYNAMIC MODE SWITCHING LOGIC
        if (selectedMode === 'Auto-Detect System') {
            const bmi = state.weight / Math.pow(state.height / 100, 2);
            if (bmi > 26) selectedMode = 'Fitness Mode';
            else if (state.age > 60) selectedMode = 'Senior Citizen Mode';
            else if (state.water < 1.5) selectedMode = 'Hydration Mode';
            else if (state.sleep < 6) selectedMode = 'Mental Wellness Mode';
            else selectedMode = 'General';
            
            alert("🤖 Auto-Detect AI selected: " + selectedMode + " based on your vitals!");
            document.getElementById('health-mode').value = selectedMode;
        }
        state.mode = selectedMode;
        
        // Persist to storage
        localStorage.setItem('lifebyte_profile', JSON.stringify(state));
        
        showLoader();
        
        const data = { 
            gender: state.gender,
            age: state.age, 
            weight: state.weight, 
            height: state.height, 
            mode: state.mode,
            activity: state.activity,
            routine: state.routine,
            sleep: state.sleep,
            water: state.water,
            preference: state.preference,
            budget: state.budget
        };
        const result = await API.getNutrition(data);
        
        const resBox = document.getElementById('nutrition-result');
        resBox.classList.remove('hidden');
        resBox.innerHTML = `
            <strong>Results Synchronized</strong><br><br>
            Current BMI: <strong>${result.bmi}</strong><br>
            Suggested Daily Intake: <strong>${result.daily_calories} kcal</strong><br><br>
            <em>${result.plan}</em><br><br>
            <div style="background: rgba(255,255,255,0.05); padding: 12px; border-left: 4px solid var(--primary-color); border-radius: 4px; margin-top: 10px;">
                <strong style="color:var(--primary-color); font-size: 0.95rem;">🌍 WHO Dietary Guideline</strong><br>
                <small style="color: #cbd5e1; display: inline-block; margin-top: 5px; line-height: 1.4;">${result.who_guideline}</small>
            </div>
        `;
        
        // Time-based Recommendation
        const mealType = getMealTypeByTime();
        const suggestedDishes = getHealthyDishForTime(mealType, state.mode);
        const timeRecBox = document.getElementById('time-based-recommendation');
        
        if (timeRecBox) {
            const { icon, gradient } = getMealIconAndGradient(mealType);
            timeRecBox.classList.remove('hidden');
            timeRecBox.style.background = gradient;
            timeRecBox.style.color = '#fff';
            timeRecBox.style.border = 'none';
            timeRecBox.style.boxShadow = '0 10px 30px rgba(0,0,0,0.4)';
            timeRecBox.style.borderRadius = '12px';
            timeRecBox.style.padding = '1.5rem';

            timeRecBox.innerHTML = `
                <h3 style="margin-bottom: 0.5rem; font-size: 1.5rem; display:flex; align-items:center; gap:8px;">${icon} Curated ${mealType}</h3>
                <p style="font-size: 0.95rem; margin-bottom: 1.2rem; opacity: 0.9;">Based on your <strong>${state.mode}</strong> profile and the current time, here are highly nutritious options for you right now:</p>
                <div style="display:flex; flex-direction:column; gap:0.8rem;">
                    ${suggestedDishes.map(dish => `
                        <div class="time-rec-card" style="display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.1); padding: 1rem; border-radius: 10px; border: 1px solid rgba(255,255,255,0.2); transition: transform 0.3s, background 0.3s;">
                            <strong style="font-size: 1.1rem; letter-spacing: 0.5px;">${dish}</strong>
                            <button class="btn secondary" style="font-size: 0.85rem; padding: 0.5rem 1rem; background: rgba(255,255,255,0.2); color: #fff; border:none; border-radius: 50px;" onclick="navigateToRecipe('${dish}')">Get Recipe</button>
                        </div>
                    `).join('')}
                </div>`;
        }
        
        // Re-fetch recommendations based on new mode if location is active
        if (state.lat) {
            const currentRadius = document.getElementById('filter-radius') ? parseFloat(document.getElementById('filter-radius').value) : 5.0;
            const dataAll = await API.getAll(state.lat, state.lon, state.mode, currentRadius, state.preference, state.budget);
            updateRecommendationsUI(dataAll.recommendations);
        }
        
        hideLoader();
    });

    const btnRunPred = document.getElementById('btn-run-prediction');
    if (btnRunPred) {
        btnRunPred.addEventListener('click', async () => {
            // Initialize app state variables safely
            state.age = document.getElementById('pred-age') ? document.getElementById('pred-age').value : 30;
            state.weight = document.getElementById('pred-weight') ? document.getElementById('pred-weight').value : 70;
            state.height = document.getElementById('pred-height') ? document.getElementById('pred-height').value : 170;
            state.activity = document.getElementById('pred-activity') ? document.getElementById('pred-activity').value : 'Medium';
            state.routine = document.getElementById('pred-routine') ? document.getElementById('pred-routine').value : 'Worker';
            state.sleep = document.getElementById('pred-sleep') ? document.getElementById('pred-sleep').value : 7;
            state.water = document.getElementById('pred-water') ? document.getElementById('pred-water').value : 2.0;
            state.preference = document.getElementById('pred-preference') ? document.getElementById('pred-preference').value : 'Any';
            state.budget = document.getElementById('pred-budget') ? document.getElementById('pred-budget').value : 'Medium';
            state.mode = document.getElementById('pred-mode') ? document.getElementById('pred-mode').value : 'General';
            
            showLoader();
            
            try {
                const result = await API.getPredictRisk({ 
                    age: state.age, 
                    weight: state.weight, 
                    height: state.height, 
                    mode: state.mode,
                    activity: state.activity,
                    routine: state.routine,
                    sleep: state.sleep,
                    water: state.water,
                    preference: state.preference,
                    budget: state.budget
                });
                
                const resBox = document.getElementById('prediction-results');
                resBox.classList.remove('hidden');
                
                document.getElementById('pred-health-score').innerText = result.health_score;
                
                const setBar = (idBase, val) => {
                    document.getElementById(`${idBase}-val`).innerText = `${val}%`;
                    const bar = document.getElementById(`${idBase}-bar`);
                    
                    // Simple animation effect based on percentages
                    setTimeout(() => { bar.style.width = `${val}%`; }, 50);
                    
                    if (val < 25) bar.style.background = '#10b981'; // Green
                    else if (val < 50) bar.style.background = '#f59e0b'; // Yellow
                    else bar.style.background = '#ef4444'; // Red
                };
                
                setBar('pred-diabetes', result.diabetes_risk);
                setBar('pred-heart', result.heart_risk);
                setBar('pred-obesity', result.obesity_risk);
                
                window.lastPrediction = result;
                
                if (state.lat) {
                    const radius = document.getElementById('filter-radius') ? parseFloat(document.getElementById('filter-radius').value) : 5.0;
                    
                    const dataAll = await API.getAll(state.lat, state.lon, state.mode, radius, state.preference, state.budget);
                    
                    updateRecommendationsUI(dataAll.recommendations);
                }
            } catch (e) {
                console.error("Prediction failed: ", e);
            }
            
            hideLoader();
        });
    }

    const btnGotoFood = document.getElementById('btn-goto-food');
    if (btnGotoFood) {
        btnGotoFood.addEventListener('click', () => {
            const container = document.getElementById('predictor-food-suggestions');
            container.classList.remove('hidden');
            btnGotoFood.style.display = 'none'; // Hide button after click
            
            let foods = ['Fresh Vegetables', 'Lean Proteins', 'Whole Grains', 'Drinking 3L Water'];
            let avoids = ['Processed Sugars', 'Trans Fats', 'Junk Food'];
            
            if (state.mode === 'Diabetic Mode' || (window.lastPrediction && window.lastPrediction.diabetes_risk > 40)) {
                foods = ['Bitter Gourd (Karela)', 'Oats', 'Fenugreek Seeds', 'Jamun', 'Quinoa'];
                avoids = ['White Rice', 'Refined Sugar', 'Potatoes', 'Sweetened Beverages'];
            } else if (window.lastPrediction && window.lastPrediction.heart_risk > 40) {
                foods = ['Garlic', 'Almonds & Walnuts', 'Avocado', 'Oily Fish (Omega-3)', 'Berries'];
                avoids = ['Deep Fried Foods', 'Excess Salt', 'Red Meat', 'Butter/Ghee'];
            } else if (state.mode === 'Fitness Mode') {
                foods = ['Grilled Chicken', 'Boiled Eggs', 'Sprouted Beans', 'Sweet Potato', 'Whey Protein'];
                avoids = ['Alcohol', 'Simple Carbs', 'Sugary Snacks'];
            } else if (state.mode === 'Pregnancy Mode') {
                foods = ['Spinach (Folic Acid)', 'Dairy Products', 'Lentils', 'Nuts', 'Pasteurized Yoghurt'];
                avoids = ['Raw Seafood', 'Papaya', 'Pineapple', 'Excess Caffeine'];
            }

            const mealType = getMealTypeByTime();
            const suggestedDishes = getHealthyDishForTime(mealType, state.mode);
            
            container.innerHTML = `
                <div style="background: rgba(255,255,255,0.05); padding: 1.5rem; border-radius: 12px; border: 1px solid rgba(16, 185, 129, 0.4);">
                    <h3 style="color: #10b981; margin-bottom: 1.5rem; font-size: 1.3rem;">🍏 AI Personalized Diet Plan (WHO Aligned)</h3>
                    
                    <div style="margin-bottom: 1.8rem; background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px;">
                        <h4 style="margin-bottom: 0.8rem; color: var(--primary-color);">Recommended for your ${mealType} right now:</h4>
                        <div style="display:flex; gap:10px; flex-wrap:wrap;">
                            ${suggestedDishes.map(d => `<span style="background:rgba(212, 175, 55, 0.15); border: 1px solid var(--primary-color); padding: 6px 12px; border-radius: 50px; font-size: 0.9rem; cursor:pointer;" onclick="navigateToRecipe('${d}')" title="Get Recipe">${d} 🔍</span>`).join('')}
                        </div>
                        <small style="display:block; margin-top: 10px; color: #888;">*Click any dish above to instantly view its cooking recipe.</small>
                    </div>

                    <div style="display: flex; gap: 1.5rem; flex-wrap: wrap;">
                        <div style="flex: 1; min-width: 200px; background: rgba(16, 185, 129, 0.1); padding: 1rem; border-radius: 8px;">
                            <h4 style="color: #10b981; margin-bottom: 0.8rem; border-bottom: 1px solid rgba(16, 185, 129, 0.3); padding-bottom: 0.5rem;">✅ Superfoods to Include</h4>
                            <ul style="padding-left: 1.2rem; font-size: 0.95rem; color: #e2e8f0; line-height: 1.6;">
                                ${foods.map(f => `<li>${f}</li>`).join('')}
                            </ul>
                        </div>
                        <div style="flex: 1; min-width: 200px; background: rgba(239, 68, 68, 0.1); padding: 1rem; border-radius: 8px;">
                            <h4 style="color: #ef4444; margin-bottom: 0.8rem; border-bottom: 1px solid rgba(239, 68, 68, 0.3); padding-bottom: 0.5rem;">❌ Strictly Avoid</h4>
                            <ul style="padding-left: 1.2rem; font-size: 0.95rem; color: #e2e8f0; line-height: 1.6;">
                                ${avoids.map(f => `<li>${f}</li>`).join('')}
                            </ul>
                        </div>
                    </div>
                </div>
            `;
        });
    }
    
    const radiusSlider = document.getElementById('filter-radius');
    const radiusVal = document.getElementById('filter-radius-val');
    const btnApplyRadius = document.getElementById('btn-apply-radius');
    
    if (radiusSlider && radiusVal) {
        radiusSlider.addEventListener('input', (e) => {
            radiusVal.innerText = `${parseFloat(e.target.value).toFixed(1)}km`;
        });
    }

    if (btnApplyRadius) {
        btnApplyRadius.addEventListener('click', async () => {
            if (!state.lat) return;
            const radius = parseFloat(radiusSlider.value);
            showLoader();
            try {
                const recs = await API.getRecommendations(state.lat, state.lon, state.mode, radius, state.preference, state.budget);
                updateRecommendationsUI(recs);
            } catch(e) {
                console.error(e);
            }
            hideLoader();
        });
    }

}

function setupVoiceAssistant() {
    const voiceBtn = document.getElementById('voice-assistant-btn');
    if (!voiceBtn) return;
    
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        console.warn("Speech Recognition not supported in this browser.");
        voiceBtn.style.display = 'none';
        return;
    }
    
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    
    let isListening = false;
    
    voiceBtn.addEventListener('click', () => {
        if (isListening) {
            recognition.stop();
        } else {
            recognition.lang = state.lang === 'ta' ? 'ta-IN' : 'en-US';
            recognition.start();
        }
    });
    
    recognition.onstart = () => {
        isListening = true;
        voiceBtn.classList.add('listening');
    };
    
    recognition.onend = () => {
        isListening = false;
        voiceBtn.classList.remove('listening');
    };
    
    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript.toLowerCase();
        console.log("Voice Command Recognized: ", transcript);
        
        // Command Routing
        if (transcript.includes("recipe for") || transcript.includes("how to make") || transcript.includes("how do i cook")) {
            let dish = transcript.replace(/.*(?:recipe for|how to make|how do i cook)\s+/i, '').trim();
            if (dish) {
                if (window.navigateToRecipe) {
                    window.navigateToRecipe(dish);
                }
            }
        }
        else if (transcript.includes("food") || transcript.includes("healthy") || transcript.includes("recipe") || transcript.includes("meal")) {
            navigateTo('recipe');
            const fetchBtn = document.getElementById('btn-fetch-recipe');
            if(fetchBtn) fetchBtn.click();
        } 
        else if (transcript.includes("restaurant") || transcript.includes("nearby") || transcript.includes("eat out") || transcript.includes("eat")) {
            navigateTo('food');
        }
        else if (transcript.includes("weather") || transcript.includes("dashboard")) {
            navigateTo('dashboard');
        }
        else if (transcript.includes("predict") || transcript.includes("risk") || transcript.includes("health")) {
            navigateTo('predictor');
        }
    };
    
    recognition.onerror = (event) => {
        console.error("Speech recognition error", event.error);
        isListening = false;
        voiceBtn.classList.remove('listening');
    };
}
