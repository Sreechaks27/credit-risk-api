from pathlib import Path
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import joblib
import pandas as pd
import sklearn
import numpy
import scipy
import sys
import os
from urllib.request import urlretrieve

app = FastAPI(title="Credit Risk Prediction API")

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

app.mount(
    "/static",
    StaticFiles(directory=str(STATIC_DIR)),
    name="static"
)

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

MODEL_PATH = "credit_risk_model.pkl"

urlretrieve(MODEL_URL, MODEL_PATH)

# Load model bundle
bundle = joblib.load(MODEL_PATH)

model = bundle["model"]
preprocessor = bundle["preprocessor"]
feature_columns = bundle["feature_columns"]
threshold = bundle["optimal_threshold"]

print("========== DEPLOYMENT CHECK ==========")
print("Python:", sys.version)
print("Scikit-learn:", sklearn.__version__)
print("NumPy:", numpy.__version__)
print("SciPy:", scipy.__version__)
print("Pandas:", pd.__version__)
print("Joblib:", joblib.__version__)
print("Model classes:", model.classes_)
print("======================================")

# Nine user inputs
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

@app.get("/")
def home():
    return FileResponse(str(STATIC_DIR / "index.html"))


@app.post("/predict")
def predict(data: CustomerData):

    df = pd.DataFrame([data.model_dump()])

    # Arrange columns in training order
    df = df[feature_columns]

    # Preprocess input
    processed_data = preprocessor.transform(df)

    # Predict default probability
    probability = model.predict_proba(processed_data)[0][1]

    # Apply saved threshold
    prediction = int(probability >= threshold)

    risk = "High Risk" if prediction == 1 else "Low Risk"

    return {
        "default_probability": round(float(probability), 4),
        "prediction": prediction,
        "risk_status": risk,
        "threshold_used": float(threshold)
    }
