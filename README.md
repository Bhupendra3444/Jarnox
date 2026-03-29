# Jarnox Stock Intelligence Dashboard 🚀

A full-stack premium financial data platform built for the Jarnox Internship Assignment.
This project fetches real stock data, provides analytics through robust REST APIs, and visualizes insights in a modern, dark-themed glassmorphism interface.

## 🌟 Key Features

### 1. Robust Data Pipeline
- Real-time/historical data fetched using `yfinance`.
- Data cleaning and transformation using `pandas` and `numpy`.
- Calculated metrics:
    - Daily Returns
    - 7-Day Moving Average
    - 52-Week High & Low
    - Average Close
- **Custom Metric**: Annualized Volatility Percentage (calculated via daily return standard deviation).
- **Custom Insight**: Pearson Correlation Coefficient between two compared stocks.

### 2. High-Performance FastAPI Backend
- Fully asynchronous API endpoints built with `FastAPI`.
- In-memory response caching (using `cachetools`) with TTL to prevent yfinance rate-limiting.
- Threadpool Execution mapping synchronous `yfinance` operations to async event loops so the API stays super responsive.

### 3. AI Predictive Analytics (Bonus)
- Integrated an intelligent predictive feature using `scikit-learn`.
- Implements linear regression on the historical stock trend to forecast closing prices for the next 7 days, complete with confidence scoring ($R^2$).

### 4. Stunning Visualization Dashboard
- A premium, interactive layout implementing a dark-mode glassmorphism theme with soft glow effects.
- Rendered price trends and multi-stock comparisons dynamically using `Chart.js`.
- Features Period filtering (30D, 90D, 1Y), symbol search, and comparison views.

### 5. Deployment-Ready
- Provided a `Dockerfile` for seamless containerized deployment.
- No bulky frontend build steps needed (Vanilla JS/CSS on top of CDN-managed libraries).

---

## ⚙️ Tech Stack

- **Backend Framework**: `FastAPI` + `Uvicorn`
- **Data Engineering**: `Pandas`, `NumPy`, `yfinance`
- **Machine Learning**: `scikit-learn` (Linear Regression)
- **Frontend**: Vanilla HTML5, CSS3, JavaScript, `Chart.js`
- **Other utilities**: `cachetools`, `Docker`

---

## 🚀 Setup & Execution 

### Option 1: Using Python Native

1. **Install Requirements:**
   Make sure you have Python 3.10+ installed. Run:
   ```bash
   pip install -r requirements.txt
   ```

2. **Run the Application:**
   Execute the FastAPI server with Uvicorn:
   ```bash
   python app.py
   ```
   Or explicitly using:
   ```bash
   uvicorn app:app --host 0.0.0.0 --port 8000 --reload
   ```

3. **View Dashboard:**
   Open your browser and navigate to: `http://localhost:8000/`

4. **View Swagger Documentation:**
   Explore the REST APIs via: `http://localhost:8000/docs`

### Option 2: Using Docker

1. **Build the Image:**
   ```bash
   docker build -t jarnox-stock .
   ```

2. **Run the Container:**
   ```bash
   docker run -d -p 8000:8000 jarnox-stock
   ```

3. Open `http://localhost:8000/` in your browser.

---

## 📊 API Documentation

| Endpoint          | Method | Description                                            |
|:-------------------|:-------|:-------------------------------------------------------|
| `/api/companies`  | `GET`  | Returns a list of all available tracking companies     |
| `/api/data/{sym}` | `GET`  | Returns historical stock data for `sym` within periods |
| `/api/summary/{sym}`| `GET`  | Returns 52-wk metrics, average close, and volatility   |
| `/api/compare`    | `GET`  | Compare `symbol1` and `symbol2` (correlation & prices) |
| `/api/predict/{sym}`| `GET`  | AI prediction for next 7 days closing price            |

---

## 🎨 Design Philosophy
The frontend dashboard was mapped with an emphasis on **Rich Aesthetics**, as requested in Modern Web App developments. It avoids generic coloring and uses tailored `HSL`/`RGBA` themes along with the smooth, elegant `Inter` font. Micro-interactivity across components ensures optimal user engagement.
