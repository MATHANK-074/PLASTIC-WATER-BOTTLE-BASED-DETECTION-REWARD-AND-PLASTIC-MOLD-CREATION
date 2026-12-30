# NodeMCU v3 (ESP-12E / ESP8266) Setup Guide — CH340C @ 9600 bps

## 1. Driver Installation (CH340C on Backside)
1. Plug the **NodeMCU v3 (ESP-12E)** into your Windows PC via USB.
2. Open **Device Manager → Ports (COM & LPT)** and check for `USB-SERIAL CH340 (COMx)`.
3. If it shows a yellow warning icon, install the **WCH CH340C / CH341SER** Windows driver and reconnect the board.

## 2. Arduino IDE Configuration
1. Open **File → Preferences → Additional Boards Manager URLs** and add:
   `https://arduino.esp8266.com/stable/package_esp8266com_index.json`
2. Open **Tools → Board → Boards Manager**, search **esp8266**, and install **esp8266 by ESP8266 Community**.
3. Select:
   - **Board:** `NodeMCU 1.0 (ESP-12E Module)`
   - **Port:** `COMx` (your CH340C port)
   - **Upload Speed:** `115200` (or `9600` if needed)
   - **Serial Monitor Baud Rate:** **`9600`**

## 3. Pin Connections (NodeMCU v3 ESP-12E)
- **First Gate Servo Signal:** `D1` (`GPIO5`)
- **Second Gate Servo Signal:** `D2` (`GPIO4`)
- **IR Sensor OUT:** `D5` (`GPIO14`)
- **Power:** Use external `5V` supply for servos (share `GND` with NodeMCU `GND`).

## 4. Wi-Fi Note
- **ESP-12E (ESP8266) supports 2.4 GHz Wi-Fi only** (it will not connect to 5 GHz-only networks).
- Edit `WIFI_SSID` and `WIFI_PASSWORD` in `nodemcu_esp12e.ino`, upload, and open **Serial Monitor at 9600 baud** to see the assigned IP address.
