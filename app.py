import os
import yfinance as yf
import pandas as pd
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from cachetools import TTLCache
import asyncio
from concurrent.futures import ThreadPoolExecutor
from sklearn.linear_model import LinearRegression

app = FastAPI(title="Stock Data Intelligence API", description="API for fetching and analyzing stock data", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

cache = TTLCache(maxsize=100, ttl=300)
executor = ThreadPoolExecutor(max_workers=5)

app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/")
def read_root():
    return FileResponse("static/index.html")

COMPANIES = [
    {"symbol": "AAPL", "name": "Apple Inc."},
    {"symbol": "MSFT", "name": "Microsoft Corp."},
    {"symbol": "GOOGL", "name": "Alphabet Inc."},
    {"symbol": "AMZN", "name": "Amazon.com Inc."},
    {"symbol": "NVDA", "name": "NVIDIA Corp."},
    {"symbol": "TSLA", "name": "Tesla Inc."},
    {"symbol": "META", "name": "Meta Platforms Inc."},
    {"symbol": "NFLX", "name": "Netflix Inc."},
    {"symbol": "INFY", "name": "Infosys Ltd. (ADR)"},
    {"symbol": "WIT", "name": "Wipro Ltd. (ADR)"},
    {"symbol": "TCS.NS", "name": "Tata Consultancy Services (NSE)"},
    {"symbol": "RELIANCE.NS", "name": "Reliance Industries (NSE)"},
    {"symbol": "HDFCBANK.NS", "name": "HDFC Bank (NSE)"}
]

def fetch_yfinance_data(symbol: str, period: str = "1mo"):
    stock = yf.Ticker(symbol)
    hist = stock.history(period=period)
    
    if hist.empty:
        raise ValueError(f"No data found for symbol {symbol}")
        
    hist.reset_index(inplace=True)
    hist.columns = [col.lower() if isinstance(col, str) else col for col in hist.columns]
    
    hist['daily_return'] = (hist['close'] - hist['open']) / hist['open']
    hist['7_day_ma'] = hist['close'].rolling(window=7).mean()
    hist = hist.replace({np.nan: None})
    
    # Handle potentially missing timezone or strange date formats from yfinance
    if 'date' in hist.columns:
        if pd.api.types.is_datetime64_any_dtype(hist['date']):
            hist['date'] = hist['date'].dt.strftime('%Y-%m-%d')
    return hist

@app.get("/api/companies", tags=["Data"])
def get_companies():
    """Returns a list of all available companies"""
    return COMPANIES

@app.get("/api/data/{symbol}", tags=["Data"])
async def get_stock_data(symbol: str, period: str = "1mo"):
    """Returns historical stock data for a given symbol. Default is 30 days (1mo)."""
    cache_key = f"{symbol}_{period}"
    if cache_key in cache:
        return cache[cache_key]
        
    loop = asyncio.get_event_loop()
    try:
        hist = await loop.run_in_executor(executor, fetch_yfinance_data, symbol, period)
        records = hist.to_dict(orient="records")
        cache[cache_key] = records
        return records
    except Exception as e:
        raise HTTPException(status_code=404, detail=str(e))

@app.get("/api/summary/{symbol}", tags=["Insights"])
async def get_summary(symbol: str):
    """Returns 52-week high, low, average close, and volatility score for custom metric."""
    cache_key = f"{symbol}_summary"
    if cache_key in cache:
        return cache[cache_key]
        
    loop = asyncio.get_event_loop()
    try:
        hist = await loop.run_in_executor(executor, fetch_yfinance_data, symbol, "1y")
        
        high_52 = float(hist['high'].max())
        low_52 = float(hist['low'].min())
        avg_close = float(hist['close'].mean())
        
        # Filter out Nones for std calculation
        daily_returns = [r for r in hist['daily_return'].dropna().tolist() if r is not None]
        volatility = float(np.std(daily_returns) * np.sqrt(252) * 100) if daily_returns else 0.0
        
        summary = {
            "symbol": symbol.upper(),
            "high_52_week": float(f"{high_52:.2f}"),
            "low_52_week": float(f"{low_52:.2f}"),
            "average_close": float(f"{avg_close:.2f}"),
            "volatility_percentage": float(f"{volatility:.2f}")
        }
        cache[cache_key] = summary
        return summary
    except Exception as e:
        raise HTTPException(status_code=404, detail=str(e))

@app.get("/api/compare", tags=["Insights"])
async def compare_stocks(symbol1: str, symbol2: str, period: str = "1y"):
    loop = asyncio.get_event_loop()
    try:
        hist1 = await loop.run_in_executor(executor, fetch_yfinance_data, symbol1, period)
        hist2 = await loop.run_in_executor(executor, fetch_yfinance_data, symbol2, period)
        
        merged = pd.merge(hist1[['date', 'close']], hist2[['date', 'close']], on='date', how='inner', suffixes=(f'_{symbol1}', f'_{symbol2}'))
        
        if merged.empty:
             raise Exception("No overlapping dates found")
             
        col1 = f'close_{symbol1}'
        col2 = f'close_{symbol2}'
        correlation = round(merged[col1].corr(merged[col2]), 4)
        
        return {
            "data": merged.to_dict(orient="records"),
            "correlation": correlation
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error comparing stocks: {str(e)}")

@app.get("/api/predict/{symbol}", tags=["AI/ML"])
async def predict_price(symbol: str):
    loop = asyncio.get_event_loop()
    try:
        hist = await loop.run_in_executor(executor, fetch_yfinance_data, symbol, "3mo")
        df = hist.copy()
        df['day_index'] = np.arange(len(df))
        
        X = df[['day_index']]
        y = df['close'].astype(float)
        
        model = LinearRegression()
        model.fit(X, y)
        
        future_X = np.arange(len(df), len(df) + 7).reshape(-1, 1)
        future_predictions = model.predict(future_X)
        
        last_date = pd.to_datetime(df['date'].iloc[-1])
        future_dates = [(last_date + pd.Timedelta(days=i)).strftime('%Y-%m-%d') for i in range(1, 8)]
        
        predictions = [{"date": d, "predicted_close": float(f"{p:.2f}")} for d, p in zip(future_dates, future_predictions)]
        confidence = round(model.score(X, y) * 100, 2)
        
        return {
            "symbol": symbol.upper(),
            "predictions": predictions,
            "confidence_percentage": confidence
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
