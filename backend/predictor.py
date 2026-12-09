
# pickle is used to load the saved machine learning model.
import pickle

# Path helps us create a file path that works across operating systems.
from pathlib import Path

# pandas is used to organize input features into a DataFrame.
import pandas as pd


# Build the path to new.pkl, located in the same folder as this Python file.
MODEL_FILE = Path(__file__).parent / "new.pkl" / "new.pkl"


# Feature names must match the names and order used when training the model.
# These are the 13 input features required to make a prediction.
FEATURE_COLUMNS = [
    "age", "sex", "cp", "trestbps", "chol", "fbs", "restecg",
    "thalach", "exang", "oldpeak", "slope", "ca", "thal",
]


# Load the trained machine learning model from the pickle file.
def load_model():
    # Open the model file in binary-read mode.
    with open(MODEL_FILE, "rb") as file:
        # Deserialize the saved model and return it.
        return pickle.load(file)


# Predict the result using the loaded model and input values.
def predict(model, values):

    # Collect the input values in the exact order expected by the model.
    # The outer list represents one row of input data.
    row = [[values[name] for name in FEATURE_COLUMNS]]

    # Convert the input row into a pandas DataFrame.
    # Column names help the model identify each feature.
    table = pd.DataFrame(row, columns=FEATURE_COLUMNS)

    # Run the model's prediction method.
    # [0] selects the prediction for the first (and only) row.
    # int() converts the predicted result into a standard Python integer.
    return int(model.predict(table)[0])