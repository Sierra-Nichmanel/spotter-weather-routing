# Spotter — Weather-Aware Truck Routing

A full-stack truck route planning application that evaluates weather conditions along alternative routes and recommends safer journeys based on real-time forecast data, vehicle load, and configurable risk thresholds.

## Overview

Spotter helps truck operators make more informed routing decisions by analysing forecast weather conditions at checkpoints along alternative routes.

Users can enter a journey's origin, destination, departure time, and truck load weight. The application generates route alternatives, evaluates weather exposure along each route, identifies hazardous segments, and recommends the safest available option.

## Features

- **Route planning:** Generate three alternative routes between an origin and destination.
- **Weather-aware analysis:** Evaluate forecast weather conditions along each route.
- **Checkpoint analysis:** Analyse conditions at configurable distance intervals, including 10, 25, and 50 miles.
- **Load-aware risk assessment:** Account for truck load weight when evaluating wind-related risks.
- **Route recommendations:** Rank routes using their risk exposure and estimated travel duration.
- **Interactive map:** Visualise alternative routes and weather checkpoints.
- **Weather Intelligence:** Explore checkpoint-level weather risks and forecast conditions.
- **Route Analytics:** Compare route performance, risk exposure, and travel estimates.
- **Forecast timeline:** Explore weather conditions across a 0–48-hour forecast window.
- **Responsive interface:** Support desktop, tablet, and mobile screen sizes.

## Technology Stack

### Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- Mapbox GL JS
- Axios
- React Router
- Lucide React

### Backend

- Python
- Django
- Django REST Framework
- PostgreSQL
- Requests

### External Services

- Mapbox Directions API — route generation and route geometry.
- Open-Meteo API — weather forecast data.

## Risk Assessment

Spotter evaluates wind speed, rainfall intensity, and snowfall intensity at route checkpoints.

### Weather risk thresholds

| Risk level | Wind speed (mph) | Rain (in/hr) | Snow (in/hr) |
| ---------- | ---------------: | -----------: | -----------: |
| Low        |         Below 25 |   Below 0.10 |    Below 0.5 |
| Moderate   |            25–34 |    0.10–0.25 |      0.5–1.0 |
| High       |            35–44 |    0.25–0.50 |      1.0–2.0 |
| Severe     |            45–54 |    0.50–1.00 |      2.0–3.0 |
| No Travel  |      55 or above |   Above 1.00 |    Above 3.0 |

### Load-aware wind rules

Truck load weight modifies wind-related risk:

- Wind speeds of 55 mph or above result in No Travel regardless of load.
- Wind speeds of 45–54 mph result in No Travel when the load exceeds 30,000 lb.
- Wind speeds of 35–44 mph result in Severe risk when the load exceeds 40,000 lb.

### Route recommendation priority

Routes are ranked using the following priorities, in order:

1. Fewest No Travel miles.
2. Fewest Severe-risk miles.
3. Fewest High-risk miles.
4. Lowest average risk.
5. Shortest estimated travel time.

The recommended route is therefore not necessarily the shortest route. Safety exposure takes priority over travel duration.

## Project Structure

```text
spotter-weather-routing/
├── backend/
│   ├── config/
│   ├── risk_engine/
│   ├── weather/
│   ├── routing/
│   ├── manage.py
│   └── .env
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── services/
│   │   ├── types/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── .env
│   └── package.json
│
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Python 3.11 or later.
- Node.js and npm.
- PostgreSQL.
- Mapbox access token.

### 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd spotter-weather-routing
```

### 2. Configure the backend

```bash
cd backend
python -m venv venv
```

Activate the virtual environment on Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file in the backend directory:

```env
SECRET_KEY=your-django-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
DB_NAME=spotter_routing
DB_USER=your-postgresql-username
DB_PASSWORD=your-postgresql-password
DB_HOST=localhost
DB_PORT=5432
MAPBOX_ACCESS_TOKEN=your-mapbox-token
```

Create the PostgreSQL database if it does not already exist:

```sql
CREATE DATABASE spotter_routing;
```

Apply migrations:

```bash
python manage.py migrate
```

Run backend tests:

```bash
python manage.py test
```

Start the development server:

```bash
python manage.py runserver
```

The backend will be available at:

`http://127.0.0.1:8000/`

### 3. Configure the frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file in the frontend directory:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api
VITE_MAPBOX_ACCESS_TOKEN=your-mapbox-public-token
```

Start the frontend:

```bash
npm run dev
```

The frontend will be available at:

`http://localhost:5173/`

### 4. Production build

To verify the frontend production build:

```bash
npm run build
```

## Application Pages

| Page                 | Purpose                                                                    |
| -------------------- | -------------------------------------------------------------------------- |
| Routes               | Plan journeys, view alternative routes, and inspect the recommended route. |
| Weather Intelligence | Examine weather conditions and risk exposure along route checkpoints.      |
| Route Analytics      | Compare route performance, safety exposure, and travel estimates.          |

## Testing

The backend includes automated tests for the risk assessment and route recommendation logic.

Run the backend test suite:

```bash
python manage.py test
```

Check the Django configuration:

```bash
python manage.py check
```

Verify that model migrations are up to date:

```bash
python manage.py makemigrations --check --dry-run
```

Build the frontend:

```bash
npm run build
```

## Configuration and Security

- Keep secret keys, database credentials, and private configuration out of version control.
- Do not commit `.env` files.
- Use a public Mapbox token restricted to the appropriate application origins where possible.
- Configure production CORS settings to allow only the deployed frontend origin.
- Set Django `DEBUG=False` in production.
- Use a managed PostgreSQL database or an appropriately secured production database.

## Important Notes

- Weather conditions are based on available forecast data and may change.
- Forecast availability can vary by location and forecast horizon.
- Route recommendations are decision-support guidance and should not replace professional driver judgement or official road safety advisories.
- Missing forecast data should be interpreted as unavailable information, not as confirmation of safe conditions.

## Author

Developed as a full-stack weather-aware truck routing application for the Spotter developer assessment.
