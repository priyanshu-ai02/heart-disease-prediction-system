
# Libraries
from pydantic import BaseModel, Field, ConfigDict
from typing import Any
from datetime import datetime


# ============================================================
# Prediction Input Schema
# ============================================================
# Defines the input features required by the heart prediction model.
# Field() validates the values provided by the user.
# The allowed ranges are sensible assumptions and should be
# verified against the dataset used to train the ML model.

class PredictionInput(BaseModel):

    # Reject fields that are not defined in this schema.
    model_config = ConfigDict(extra="forbid")

    # Basic patient information
    age: int = Field(ge=18, le=100)
    sex: int = Field(ge=0, le=1)

    # Chest pain type (encoded category)
    cp: int = Field(ge=0, le=3)

    # Resting blood pressure (mm Hg)
    trestbps: int = Field(ge=50, le=250)

    # Serum cholesterol (mg/dL)
    chol: int = Field(ge=100, le=700)

    # Fasting blood sugar indicator (encoded as 0 or 1)
    fbs: int = Field(ge=0, le=1)

    # Resting electrocardiographic results
    restecg: int = Field(ge=0, le=2)

    # Maximum heart rate achieved
    thalach: int = Field(ge=50, le=250)

    # Exercise-induced angina (encoded as 0 or 1)
    # Verify the feature name against the trained model.
    exang: int = Field(ge=0, le=1)

    # ST depression induced by exercise relative to rest
    oldpeak: float = Field(ge=0, le=1)

    # Slope of the peak exercise ST segment
    slope: int = Field(ge=0, le=2)

    # Number of major vessels (0–4), according to the dataset
    ca: int = Field(ge=0, le=4)

    # Thalassemia-related encoded category
    thal: int = Field(ge=0, le=3)


# ============================================================
# Prediction Output Schema
# ============================================================
# Defines the response returned after a prediction is generated.
# FastAPI can use this schema to validate and document the response.

class Prediction_Out(BaseModel):

    # Unique identifier assigned to this prediction record
    id: int

    # Date and time when the prediction was created
    created_at: datetime

    # Input features submitted for the prediction
    # Dictionary keys are strings; values may have different types.
    input_data: dict[str, Any]

    # Numerical prediction returned by the ML model (e.g., 0 or 1)
    result: int

    # Human-readable label corresponding to the model prediction
    result_label: str


# ============================================================
# Prediction Statistics Output Schema
# ============================================================
# Defines the summary statistics returned by the statistics endpoint.

class Stats_out(BaseModel):

    # Total number of prediction records
    total_predictions: int

    # Number of predictions classified in the high-risk category
    high_risk_count: int

    # Number of predictions classified in the low-risk category
    low_risk_count: int
