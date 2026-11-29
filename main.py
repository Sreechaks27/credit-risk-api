
from fastapi import FastAPI
from pydantic import BaseModel
import joblib
import pandas as pd
import os
from urllib.request import urlretrieve

app = FastAPI(title="Credit Risk Prediction API")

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
    return {
        "message": "Credit Risk API is running successfully!"
    }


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
