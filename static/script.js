
// ===== 1. SETTINGS =====

// Existing FastAPI endpoint
const API_URL = "/predict";

// Existing threshold from the notebook
const THRESHOLD = 0.42;

// The 9 features used by the trained model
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


// ===== 2. SAMPLE CUSTOMERS =====

const SAMPLES = {

  // Customer ID 1 – actually defaulted
  risky: {
    LIMIT_BAL: 20000,
    AGE: 24,
    MONTHLY_INCOME: 3300,
    CASH_ADVANCE_6M: 0,
    EXISTING_EMI: 0,
    avg_pay_delay: -0.33,
    avg_bill_amt: 1284,
    avg_pay_amt: 114.83,
    NUM_CREDIT_ACCOUNTS: 1
  },

  // Customer ID 3 – did not default
  safe: {
    LIMIT_BAL: 90000,
    AGE: 34,
    MONTHLY_INCOME: 8700,
    CASH_ADVANCE_6M: 0,
    EXISTING_EMI: 0,
    avg_pay_delay: 0,
    avg_bill_amt: 16942.17,
    avg_pay_amt: 1836.33,
    NUM_CREDIT_ACCOUNTS: 3
  }

};


// ===== 3. FILL SAMPLE CUSTOMER =====

function fillSample(type) {

  const sample = SAMPLES[type];

  FEATURES.forEach(function(name) {
    document.getElementById(name).value = sample[name];
  });

}


// ===== 4. READ CUSTOMER DETAILS =====

function getFormData() {

  const data = {};

  FEATURES.forEach(function(name) {
    data[name] = Number(document.getElementById(name).value);
  });

  return data;

}


// ===== 5. SEND DATA TO FASTAPI =====

async function getPrediction(data) {

  const response = await fetch(API_URL, {

    method: "POST",

    headers: {
      "Content-Type": "application/json"
    },

    body: JSON.stringify(data)

  });

  if (!response.ok) {
    throw new Error("Server returned status " + response.status);
  }

  return response.json();

}


// ===== 6. SUGGEST TEAM ACTION =====

function getTeamAction(isHighPriority) {

  if (isHighPriority) {

    return "Prioritise this account for team review. Examine the customer's payment history, contact the customer to understand possible repayment difficulties, and explore suitable repayment assistance options where appropriate.";

  }

  return "Keep this account under routine monitoring. Continue reviewing payment behaviour and provide repayment guidance if the customer reports financial difficulties.";

}


// ===== 7. DISPLAY CUSTOMER RISK ASSESSMENT =====

function showResult(result) {

  // Read probability returned by FastAPI
  let probability =
    result.default_probability ??
    result.probability ??
    result.risk_probability ??
    result.prob;

  if (probability === undefined ||
      !Number.isFinite(Number(probability)) ||
      Number(probability) < 0 ||
      Number(probability) > 1) {

    throw new Error("Invalid probability received from the API.");

  }

  probability = Number(probability);

  // Use the model's prediction and existing threshold
  let isHighPriority;

  if (result.prediction !== undefined) {

    isHighPriority = Number(result.prediction) === 1;

  } else {

    isHighPriority = probability >= THRESHOLD;

  }

  const box = document.getElementById("resultBox");

  // Change result colour
  box.className =
    "result-box " +
    (isHighPriority ? "high-risk" : "low-risk");

  // Change result heading
  document.getElementById("resultLabel").textContent =

    isHighPriority
      ? "HIGH PRIORITY – Requires Team Attention"
      : "LOW PRIORITY – Routine Monitoring";


  // Display probability
  const percent = (probability * 100).toFixed(1);

  document.getElementById("resultProb").textContent =
    "Estimated Probability of Default: " + percent + "%";

  // Update probability bar
  document.getElementById("barFill").style.width =
    percent + "%";


  // Display suggested team action
  document.getElementById("teamActionText").textContent =
    getTeamAction(isHighPriority);


  // Display result section
  document.getElementById("resultCard").classList.remove("hidden");

}


// ===== 8. DISPLAY ERRORS =====

function showError(message) {

  document.getElementById("resultBox").className =
    "result-box error";

  document.getElementById("resultLabel").textContent =
    "Account Assessment Could Not Be Completed";

  document.getElementById("resultProb").textContent =
    message;

  document.getElementById("barFill").style.width = "0%";

  document.getElementById("teamActionText").textContent =
    "Please verify the customer details and try again.";

  document.getElementById("resultCard").classList.remove("hidden");

}


// ===== 9. HANDLE FORM SUBMISSION =====

document.getElementById("predictForm").addEventListener(
  "submit",
  async function(event) {

    event.preventDefault();

    const button = document.getElementById("predictBtn");

    button.disabled = true;

    button.textContent = "Assessing Customer Account...";

    try {

      const data = getFormData();

      const result = await getPrediction(data);

      console.log("API response:", result);

      showResult(result);

    } catch(error) {

      showError(error.message);

    } finally {

      button.disabled = false;

      button.textContent =
        "Assess Account & Prioritise Follow-up";

    }

  }
);
