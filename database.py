
import os
from urllib.parse import urlparse, unquote

import mysql.connector


def get_connection():
    database_url = os.getenv("MYSQL_PUBLIC_URL")

    if not database_url:
        raise RuntimeError("MYSQL_PUBLIC_URL environment variable is missing")

    parsed = urlparse(database_url)

    return mysql.connector.connect(
        host=parsed.hostname,
        port=parsed.port or 3306,
        user=unquote(parsed.username or ""),
        password=unquote(parsed.password or ""),
        database=parsed.path.lstrip("/"),
        ssl_disabled=False,
        connection_timeout=15
    )


def create_table():
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS customer_predictions (
                id INT AUTO_INCREMENT PRIMARY KEY,
                LIMIT_BAL FLOAT,
                AGE INT,
                MONTHLY_INCOME FLOAT,
                CASH_ADVANCE_6M FLOAT,
                EXISTING_EMI FLOAT,
                avg_pay_delay FLOAT,
                avg_bill_amt FLOAT,
                avg_pay_amt FLOAT,
                NUM_CREDIT_ACCOUNTS INT,
                default_probability FLOAT,
                prediction INT,
                risk_status VARCHAR(50),
                assessed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        connection.commit()
        print("MySQL table is ready!")

    finally:
        cursor.close()
        connection.close()


