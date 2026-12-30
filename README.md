# Plastic Water Bottle Detection, Reward & Plastic Mold Creation

An automated, localized plastic recycling machine (reverse vending machine). A camera detects plastic water bottles using YOLO, the user is rewarded (₹5 per bottle by default), and the bottle is processed through a NodeMCU-controlled mechanism. An admin portal tracks machines, collections, users and payments.

## Project Structure

| Folder | Description |
|---|---|
| `backend/` | FastAPI machine backend: YOLO detection, sessions, rewards, hardware client, admin sync (SQLite) |
| `frontend/` | React + Vite kiosk UI for the machine |
| `hardware/nodemcu_esp12e/` | NodeMCU ESP-12E firmware (Arduino) controlling the gate over Wi-Fi HTTP |
| `plastic-recycling-admin/` | EcoLoop admin portal (React + Vite frontend, FastAPI backend) |

## Features

- Bottle detection from images and video (Ultralytics YOLO, COCO class 39 = bottle)
- Session-based deposits with automatic reward calculation
- Hardware control: arm cycle, close gate, status
- Offline-tolerant sync of pending sessions to the admin portal
- Admin dashboard: KPIs, charts, machines, collections, users, payments
- RazorpayX payouts (test mode placeholders)

## Getting Started

### 1. Machine backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
pip install -r requirements.txt
copy .env.example .env        # then edit values
uvicorn app.main:app --reload --port 8000
```

### 2. Machine frontend
```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

### 3. Admin portal
```bash
cd plastic-recycling-admin/backend
pip install -r requirements.txt
copy .env.example .env
python bootstrap_admin.py
uvicorn app.main:app --reload --port 8001

# in another terminal
cd plastic-recycling-admin
npm install
npm run dev
```

### 4. Hardware
Flash `hardware/nodemcu_esp12e/nodemcu_esp12e.ino` to a NodeMCU v3 (ESP-12E), then set `NODEMCU_BASE_URL` in `backend/.env`. See the folder README for wiring.

## Configuration (`backend/.env`)

`REWARD_PER_BOTTLE_INR`, `YOLO_MODEL_PATH`, `MACHINE_ID`, `ADMIN_PORTAL_API_URL`, `ADMIN_PORTAL_API_KEY`, `NODEMCU_BASE_URL`, `RAZORPAYX_*`. Never commit real secrets.

## Main API Endpoints

`GET /api/health` · `POST /api/detect` · `POST /api/detect-video` · `POST /api/sessions/start` · `POST /api/sessions/deposit` · `POST /api/sessions` · `POST /api/sync-pending` · `GET /api/hardware/status` · `POST /api/hardware/cycle/arm` · `POST /api/hardware/gate/close`

## Tech Stack

Python, FastAPI, SQLAlchemy, Ultralytics YOLO, OpenCV, React, Vite, Arduino/ESP8266.
