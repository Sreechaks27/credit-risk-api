from fastapi import FastAPI
import joblib
import pandas as pd

app = FastAPI(title="Credit Risk Prediction API")

# Load the saved model bundle
model = joblib.load("credit_risk_model.pkl")

model = bundle["model"]
preprocessor = bundle["preprocessor"]
feature_columns = bundle["feature_columns"]
threshold = bundle["optimal_threshold"]


@app.get("/")
def home():
    return {"message": "Credit Risk API is running successfully!"}


@app.post("/predict")
def predict(data: dict):

    df = pd.DataFrame([data])

    # Arrange columns in the order used during training
    df = df[feature_columns]

    # Preprocess the input
    processed_data = preprocessor.transform(df)

    # Predict default probability
    probability = model.predict_proba(processed_data)[0][1]

    # Apply threshold
    prediction = int(probability >= threshold)

    risk = "High Risk" if prediction == 1 else "Low Risk"

    return {
        "default_probability": round(float(probability), 4),
        "prediction": prediction,
        "risk_status": risk
    }
