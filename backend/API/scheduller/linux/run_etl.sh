#!/bin/bash
# Script ETL sekali jalan Linux
# Pastikan chmod +x run_etl.sh

# Set DB config langsung di script
export DB_NAME="inventory_local"
export DB_USER="postgres"
export DB_PASSWORD="postgres"
export DB_HOST="localhost"
export DB_PORT="5432"

# Jalankan ETL
python3 ../../etl.py
