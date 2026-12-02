🌤️ Good Outside
Good Outside is an intelligent weather-planning application that answers a more meaningful question than "What's the temperature?"

Instead of showing only weather data, the app helps users discover the best time for outdoor activities such as walking, running, cycling, and picnics. By analyzing temperature, rainfall probability, wind conditions, UV exposure, and air quality, it recommends the most comfortable forecast windows within the next 36 hours.

✨ Features
🌞 Smart activity recommendations for:

Walking
Running
Cycling
Picnics
📊 Activity suitability scoring based on:

Apparent temperature
Rain probability
Wind speed
UV index
🌫️ Live air-quality information

📍 City search with geocoding support

⭐ Save favorite locations

⏰ Hourly weather outlook

📅 7-day weather forecast

📱 Responsive and accessible user interface

🛠️ Tech Stack
Frontend
React 18
Vite
JavaScript
CSS
Backend
Django
Django REST APIs
External Services
Open-Meteo Weather API
Open-Meteo Geocoding API
Open-Meteo Air Quality API
Storage
Browser Local Storage (for saved locations and preferences)
🚀 Getting Started
Prerequisites
Make sure the following are installed:

Node.js (Latest LTS recommended)
Python 3.10+
Git
1️⃣ Start the Django Backend
Open your first terminal in the project directory:

py -m venv .venv
.venv\Scripts\Activate.ps1

python -m pip install -r requirements.txt

python manage.py runserver
If PowerShell blocks virtual environment activation:

Set-ExecutionPolicy -Scope Process Bypass
Then run:

.venv\Scripts\Activate.ps1
Backend runs on:

http://localhost:8000
2️⃣ Start the React Frontend
Open a second terminal:

npm install

npm run dev
Frontend runs on:

http://localhost:5173
Vite automatically proxies all /api/ requests to the Django backend.

🔌 API Endpoints
Health Check
GET /api/health/
Returns application status.

Search Locations
GET /api/search/?q=Lisbon
Returns matching cities and locations.

Weather Forecast
GET /api/weather/?latitude=38.72&longitude=-9.14&unit=celsius
Returns:

Current weather
Hourly forecast
Daily forecast
Air quality information
🌍 Deployment Notes
For production deployment:

DJANGO_DEBUG=false
Configure:

CORS_ALLOWED_ORIGINS
DJANGO_ALLOWED_HOSTS
using your frontend and backend domains.

🧠 How Recommendations Work
Good Outside uses a transparent scoring system to identify the most enjoyable times for outdoor activities.

The recommendation engine evaluates:

Comfort temperature ranges
Rain probability
Wind conditions
UV exposure
Daylight availability
Each recommendation includes clear explanations so users understand why a time slot is considered suitable.

Disclaimer: Good Outside is a weather-comfort planning tool and should not be used as a substitute for official weather warnings, emergency alerts, or medical advice.

📸 Preview
Good Outside Preview
🤝 Contributing
Contributions, suggestions, and feature requests are welcome.

Fork the repository
Create a feature branch
Commit your changes
Open a Pull Request

Built with ❤️ using React, Django, and Open-Meteo APIs
