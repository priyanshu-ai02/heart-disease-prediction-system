
# Database made using SQLite3.
# It saves every prediction so we can display prediction history.

# Import libraries required for database operations and data handling.
import sqlite3
import json
from datetime import datetime
from pathlib import Path


# Create the database file path.
# The database file will be stored next to this Python file.
DB_FILE = Path(__file__).parent / "heart_data.db"


# Establish a connection to the SQLite database.
def get_connection():
    conn = sqlite3.connect(DB_FILE)

    # Return database rows in dictionary-like format.
    # This allows us to access values using column names.
    conn.row_factory = sqlite3.Row

    return conn


# Create the predictions table if it does not already exist.
def create_table():
    conn = get_connection()

    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS predictions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                input_data TEXT NOT NULL,
                result INTEGER NOT NULL
            )
            """
        )

        # Save database changes.
        conn.commit()
    finally:
        # Always close the connection.
        conn.close()


# Convert a database row into a Python dictionary.
def row_to_dict(row):
    return {
        "id": row["id"],
        "created_at": row["created_at"],

        # Convert stored JSON text back into a Python dictionary.
        "input_data": json.loads(row["input_data"]),

        "result": row["result"],
    }


# Save a new prediction in the database.
def save_predictions(inputs, result):
    # Generate the current date and time as a string.
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    conn = get_connection()

    try:
        # Store input features as JSON text.
        cursor = conn.execute(
            """
            INSERT INTO predictions (created_at, input_data, result)
            VALUES (?, ?, ?)
            """,
            (now, json.dumps(inputs), result),
        )

        # Save the inserted record.
        conn.commit()

        # Get the automatically generated ID.
        new_id = cursor.lastrowid

        return new_id
    finally:
        conn.close()


# Retrieve one prediction using its ID.
def get_prediction(prediction_id):
    conn = get_connection()

    try:
        row = conn.execute(
            """
            SELECT id, created_at, input_data, result
            FROM predictions
            WHERE id = ?
            """,
            (prediction_id,),
        ).fetchone()

        # Return the record if found; otherwise return None.
        return row_to_dict(row) if row else None
    finally:
        conn.close()


# Retrieve all predictions, with the newest records first.
def get_all_predictions():
    conn = get_connection()

    try:
        rows = conn.execute(
            """
            SELECT id, created_at, input_data, result
            FROM predictions
            ORDER BY id DESC
            """
        ).fetchall()

        # Convert every database row into a dictionary.
        return [row_to_dict(row) for row in rows]
    finally:
        conn.close()


# Calculate statistics for the saved predictions.
def get_stats():
    """Return total, high-risk, and low-risk prediction counts."""
    conn = get_connection()

    try:
        row = conn.execute(
            """
            SELECT
                COUNT(*) AS total_predictions,
                COALESCE(
                    SUM(CASE WHEN result = 1 THEN 1 ELSE 0 END), 0
                ) AS high_risk_count,
                COALESCE(
                    SUM(CASE WHEN result = 0 THEN 1 ELSE 0 END), 0
                ) AS low_risk_count
            FROM predictions
            """
        ).fetchone()

        # Return field names expected by the Stats_out schema.
        return {
            "total_predictions": row["total_predictions"],
            "high_risk_count": row["high_risk_count"],
            "low_risk_count": row["low_risk_count"],
        }
    finally:
        conn.close()


# Delete one prediction using its ID.
def delete_prediction(prediction_id):
    conn = get_connection()

    try:
        cursor = conn.execute(
            "DELETE FROM predictions WHERE id = ?",
            (prediction_id,),
        )

        conn.commit()

        # True means a record was deleted.
        return cursor.rowcount > 0
    finally:
        conn.close()


# Delete every saved prediction.
def delete_all_predictions():
    conn = get_connection()

    try:
        cursor = conn.execute("DELETE FROM predictions")

        conn.commit()

        # Return the number of deleted records.
        return cursor.rowcount
    finally:
        conn.close()
