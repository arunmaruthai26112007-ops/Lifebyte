// Centralized API handling
const API = {
    async getWeather(lat, lon) {
        const res = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
        return res.json();
    },
    async getCityWeather(city) {
        const res = await fetch(`/api/city_weather?city=${city}`);
        return res.json();
    },
    async getRestaurants(lat, lon) {
        const res = await fetch(`/api/restaurants?lat=${lat}&lon=${lon}`);
        return res.json();
    },
    async getRecommendations(lat, lon, mode, radius = 5.0, preference = "Any", budget = "Medium") {
        const res = await fetch(`/api/recommend?lat=${lat}&lon=${lon}&mode=${mode}&radius=${radius}&preference=${encodeURIComponent(preference)}&budget=${encodeURIComponent(budget)}`);
        return res.json();
    },
    async getRecipe(query, mode = "General", lang = "en") {
        const res = await fetch(`/api/recipe?query=${query}&mode=${mode}&lang=${lang}`);
        return res.json();
    },
    async getNutrition(profileData) {
        const res = await fetch('/api/nutrition', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(profileData)
        });
        return res.json();
    },
    async getIngredients(lat, lon, mode, radius = 5.0) {
        const res = await fetch(`/api/ingredients?lat=${lat}&lon=${lon}&mode=${mode}&radius=${radius}`);
        return res.json();
    },
    async getAll(lat, lon, mode, radius = 5.0, preference = "Any", budget = "Medium") {
        const res = await fetch(`/api/all?lat=${lat}&lon=${lon}&mode=${mode}&radius=${radius}&preference=${encodeURIComponent(preference)}&budget=${encodeURIComponent(budget)}`);
        return res.json();
    },
    async getPredictRisk(profileData) {
        const res = await fetch('/api/predict_risk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(profileData)
        });
        return res.json();
    }
};
