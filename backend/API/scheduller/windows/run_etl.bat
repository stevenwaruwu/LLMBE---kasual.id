@echo off
REM Script ETL sekali jalan Windows

SET DB_NAME=inventory_local
SET DB_USER=postgres
SET DB_PASSWORD=postgres
SET DB_HOST=localhost
SET DB_PORT=5432

REM Jalankan ETL
python etl.py

pause
