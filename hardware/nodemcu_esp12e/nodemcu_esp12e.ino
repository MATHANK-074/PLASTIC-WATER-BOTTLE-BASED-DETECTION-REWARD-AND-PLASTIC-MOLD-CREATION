/*
 * EcoLoop — NodeMCU v3 (ESP-12E / ESP8266) Single-Gate Controller
 * Hardware: 1 Servo Motor (D1) + 1 IR Sensor (D5)
 * USB-to-Serial Chip: CH340C
 * Baud Rate: 9600 bps
 *
 * Board in Arduino IDE:
 *   Tools -> Board -> ESP8266 Boards -> NodeMCU 1.0 (ESP-12E Module)
 *   Tools -> Upload Speed -> 115200 (Serial Monitor -> 9600 baud)
 */

#include <ESP8266WiFi.h>
#include <ESP8266WebServer.h>
#include <Servo.h>

// 1. Wi-Fi Credentials (replace with your local 2.4 GHz Wi-Fi)
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// 2. NodeMCU v3 (ESP-12E) Pin Mapping
const int GATE_SERVO_PIN = D1;  // GPIO5 - Servo signal wire
const int IR_SENSOR_PIN = D5;   // GPIO14 - IR sensor OUT pin (active LOW)

// Servo angles (adjust if needed for your physical gate)
const int GATE_CLOSED_ANGLE = 0;
const int GATE_OPEN_ANGLE = 90;
const unsigned long GATE_CLOSE_DELAY_MS = 1500;

Servo gateServo;
ESP8266WebServer server(80);

bool gateOpen = false;
bool autoCycleArmed = false;
bool lastIrState = false;
bool bottleAccepted = false;
bool pendingClose = false;
unsigned long closeScheduledAt = 0;

bool isIrObjectDetected() {
  // Most IR obstacle sensors output LOW when a bottle is detected
  return digitalRead(IR_SENSOR_PIN) == LOW;
}

void openGate() {
  pendingClose = false;
  gateServo.write(GATE_OPEN_ANGLE);
  gateOpen = true;
  Serial.println("[GATE] Opened (90 deg)");
}

void closeGate() {
  pendingClose = false;
  gateServo.write(GATE_CLOSED_ANGLE);
  gateOpen = false;
  Serial.println("[GATE] Closed (0 deg)");
}

void handleStatus() {
  String json = "{";
  json += "\"board\":\"NodeMCU v3 (ESP-12E)\",";
  json += "\"wifi_connected\":" + String(WiFi.status() == WL_CONNECTED ? "true" : "false") + ",";
  json += "\"ip\":\"" + WiFi.localIP().toString() + "\",";
  json += "\"ir_object_detected\":" + String(isIrObjectDetected() ? "true" : "false") + ",";
  json += "\"gate_open\":" + String(gateOpen ? "true" : "false") + ",";
  json += "\"auto_cycle_armed\":" + String(autoCycleArmed ? "true" : "false") + ",";
  json += "\"bottle_accepted\":" + String(bottleAccepted ? "true" : "false");
  json += "}";
  server.send(200, "application/json", json);
}

void connectToWiFi() {
  Serial.print("Connecting to Wi-Fi: ");
  Serial.println(WIFI_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.setSleepMode(WIFI_NONE_SLEEP);  // Keep Wi-Fi responsive for HTTP polling
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 40) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("Wi-Fi connected!");
    Serial.print("NodeMCU IP Address: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("Wi-Fi connection failed. Check SSID/password (2.4 GHz only).");
  }
}

void setup() {
  Serial.begin(9600);
  delay(200);
  Serial.println();
  Serial.println("=== EcoLoop Single-Gate NodeMCU v3 Booting (9600 bps) ===");

  pinMode(IR_SENSOR_PIN, INPUT);
  gateServo.attach(GATE_SERVO_PIN);
  closeGate();

  connectToWiFi();

  server.on("/status", HTTP_GET, handleStatus);
  server.on("/gate/open", HTTP_POST, []() {
    openGate();
    handleStatus();
  });
  server.on("/gate/close", HTTP_POST, []() {
    closeGate();
    autoCycleArmed = false;
    handleStatus();
  });
  server.on("/cycle/arm", HTTP_POST, []() {
    bottleAccepted = false;
    openGate();
    autoCycleArmed = true;
    Serial.println("[CYCLE] Armed: Gate open, waiting for IR sensor...");
    handleStatus();
  });

  server.begin();
  Serial.println("HTTP server started on port 80.");
  Serial.println("Serial commands: OPEN_GATE, CLOSE_GATE, ARM_CYCLE, STATUS");
}

void loop() {
  server.handleClient();

  // Non-blocking auto-close timer so HTTP server stays responsive
  if (pendingClose && millis() - closeScheduledAt >= GATE_CLOSE_DELAY_MS) {
    closeGate();
    autoCycleArmed = false;
    Serial.println("[CYCLE] Bottle accepted and gate closed!");
  }

  bool irNow = isIrObjectDetected();
  if (irNow && !lastIrState) {
    Serial.println("[IR] Object detected!");
    if (autoCycleArmed && gateOpen && !pendingClose) {
      bottleAccepted = true;
      pendingClose = true;
      closeScheduledAt = millis();
      Serial.println("[CYCLE] Bottle detected by IR! Closing gate in 1.5s...");
    } else if (!gateOpen && !pendingClose) {
      // Standalone IR trigger: open gate, then close after 1.5s
      openGate();
      bottleAccepted = true;
      pendingClose = true;
      closeScheduledAt = millis();
    }
  }
  lastIrState = irNow;

  // Serial Monitor commands (9600 baud) for quick testing
  if (Serial.available()) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();

    if (cmd == "OPEN_GATE") {
      openGate();
    } else if (cmd == "CLOSE_GATE") {
      closeGate();
      autoCycleArmed = false;
    } else if (cmd == "ARM_CYCLE") {
      bottleAccepted = false;
      openGate();
      autoCycleArmed = true;
      Serial.println("[CYCLE] Armed: Gate open, waiting for IR sensor...");
    } else if (cmd == "STATUS") {
      Serial.print("IP=");
      Serial.print(WiFi.localIP());
      Serial.print(" | Gate=");
      Serial.print(gateOpen ? "OPEN" : "CLOSED");
      Serial.print(" | IR=");
      Serial.println(irNow ? "DETECTED" : "NONE");
    }
  }
}
