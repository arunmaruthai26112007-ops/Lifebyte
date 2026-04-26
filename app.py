from flask import Flask, jsonify, request, render_template
import requests
import sqlite3
import database
import math
import random
from functools import lru_cache

try:
    from deep_translator import GoogleTranslator
except ImportError:
    GoogleTranslator = None

def translate_to_tamil(text):
    if not text or not GoogleTranslator: return text
    try:
        if isinstance(text, list):
            ing_str = " | ".join([str(i) for i in text])
            translated = GoogleTranslator(source='auto', target='ta').translate(ing_str)
            return translated.split(" | ")
        else:
            if len(text) > 4900:
                text = text[:4900]
            return GoogleTranslator(source='auto', target='ta').translate(text)
    except Exception as e:
        print("Translation error:", e)
        return text

app = Flask(__name__)

# Initialize DB on startup
database.init_db()

@lru_cache(maxsize=128)
def fetch_weather(lat, lon):
    url = f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current_weather=true&hourly=temperature_2m,weathercode&daily=temperature_2m_max,temperature_2m_min,weathercode&timezone=auto"
    try:
        r = requests.get(url, timeout=5)
        if r.status_code == 200:
            return r.json()
    except Exception as e:
        print("Weather fetch error:", e)
    return None

@lru_cache(maxsize=128)
def fetch_restaurants(lat, lon):
    # Free tier Overpass API to find nearby restaurants (within 8km). Can be slow so timeout=15.
    overpass_url = "http://overpass-api.de/api/interpreter"
    overpass_query = f"""
    [out:json];
    node(around:8000,{lat},{lon})["amenity"="restaurant"];
    out 20;
    """
    try:
        headers = {"User-Agent": "LifeByte/1.0"}
        r = requests.get(overpass_url, params={'data': overpass_query}, headers=headers, timeout=15)
        if r.status_code == 200:
            data = r.json()
            restaurants = []
            for element in data.get('elements', []):
                if 'tags' in element and 'name' in element['tags']:
                    dist = haversine(lat, lon, element['lat'], element['lon'])
                    cuisine = element['tags'].get('cuisine', 'general')
                    restaurants.append({
                        'name': element['tags']['name'],
                        'lat': element['lat'],
                        'lon': element['lon'],
                        'distance_km': round(dist, 2),
                        'cuisine': cuisine
                    })
            if restaurants:
                return restaurants
    except Exception as e:
        print("Restaurant fetch error:", e)
    
    return [
        {"name": "Spice Symphony", "lat": lat + 0.01, "lon": lon + 0.01, "distance_km": 1.5, "cuisine": "indian"},
        {"name": "The Green Bowl", "lat": lat - 0.015, "lon": lon - 0.01, "distance_km": 2.2, "cuisine": "healthy"},
        {"name": "Oceanic Catch", "lat": lat + 0.02, "lon": lon - 0.005, "distance_km": 2.8, "cuisine": "seafood"},
        {"name": "Bake & Cake", "lat": lat - 0.005, "lon": lon + 0.015, "distance_km": 1.7, "cuisine": "bakery"},
        {"name": "Urban Cafe", "lat": lat + 0.025, "lon": lon + 0.02, "distance_km": 3.5, "cuisine": "cafe"},
        {"name": "Grill Master", "lat": lat - 0.02, "lon": lon - 0.02, "distance_km": 3.1, "cuisine": "steakhouse"}
    ]

def generate_synthetic_recipe(query):
    name = str(query).title()
    text = name.replace(' ', '+')
    query_lower = str(query).lower()
    
    if 'pongal' in query_lower:
        instructions = """👩🍳 Instructions:
1. Roast the dal: Dry roast the moong dal in a pan for 2–3 minutes until it gives a nice aroma.
2. Cook rice & dal: Wash rice and roasted dal together. Add 4 cups water and cook in a pressure cooker for 3–4 whistles.
3. Mash it: Once cooked, mash slightly to get a soft, creamy texture.
4. Prepare tempering: Heat ghee in a pan. Add cumin seeds, black pepper, ginger, cashews, and curry leaves.
5. Mix everything: Pour the tempering into the cooked rice-dal mixture. Add salt.

🍽️ Side Dish Preparation (Coconut Chutney 🥥):
Serve hot with a fresh coconut chutney! To prepare: Add 1 cup grated coconut, 2 green chilies, ginger, and salt into a blender. Grind to a smooth paste. Temper with mustard seeds in 1 tsp oil and pour over the chutney!"""
        ingredients = ["1 cup raw rice", "½ cup yellow moong dal", "4 cups water", "1–2 tbsp ghee", "1 tsp cumin seeds", "1 tsp whole black pepper", "1 inch ginger", "8–10 cashew nuts", "1 sprig curry leaves", "Salt (to taste)"]
    elif 'tea' in query_lower or 'chai' in query_lower or 'coffee' in query_lower or 'பால்' in query_lower:
        instructions = "👩🍳 Instructions:\nStep 1: Take a vessel\nStep 2: Add milk and water\nStep 3: Add tea/coffee powder\nStep 4: Add sugar to your taste\nStep 5: Wait for 5 Mins\nStep 6: Serve to your loved one!\n\n🍽️ Serving Suggestion: Serve with hot Osmania biscuits or crispy rusk."
        ingredients = ["1 cup Milk", "1/2 cup Water", "1-2 tsp Tea/Coffee Powder", "Sugar to taste"]
    else:
        instructions = f"👩🍳 Instructions:\nStep 1: Take a vessel to prepare {name}\nStep 2: Add oil or water and heat it up\nStep 3: Add your main chopped ingredients\nStep 4: Add spices and salt\nStep 5: Wait for 10-15 mins while it cooks\nStep 6: Serve the {name} to your loved ones!\n\n🍽️ Side Dish Preparation (Quick Salad 🥗):\nChop onions, cucumbers, and tomatoes. Toss them together with a squeeze of lemon and a pinch of salt. It pairs perfectly with {name}!"
        ingredients = [f"Base ingredients for {name}", "Water or Cooking Oil", "Salt and Spices to taste"]

    return {
        "name": f"Home-Style {name}",
        "category": "Custom Creation",
        "instructions": instructions.strip(),
        "image": f"https://placehold.co/600x400/eeeeee/3b82f6?text={text}",
        "ingredients": ingredients,
        "youtube": ""
    }

def fetch_recipe(query="chicken"):
    url = f"https://www.themealdb.com/api/json/v1/1/search.php?s={query}"
    try:
        r = requests.get(url, timeout=5)
        data = r.json()
        if data and data.get('meals'):
            meal = data['meals'][0]
            ingredients = []
            for i in range(1, 21):
                ing = meal.get(f'strIngredient{i}')
                meas = meal.get(f'strMeasure{i}')
                if ing and ing.strip():
                    ingredients.append(f"{meas} {ing}".strip())
            return {
                "name": meal['strMeal'],
                "category": meal['strCategory'],
                "instructions": meal['strInstructions'],
                "image": meal['strMealThumb'],
                "ingredients": ingredients,
                "youtube": meal['strYoutube']
            }
        else:
            return generate_synthetic_recipe(query)
    except Exception as e:
        print("Recipe fetch error:", e)
        return generate_synthetic_recipe(query)

def haversine(lat1, lon1, lat2, lon2):
    R = 6371  # Earth radius in km
    dLat = math.radians(lat2 - lat1)
    dLon = math.radians(lon2 - lon1)
    a = math.sin(dLat/2) * math.sin(dLat/2) + \
        math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * \
        math.sin(dLon/2) * math.sin(dLon/2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    return R * c

@lru_cache(maxsize=128)
def geocode_city(city_name):
    url = f"https://nominatim.openstreetmap.org/search?q={city_name}&format=json&limit=1"
    headers = {"User-Agent": "LifeByte/1.0"}
    try:
        r = requests.get(url, headers=headers, timeout=5)
        data = r.json()
        if data:
            return float(data[0]['lat']), float(data[0]['lon']), data[0]['display_name']
    except Exception as e:
        print("Geocoding error:", e)
    return None, None, None

def calculate_bmi(weight_kg, height_cm):
    if not height_cm: return 0
    return weight_kg / ((height_cm/100)**2)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/weather', methods=['GET'])
def api_weather():
    lat = round(float(request.args.get('lat', 0)), 3)
    lon = round(float(request.args.get('lon', 0)), 3)
    data = fetch_weather(lat, lon)
    return jsonify(data if data else {})

@app.route('/api/city_weather', methods=['GET'])
def api_city_weather():
    city = request.args.get('city', '')
    if not city: return jsonify({"error": "No district/city provided."})
    
    lat, lon, display_name = geocode_city(city)
    if lat is None: return jsonify({"error": "District not found. Try a different name."})
    
    weather_data = fetch_weather(lat, lon)
    if weather_data:
        weather_data['display_name'] = display_name
        return jsonify(weather_data)
    else:
        return jsonify({"error": "Weather data currently unavailable."})

@app.route('/api/restaurants', methods=['GET'])
def api_restaurants():
    lat = round(float(request.args.get('lat', 0)), 3)
    lon = round(float(request.args.get('lon', 0)), 3)
    data = fetch_restaurants(lat, lon)
    return jsonify(data)

@app.route('/api/recipe', methods=['GET'])
def api_recipe():
    query = request.args.get('query', 'chicken')
    mode = request.args.get('mode', 'General')
    lang = request.args.get('lang', 'en')
    data = fetch_recipe(query)
    
    if data:
        # Generate health analysis based on profile mode
        analysis = "✅ Recommended for your current profile."
        cat = data['category'].lower()
        name = data['name'].lower()
        instructions = data['instructions'].lower()
        
        if mode == 'Diabetic Mode':
            if cat in ['dessert', 'miscellaneous'] or 'cake' in name or 'sugar' in instructions:
                analysis = "⚠️ Caution: This recipe may contain high sugar levels, which is not ideal for Diabetic Mode."
            elif cat in ['chicken', 'vegetarian', 'seafood', 'beef']:
                analysis = "✅ Looks good! Lean protein and veggies are generally great for Diabetic Mode."
        elif mode == 'Pregnancy Mode':
            if cat == 'seafood' and ('sushi' in name or 'raw' in instructions):
                analysis = "⚠️ Caution: Avoid raw seafood during pregnancy."
            else:
                analysis = "✅ Safe and nutritious for Pregnancy Mode. Ensure all meats are fully cooked."
        elif mode == 'Fitness Mode':
            if cat in ['dessert', 'pasta']:
                analysis = "⚠️ Caution: High carb / sugar content might not align with strict Fitness Mode routines."
            else:
                analysis = "✅ Great fit! Good source of protein/nutrients for Fitness Mode."
        elif mode == 'Senior Citizen Mode':
            if 'spicy' in name or 'chili' in instructions or 'cayenne' in instructions:
                analysis = "⚠️ Note: This dish might be spicy. Ensure it fits your digestive comfort."
            else:
                analysis = "✅ Likely easy to digest and suitable for Senior Citizen Mode."
                
        data['health_analysis'] = analysis

        if lang == 'ta' and GoogleTranslator:
            data['name'] = translate_to_tamil(data['name'])
            data['instructions'] = translate_to_tamil(data['instructions'])
            data['health_analysis'] = translate_to_tamil(data['health_analysis'])
            data['category'] = translate_to_tamil(data['category'])
            data['ingredients'] = translate_to_tamil(data['ingredients'])

    return jsonify(data if data else {})

@app.route('/api/nutrition', methods=['POST'])
def api_nutrition():
    data = request.json or {}
    gender = data.get('gender', 'Male')
    age = float(data.get('age', 30))
    weight = float(data.get('weight', 70))
    height = float(data.get('height', 170))
    activity = data.get('activity', 'Medium')
    sleep = float(data.get('sleep', 7))
    water = float(data.get('water', 2.0))
    mode = data.get('mode', 'General')
    
    bmi = calculate_bmi(weight, height)
    
    # Mifflin-St Jeor Equation for enhanced BMR modeling mapping Gender accurately
    if gender == 'Male':
        bmr = (10 * weight) + (6.25 * height) - (5 * age) + 5
    else:
        bmr = (10 * weight) + (6.25 * height) - (5 * age) - 161

    multiplier = 1.2
    if activity == 'Medium': multiplier = 1.55
    elif activity == 'High': multiplier = 1.725
    calories = bmr * multiplier
    
    who_guideline = "General WHO Guideline: Consume >400g of fruits and vegetables daily. Limit free sugars to <10% of total energy, and keep salt under 5g per day."
    
    if mode == 'Pregnancy Mode':
        calories += 300
        who_guideline = "WHO Pregnancy Guideline: Ensure adequate Iron and Folic Acid. Maintain a healthy diet with increased energy (+300 kcal) and protein to support fetal growth."
    elif mode == 'Fitness Mode' or mode == 'Athlete Mode':
        calories += 500
        who_guideline = "WHO Active Profile: Increase water intake significantly. Emphasize lean proteins (1.2-1.6g per kg of body weight) and complex carbohydrates for recovery. Perfect for athletes."
    elif mode == 'Senior Citizen Mode':
        calories -= 200
        who_guideline = "WHO Senior Guideline: Focus on nutrient-dense foods over calorie-dense foods. Prioritize Calcium and Vitamin D for bone health, and ensure adequate hydration."
    elif mode == 'Diabetic Mode':
        who_guideline = "WHO Diabetes Guideline: Strictly limit free sugars to <5% of total energy. Focus on low-glycemic-index complex carbs, high dietary fiber, and avoid saturated fats."
    elif mode == 'Allergy Mode':
        who_guideline = "WHO Safety Guideline: Always cross-reference labels for allergens (Peanuts, Gluten, Dairy). Strictly adhere to your known intolerances when selecting meals."
    elif mode == 'Mental Wellness Mode':
        who_guideline = "WHO Wellness Guideline: Limit caffeine and alcohol intake. Consume Omega-3 rich foods, nuts, and ensure adequate sleep to manage anxiety and systemic stress."
    elif mode == 'Hydration Mode':
        target = 3.7 if gender == 'Male' else 2.7
        who_guideline = f"WHO Hydration Goal: You reported {water}L. Aim for {target}L daily for your profile. Consume water-rich fruits if you fall short!"
    elif mode == 'Budget Mode':
        who_guideline = "WHO Value Guideline: A healthy diet doesn't need to be expensive. Rely on seasonal local produce, legumes, and bulk whole grains for maximum nutritional value per dollar."

    plan_text = f"Personalized plan for {mode} ({activity} Activity). Maintain approx {round(calories)} kcal/day."
    if sleep < 6:
        plan_text += " ⚠️ Alert: You are getting less than 6 hours of sleep. Prioritize rest for recovery!"

    return jsonify({
        "bmi": round(bmi, 2),
        "daily_calories": round(calories),
        "plan": plan_text,
        "who_guideline": who_guideline
    })

@app.route('/api/recommend', methods=['GET'])
def api_recommend():
    lat = round(float(request.args.get('lat', 0)), 3)
    lon = round(float(request.args.get('lon', 0)), 3)
    mode = request.args.get('mode', 'General')
    radius = float(request.args.get('radius', 5.0))
    preference = request.args.get('preference', 'Any')
    budget = request.args.get('budget', 'Medium')
    weather_data = fetch_weather(lat, lon)
    restaurants = fetch_restaurants(lat, lon)
    
    temp = weather_data['current_weather']['temperature'] if weather_data and 'current_weather' in weather_data else 20
    is_rainy = weather_data['current_weather']['weathercode'] > 60 if weather_data and 'current_weather' in weather_data else False
    
    recommendations = []
    for r in restaurants:
        if r['distance_km'] > radius:
            continue
        weather_score = 10 if (15 <= temp <= 25) else (5 if temp > 25 else 7)
        if is_rainy and r.get('cuisine', '') in ['soup', 'cafe', 'hot']: weather_score += 5
        
        health_score = 8 
        if mode == 'Diabetic Mode' and r.get('cuisine', '') in ['dessert', 'bakery']: health_score = 2
        if mode == 'Fitness Mode' and r.get('cuisine', '') in ['healthy', 'salad']: health_score = 10
        if mode == 'Allergy Mode' and r.get('cuisine', '') in ['seafood', 'nut']: health_score = 0
        if mode == 'Athlete Mode' and r.get('cuisine', '') in ['steakhouse', 'healthy']: health_score = 10
        if mode == 'Mental Wellness Mode' and r.get('cuisine', '') in ['cafe', 'tea', 'healthy']: health_score = 10
        
        pref_score = random.randint(5, 10)
        if preference != 'Any':
            if preference.lower() in r.get('cuisine', '').lower() or preference == 'Vegetarian' and r.get('cuisine', '') == 'indian': pref_score += 5
            
        dist_score = max(0, 10 - r['distance_km'])
        
        budget_score = 5
        if budget == 'Cheap': budget_score = 10
        elif budget == 'Premium': budget_score = 2
        
        total_score = (weather_score * 0.25) + (health_score * 0.3) + (pref_score * 0.2) + (dist_score * 0.15) + (budget_score * 0.1)
        r['score'] = round(total_score, 2)
        r['reason'] = []
        
        # Connect Logic!
        if is_rainy and mode == 'Diabetic Mode' and budget == 'Cheap':
            r['reason'].append(f"Ideal combo: Hot, low-sugar meal from an affordable spot nearby!")
        elif mode == 'Mental Wellness Mode' and preference == 'Vegetarian':
            r['reason'].append(f"Calming vegetarian food to boost your mood tonight.")
        else:
            if weather_score > 7: r['reason'].append(f"Perfect for {temp}°C weather")
            if health_score > 8: r['reason'].append(f"Highly aligned with {mode}")
            if budget == 'Cheap': r['reason'].append("Budget-Friendly Option 💰")
            if preference != 'Any': r['reason'].append(f"Matches {preference} preference")
        
        if not r['reason']: r['reason'].append("General recommendation")
        recommendations.append(r)
        
    recommendations.sort(key=lambda x: x['score'], reverse=True)
    return jsonify(recommendations)

@app.route('/api/all', methods=['GET'])
def api_all():
    lat = round(float(request.args.get('lat', 0)), 3)
    lon = round(float(request.args.get('lon', 0)), 3)
    mode = request.args.get('mode', 'General')
    radius = float(request.args.get('radius', 5.0))
    preference = request.args.get('preference', 'Any')
    budget = request.args.get('budget', 'Medium')
    
    weather = fetch_weather(lat, lon)
    restaurants = fetch_restaurants(lat, lon)
    
    temp = weather['current_weather']['temperature'] if weather and 'current_weather' in weather else 20
    is_rainy = weather['current_weather']['weathercode'] > 60 if weather and 'current_weather' in weather else False

    recs = []
    for r in restaurants:
        if r['distance_km'] > radius:
            continue
        weather_score = 10 if (15 <= temp <= 25) else (5 if temp > 25 else 7)
        if is_rainy and r.get('cuisine', '') in ['soup', 'cafe', 'hot']: weather_score += 5
        
        health_score = 8
        if mode == 'Diabetic Mode' and r.get('cuisine', '') in ['dessert', 'bakery']: health_score = 2
        if mode == 'Fitness Mode' and r.get('cuisine', '') in ['healthy', 'salad']: health_score = 10
        if mode == 'Allergy Mode' and r.get('cuisine', '') in ['seafood', 'nut']: health_score = 0
        if mode == 'Athlete Mode' and r.get('cuisine', '') in ['steakhouse', 'healthy']: health_score = 10
        
        pref_score = random.randint(5, 10)
        dist_score = max(0, 10 - r['distance_km'])
        
        total_score = (weather_score * 0.3) + (health_score * 0.4) + (pref_score * 0.2) + (dist_score * 0.1)
        r['score'] = round(total_score, 2)
        r['reason'] = []
        
        if is_rainy and mode == 'Diabetic Mode' and budget == 'Cheap':
            r['reason'].append(f"Ideal combo: Hot, low-sugar meal from an affordable spot nearby!")
        elif mode == 'Mental Wellness Mode' and preference == 'Vegetarian':
            r['reason'].append(f"Calming vegetarian food to boost your mood tonight.")
        else:
            if weather_score > 7: r['reason'].append(f"Perfect for {temp}°C weather")
            if health_score > 8: r['reason'].append(f"Highly aligned with {mode}")
            if budget == 'Cheap': r['reason'].append("Budget-Friendly Option 💰")
            if preference != 'Any': r['reason'].append(f"Matches {preference} preference")

        recs.append(r)
    recs.sort(key=lambda x: x['score'], reverse=True)
    
    return jsonify({
        "status": "success",
        "weather": weather,
        "recommendations": recs[:5]
    })

@app.route('/api/predict_risk', methods=['POST'])
def api_predict_risk():
    data = request.json or {}
    age = float(data.get('age', 30))
    weight = float(data.get('weight', 70))
    height = float(data.get('height', 170))
    mode = data.get('mode', 'General')
    
    bmi = calculate_bmi(weight, height)
    
    # Simple logistic-regression-like heuristic algorithm
    diabetes_base = 0.05
    heart_base = 0.05
    obesity_base = 0.10
    
    age_factor = (age - 30) * 0.015 if age > 30 else 0
    
    bmi_factor = 0
    if bmi > 25:
        bmi_factor = (bmi - 25) * 0.05
    elif bmi < 18.5:
        heart_base += 0.1
        
    mode_factor = 0
    if mode == 'Fitness Mode':
        mode_factor = -0.15
    elif mode == 'Diabetic Mode':
        diabetes_base += 0.30
    elif mode == 'Pregnancy Mode':
        mode_factor = 0.05
    elif mode == 'Senior Citizen Mode':
        age_factor *= 1.5
        heart_base += 0.15
        
    diabetes_risk = min(max(diabetes_base + age_factor + bmi_factor + mode_factor, 0.02), 0.95)
    heart_risk = min(max(heart_base + (age_factor * 1.2) + (bmi_factor * 0.8) + mode_factor, 0.02), 0.95)
    obesity_risk = min(max(obesity_base + (bmi_factor * 1.5) + (mode_factor * 0.5), 0.02), 0.95)
    
    avg_risk = (diabetes_risk + heart_risk + obesity_risk) / 3
    health_score = max(0, 100 - (avg_risk * 100))
    
    return jsonify({
        "diabetes_risk": round(diabetes_risk * 100, 1),
        "heart_risk": round(heart_risk * 100, 1),
        "obesity_risk": round(obesity_risk * 100, 1),
        "health_score": round(health_score),
        "bmi": round(bmi, 1)
    })

def fetch_groceries(lat, lon):
    return [
        {"name": "Whole Foods Market", "lat": lat + 0.015, "lon": lon + 0.01, "distance_km": 1.1, "type": "grocery"},
        {"name": "Fresh Produce Daily", "lat": lat - 0.01, "lon": lon - 0.02, "distance_km": 1.8, "type": "grocery"},
        {"name": "Green Leaf Farmers", "lat": lat + 0.005, "lon": lon - 0.015, "distance_km": 0.9, "type": "grocery"},
        {"name": "Organic Village Grocers", "lat": lat - 0.02, "lon": lon + 0.01, "distance_km": 2.5, "type": "grocery"},
        {"name": "Super Nature Market", "lat": lat + 0.03, "lon": lon + 0.02, "distance_km": 3.8, "type": "grocery"}
    ]

@app.route('/api/ingredients', methods=['GET'])
def api_ingredients():
    lat = round(float(request.args.get('lat', 0)), 3)
    lon = round(float(request.args.get('lon', 0)), 3)
    mode = request.args.get('mode', 'General')
    radius = float(request.args.get('radius', 5.0))
    weather_data = fetch_weather(lat, lon)
    groceries = fetch_groceries(lat, lon)
    
    temp = weather_data['current_weather']['temperature'] if weather_data and 'current_weather' in weather_data else 20
    
    recommendations = []
    for g in groceries:
        if g['distance_km'] > radius:
            continue
        weather_score = 10 if (15 <= temp <= 25) else (5 if temp > 25 else 7)
        health_score = 8 
        pref_score = random.randint(7, 10)
        dist_score = max(0, 10 - g['distance_km'])
        
        total_score = (weather_score * 0.1) + (health_score * 0.4) + (pref_score * 0.2) + (dist_score * 0.3)
        g['score'] = round(total_score, 2)
        g['reason'] = []
        if dist_score > 7: g['reason'].append(f"Very close ({g['distance_km']}km)")
        if health_score > 7: g['reason'].append(f"Excellent fresh ingredients for {mode}")
        
        if not g['reason']: g['reason'].append("Top rated organic market")
        recommendations.append(g)
        
    recommendations.sort(key=lambda x: x['score'], reverse=True)
    return jsonify(recommendations)

if __name__ == '__main__':
    import os
    port = int(os.environ.get('PORT', 5000))
    app.run(debug=False, host='0.0.0.0', port=port)
