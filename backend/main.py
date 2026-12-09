
import sqlite3
from contextlib import asynccontextmanager

from fastapi.middleware.cors import CORSMiddleware

from fastapi import FastAPI, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse

from . import database
from . import predictor
from .schemas import PredictionInput, Prediction_Out, Stats_out


# Maps the model's numeric prediction to a readable message.
# 0 = No heart risk detected, 1 = Heart risk detected.
Labels = {
    0: "No heart risk detected",
    1: "Heart risk detected"
}

# Shared application state.
# Stores the loaded ML model and any error that occurs while loading it.
state = {
    "model": None,
    "model_error": None
}


# Lifespan runs when the FastAPI application starts and shuts down.
@asynccontextmanager
async def lifespan(app: FastAPI):

    # Create the database table if it does not already exist.
    database.create_table()

    
    # Load the trained machine learning model when the app starts.
    try:
        state["model"] = predictor.load_model()
        state["model_error"] = None

        print("ML model loaded successfully.")

    except Exception as error:
        state["model"] = None
        state["model_error"] = f"{type(error).__name__}: {error}"

        print(f"ML model loading failed: {state['model_error']}")

    # Application runs while execution is paused here.
    yield


# Create the FastAPI application and configure its startup/shutdown lifecycle.
app = FastAPI(
    title="Educational Demo. Not a medical diagnosis.",
    lifespan=lifespan,
)
from fastapi.middleware.cors import CORSMiddleware


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:3000",
        "http://localhost:3000",
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "https://heart-disease-prediction-system-frontend.onrender.com",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Handles SQLite database errors in a consistent way.
# Returns HTTP 500 without exposing internal database details.
@app.exception_handler(sqlite3.Error)
async def database_error_handler(request: Request, error: sqlite3.Error):
    return JSONResponse(
        status_code=500,
        content={"detail": "A database error happened."}
    )


# Adds a human-readable result_label to a prediction record.
# The **record syntax copies the existing dictionary fields.
def with_label(record):
    return {
        **record,
        "result_label": Labels.get(
            record["result"],
            f"Class {record['result']}"
        )
    }


# Root endpoint: checks whether the API is running.
@app.get("/")
def home():
    return {
        "Message": "Heart Prediction API is running",
        "docs": "/docs"
    }


# Health endpoint: checks whether the ML model loaded successfully.
@app.get("/health")
def health():
    return {
        # Report "ok" if the model is ready; otherwise report "degraded".
        "status": "ok" if state["model"] is not None else "degraded",

        # Indicates whether prediction requests can use the loaded model.
        "model_ready": state["model"] is not None,

        # Contains the exception type if model loading failed.
        "model_error": state["model_error"]
    }


# Predict heart-disease risk using the submitted input values.
@app.post(
    "/predict",
    response_model=Prediction_Out,
    status_code=status.HTTP_201_CREATED
)
def make_prediction(body: PredictionInput):

    # Do not attempt a prediction if the model failed to load.
    if state["model"] is None:
        raise HTTPException(
            status_code=503,
            detail="The model is not loaded. Check new.pkl"
        )

    # Convert the validated Pydantic model into a Python dictionary.
    values = body.model_dump()

    # Pass the input features and loaded model to the prediction function.
    result = predictor.predict(state["model"], values)

    # Save the input and prediction result in the database.
    # The function returns the ID of the newly created record.
    new_id = database.save_predictions(values, result)

    # Fetch the saved record, add its readable label, and return it.
    return with_label(database.get_prediction(new_id))


# Retrieve all saved prediction records.
@app.get("/predictions", response_model=list[Prediction_Out])
def list_prediction():
    records = database.get_all_predictions()

    # Add a readable result_label to every record.
    return [with_label(record) for record in records]


# Retrieve overall prediction statistics.
@app.get("/stats", response_model=Stats_out)
def read_stats():
    return database.get_stats()


# Retrieve one prediction using its database ID.
@app.get("/predictions/{prediction_id}", response_model=Prediction_Out)
def read_prediction(prediction_id: int):

    # Search for the requested record in the database.
    record = database.get_prediction(prediction_id)

    # Return HTTP 404 if the ID does not exist.
    if record is None:
        raise HTTPException(
            status_code=404,
            detail="Prediction not found"
        )

    # Return the record with its human-readable result label.
    return with_label(record)


# Delete a single prediction using its database ID.
@app.delete(
    "/predictions/{prediction_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def remove_prediction(prediction_id: int):

    # Attempt to delete the requested record.
    if not database.delete_prediction(prediction_id):
        raise HTTPException(
            status_code=404,
            detail="Prediction not found"
        )

    # HTTP 204 means deletion succeeded and there is no response body.
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# Delete all saved prediction records.
@app.delete("/predictions")
def remove_all_predictions():

    # Delete every prediction and return the number deleted.
    return {
        "deleted": database.delete_all_predictions()
    }