"""
Run this script ONCE to add break columns to the attendance table.
Place it in HRMv3/backend/ and run:
    python add_break_columns.py
"""
import sqlite3
import os

db_path = os.path.join(os.path.dirname(__file__), 'instance', 'hrm.db')

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# Check existing columns
cursor.execute("PRAGMA table_info(attendance)")
columns = [row[1] for row in cursor.fetchall()]
print("Existing columns:", columns)

added = []
if 'break_start' not in columns:
    cursor.execute("ALTER TABLE attendance ADD COLUMN break_start TIME")
    added.append('break_start')

if 'break_end' not in columns:
    cursor.execute("ALTER TABLE attendance ADD COLUMN break_end TIME")
    added.append('break_end')

if 'break_duration_minutes' not in columns:
    cursor.execute("ALTER TABLE attendance ADD COLUMN break_duration_minutes INTEGER DEFAULT 0")
    added.append('break_duration_minutes')

conn.commit()
conn.close()

if added:
    print(f"✅ Added columns: {', '.join(added)}")
else:
    print("✅ All break columns already exist — nothing to do.")