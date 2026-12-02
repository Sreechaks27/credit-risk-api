// ===== 1. SETTINGS =====
// Address of our deployed FastAPI model.
// If the endpoint name in /docs is different (e.g. "/predict_default"), change it here.
const API_URL = "/predict";

// Threshold chosen in the notebook (flags the riskiest 15% of customers).
// Only used if the API returns a probability but no final label.
const THRESHOLD = 0.42;

// The 9 features the model was trained on, in the same order as the notebook.
const FEATURES = [
  "LIMIT_BAL",
  "AGE",
  "MONTHLY_INCOME",
  "CASH_ADVANCE_6M",
  "EXISTING_EMI",
  "avg_pay_delay",
  "avg_bill_amt",
  "avg_pay_amt",
  "NUM_CREDIT_ACCOUNTS"
];

// Two real customers taken from the dataset, for quick demos.
const SAMPLES = {
  // Customer ID 1 – actually defaulted
  risky: {
    LIMIT_BAL: 20000, AGE: 24, MONTHLY_INCOME: 3300, CASH_ADVANCE_6M: 0,
    EXISTING_EMI: 0, avg_pay_delay: -0.33, avg_bill_amt: 1284,
    avg_pay_amt: 114.83, NUM_CREDIT_ACCOUNTS: 1
  },
  // Customer ID 3 – did not default
  safe: {
    LIMIT_BAL: 90000, AGE: 34, MONTHLY_INCOME: 8700, CASH_ADVANCE_6M: 0,
    EXISTING_EMI: 0, avg_pay_delay: 0, avg_bill_amt: 16942.17,
    avg_pay_amt: 1836.33, NUM_CREDIT_ACCOUNTS: 3
  }
};


// ===== 2. FILL THE FORM WITH A SAMPLE =====
function fillSample(type) {
  const sample = SAMPLES[type];
  FEATURES.forEach(function (name) {
    document.getElementById(name).value = sample[name];
  });
}


// ===== 3. READ THE FORM INTO AN OBJECT =====
// Result looks like: { LIMIT_BAL: 20000, AGE: 24, ... }
function getFormData() {
  const data = {};
  FEATURES.forEach(function (name) {
    data[name] = Number(document.getElementById(name).value);
  });
  return data;
}


// ===== 4. SEND DATA TO THE API =====
async function getPrediction(data) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    throw new Error("Server returned status " + response.status);
  }
  return response.json();
}


// ===== 5. SHOW THE RESULT ON THE PAGE =====
function showResult(result) {
  // Different APIs name the probability differently, so we check common names.
  let probability =
    result.default_probability ??
    result.probability ??
    result.risk_probability ??
    result.prob;

  // Final label: use the API's prediction if it gives one, otherwise apply our threshold.
  let isDefault;
  if (result.prediction !== undefined) {
    isDefault = Number(result.prediction) === 1;
  } else {
    isDefault = probability >= THRESHOLD;
  }

  const box = document.getElementById("resultBox");
  box.className = "result-box " + (isDefault ? "high-risk" : "low-risk");

  document.getElementById("resultLabel").textContent =
    isDefault ? "⚠ HIGH RISK – Likely to Default" : "✔ LOW RISK – Not Likely to Default";

  if (probability !== undefined) {
    const percent = (probability * 100).toFixed(1);
    document.getElementById("resultProb").textContent =
      "Probability of default: " + percent + "%";
    document.getElementById("barFill").style.width = percent + "%";
  } else {
    document.getElementById("resultProb").textContent = "";
    document.getElementById("barFill").style.width = "0%";
  }

  document.getElementById("resultCard").classList.remove("hidden");
}

function showError(message) {
  document.getElementById("resultBox").className = "result-box error";
  document.getElementById("resultLabel").textContent = "Could not get a prediction";
  document.getElementById("resultProb").textContent = message;
  document.getElementById("barFill").style.width = "0%";
  document.getElementById("resultCard").classList.remove("hidden");
}


// ===== 6. WHEN THE USER CLICKS "PREDICT RISK" =====
document.getElementById("predictForm").addEventListener("submit", async function (event) {
  event.preventDefault();               // stop the page from reloading

  const button = document.getElementById("predictBtn");
  button.disabled = true;
  button.textContent = "Predicting... (first request can take ~30s)";

  try {
    const data = getFormData();
    const result = await getPrediction(data);
    console.log("API response:", result);   // helpful while testing
    showResult(result);
  } catch (error) {
    showError(error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Predict Risk";
  }
});