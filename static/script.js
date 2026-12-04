// ===== 1. SETTINGS =====

const API_URL = "/predict";
const THRESHOLD = 0.42;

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


// ===== 3. LOAD SAMPLE CUSTOMER =====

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


// ===== 6. STAKEHOLDER FOLLOW-UP GUIDANCE =====

function getTeamAction(isDefault) {

  if (isDefault) {

    return "Priority review recommended. The recovery team should review this account, examine its payment history, understand any repayment difficulties, and determine whether customer follow-up or repayment assistance is appropriate.";

  }

  return "Routine account monitoring recommended. Continue reviewing payment behaviour and provide repayment guidance if the customer reports any financial difficulties.";

}


// ===== 7. DISPLAY CUSTOMER ASSESSMENT =====

function showResult(result) {

  let probability =
    result.default_probability ??
    result.probability ??
    result.risk_probability ??
    result.prob;

  if (probability === undefined || !Number.isFinite(Number(probability))) {
    throw new Error("The API did not return a valid default probability.");
  }

  probability = Number(probability);

  if (probability < 0 || probability > 1) {
    throw new Error("The API returned an invalid probability.");
  }

  let isDefault;

  if (result.prediction !== undefined) {
    isDefault = Number(result.prediction) === 1;
  } else {
    isDefault = probability >= THRESHOLD;
  }

  const box = document.getElementById("resultBox");

  box.className =
    "result-box " + (isDefault ? "high-risk" : "low-risk");

  document.getElementById("resultLabel").textContent =
    isDefault
      ? "⚠ HIGH RISK – Priority Review Recommended"
      : "✔ LOW RISK – Routine Monitoring";

  const percent = (probability * 100).toFixed(1);

  document.getElementById("resultProb").textContent =
    "Estimated probability of default: " + percent + "%";

  document.getElementById("barFill").style.width =
    percent + "%";

  document.getElementById("nextStep").textContent =
    getTeamAction(isDefault);

  document.getElementById("resultCard").classList.remove("hidden");

}


// ===== 8. DISPLAY ERRORS =====

function showError(message) {

  document.getElementById("resultBox").className =
    "result-box error";

  document.getElementById("resultLabel").textContent =
    "Assessment Could Not Be Completed";

  document.getElementById("resultProb").textContent =
    message;

  document.getElementById("barFill").style.width = "0%";

  document.getElementById("nextStep").textContent = "";

  document.getElementById("resultCard").classList.remove("hidden");

}


// ===== 9. HANDLE CUSTOMER ASSESSMENT =====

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
        "Assess Account & Prioritize Follow-up";

    }

  }
);