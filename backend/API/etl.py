import psycopg2
from datetime import datetime

# DB connection
conn = psycopg2.connect(
    dbname="inventory_local",
    user="postgres",
    password="postgres",
    host="localhost"
)
cur = conn.cursor()

# Dummy data pull (ganti nanti dengan API atau CSV)
orders = [
    {"order_no": "ORD-001", "product_id": 1, "quantity": 50, "status": "pending"},
    {"order_no": "ORD-002", "product_id": 2, "quantity": 20, "status": "completed"},
]

stock = [
    {"material_sku_id": 1, "location": "Warehouse A", "quantity": 200},
    {"material_sku_id": 2, "location": "Warehouse B", "quantity": 150},
]

wip = [
    {"product_id": 1, "stage": "cutting", "quantity": 30},
    {"product_id": 2, "stage": "sewing", "quantity": 10},
]

# Insert orders
for o in orders:
    cur.execute("""
        INSERT INTO orders (order_no, product_id, quantity, status, created_at, updated_at)
        VALUES (%s, %s, %s, %s, %s, %s)
        ON CONFLICT (order_no) DO UPDATE 
        SET quantity = EXCLUDED.quantity,
            status = EXCLUDED.status,
            updated_at = EXCLUDED.updated_at
    """, (o['order_no'], o['product_id'], o['quantity'], o['status'], datetime.now(), datetime.now()))

# Insert stock
for s in stock:
    cur.execute("""
        INSERT INTO stock (material_sku_id, location, quantity, updated_at)
        VALUES (%s, %s, %s, %s)
        ON CONFLICT (material_sku_id, location) DO UPDATE
        SET quantity = EXCLUDED.quantity,
            updated_at = EXCLUDED.updated_at
    """, (s['material_sku_id'], s['location'], s['quantity'], datetime.now()))

# Insert WIP
for w in wip:
    cur.execute("""
        INSERT INTO wip (product_id, stage, quantity, updated_at)
        VALUES (%s, %s, %s, %s)
        ON CONFLICT (product_id, stage) DO UPDATE
        SET quantity = EXCLUDED.quantity,
            updated_at = EXCLUDED.updated_at
    """, (w['product_id'], w['stage'], w['quantity'], datetime.now()))

conn.commit()
cur.close()
conn.close()
print("Data ETL completed ✅")
