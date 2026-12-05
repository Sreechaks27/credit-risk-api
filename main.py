
from pathlib import Path
from urllib.parse import urlparse, unquote
from urllib.request import urlretrieve
import os
import sys

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import joblib
import pandas as pd
import sklearn
import numpy
import scipy
import mysql.connector

# Import database functions
from database import get_connection, create_table


app = FastAPI(title="Credit Risk Prediction API")


# Frontend files
BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

app.mount(
    "/static",
    StaticFiles(directory=str(STATIC_DIR)),
    name="static"
)


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://127.0.0.1:5501",
        "http://localhost:5501"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Download model from Hugging Face
MODEL_URL = "https://huggingface.co/Sreechaks/Credit-risk-model/resolve/main/credit_risk_model.pkl"
MODEL_PATH = BASE_DIR / "credit_risk_model.pkl"

urlretrieve(MODEL_URL, MODEL_PATH)


# Load trained model bundle
bundle = joblib.load(MODEL_PATH)

model = bundle["model"]
preprocessor = bundle["preprocessor"]
feature_columns = bundle["feature_columns"]
threshold = bundle["optimal_threshold"]


# Deployment check
print("========== DEPLOYMENT CHECK ==========")
print("Python:", sys.version)
print("Scikit-learn:", sklearn.__version__)
print("NumPy:", numpy.__version__)
print("SciPy:", scipy.__version__)
print("Pandas:", pd.__version__)
print("Joblib:", joblib.__version__)
print("Model classes:", model.classes_)
print("======================================")


# Customer input fields
class CustomerData(BaseModel):
    LIMIT_BAL: float
    AGE: int
    MONTHLY_INCOME: float
    CASH_ADVANCE_6M: float
    EXISTING_EMI: float
    avg_pay_delay: float
    avg_bill_amt: float
    avg_pay_amt: float
    NUM_CREDIT_ACCOUNTS: int


# Create MySQL table when application starts
@app.on_event("startup")
def startup_event():
    try:
        create_table()
        print("MySQL table is ready!")
    except Exception as e:
        print("MySQL table initialization failed:", e)


# Homepage
@app.get("/")
def home():
    return FileResponse(str(STATIC_DIR / "index.html"))


# Prediction endpoint
@app.post("/predict")
def predict(data: CustomerData):

    # Prepare input data
    df = pd.DataFrame([data.model_dump()])
    df = df[feature_columns]

    # Preprocess input
    processed_data = preprocessor.transform(df)

    # Predict default probability
    probability = model.predict_proba(processed_data)[0][1]

    # Apply saved threshold
    prediction = int(probability >= threshold)

    risk = "High Risk" if prediction == 1 else "Low Risk"

    # Save assessment to MySQL
    connection = None
    cursor = None

    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute("""
            INSERT INTO customer_predictions (
                LIMIT_BAL,
                AGE,
                MONTHLY_INCOME,
                CASH_ADVANCE_6M,
                EXISTING_EMI,
                avg_pay_delay,
                avg_bill_amt,
                avg_pay_amt,
                NUM_CREDIT_ACCOUNTS,
                default_probability,
                prediction,
                risk_status
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (
            data.LIMIT_BAL,
            data.AGE,
            data.MONTHLY_INCOME,
            data.CASH_ADVANCE_6M,
            data.EXISTING_EMI,
            data.avg_pay_delay,
            data.avg_bill_amt,
            data.avg_pay_amt,
            data.NUM_CREDIT_ACCOUNTS,
            float(probability),
            prediction,
            risk
        ))

        connection.commit()
        database_status = "Assessment saved successfully"

    except Exception as e:
        print("MySQL save failed:", e)
        database_status = "Assessment generated, but database saving failed"

    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()

    # API response
    return {
        "default_probability": round(float(probability), 4),
        "prediction": prediction,
        "risk_status": risk,
        "threshold_used": float(threshold),
        "database_status": database_status
    }
