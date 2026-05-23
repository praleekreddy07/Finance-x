from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import yfinance as yf
import pandas as pd
import numpy as np
from sklearn.linear_model import LinearRegression
import datetime

app = FastAPI(title="Finance Analysis API")

# Allow CORS for the frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/stock")
def get_stock_data(ticker: str = "AAPL", period: str = "1y"):
    """
    Fetch historical stock data and calculate Moving Averages.
    """
    try:
        stock = yf.Ticker(ticker)
        hist = stock.history(period=period)
        
        if hist.empty:
            raise HTTPException(status_code=404, detail="Ticker not found or no data available.")
        
        # Reset index to get Date as a column
        hist = hist.reset_index()
        # Convert Date to string
        hist['Date'] = hist['Date'].dt.strftime('%Y-%m-%d')
        
        # Calculate Simple Moving Averages
        hist['SMA_20'] = hist['Close'].rolling(window=20).mean()
        hist['SMA_50'] = hist['Close'].rolling(window=50).mean()
        
        # Drop NaN values for clean JSON output
        hist = hist.fillna(0)
        
        # Prepare the response payload
        dates = hist['Date'].tolist()
        prices = hist['Close'].tolist()
        sma20 = hist['SMA_20'].tolist()
        sma50 = hist['SMA_50'].tolist()
        volume = hist['Volume'].tolist()
        
        # Generate some basic analysis
        current_price = prices[-1]
        start_price = prices[0]
        percent_change = ((current_price - start_price) / start_price) * 100
        
        return {
            "ticker": ticker.upper(),
            "dates": dates,
            "prices": prices,
            "sma20": sma20,
            "sma50": sma50,
            "volume": volume,
            "analysis": {
                "current_price": round(current_price, 2),
                "start_price": round(start_price, 2),
                "percent_change": round(percent_change, 2),
                "trend": "Bullish" if percent_change > 0 else "Bearish"
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/predict")
def predict_stock(ticker: str = "AAPL", days: int = 30):
    """
    Predict future stock prices using a simple Linear Regression model.
    """
    try:
        stock = yf.Ticker(ticker)
        hist = stock.history(period="2y")
        
        if hist.empty:
            raise HTTPException(status_code=404, detail="Ticker not found or no data available.")
        
        hist = hist.reset_index()
        hist['Days'] = (hist['Date'] - hist['Date'].min()).dt.days
        
        # Prepare data for prediction
        X = hist[['Days']].values
        y = hist['Close'].values
        
        # Train simple linear regression
        model = LinearRegression()
        model.fit(X, y)
        
        # Predict future days
        last_day = hist['Days'].max()
        future_days = np.array([[last_day + i] for i in range(1, days + 1)])
        predictions = model.predict(future_days)
        
        # Prepare future dates
        last_date = hist['Date'].max()
        future_dates = [(last_date + datetime.timedelta(days=i)).strftime('%Y-%m-%d') for i in range(1, days + 1)]
        
        # Get historical data for the plot context
        context_dates = hist['Date'].dt.strftime('%Y-%m-%d').tolist()[-60:] # last 60 days
        context_prices = hist['Close'].tolist()[-60:]
        
        return {
            "ticker": ticker.upper(),
            "future_dates": future_dates,
            "predictions": [round(p, 2) for p in predictions],
            "context_dates": context_dates,
            "context_prices": context_prices
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
