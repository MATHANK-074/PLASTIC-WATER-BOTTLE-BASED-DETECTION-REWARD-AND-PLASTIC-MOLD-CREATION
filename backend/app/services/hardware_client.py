"""HTTP client for communicating with the NodeMCU v3 (ESP-12E) gate & IR controller."""

import json
import logging
from urllib import error, request

from app.config import settings

logger = logging.getLogger(__name__)


def _request_nodemcu(path: str, method: str = "GET") -> dict:
    """Send an HTTP request to the NodeMCU v3 controller and return normalized status."""
    base_url = settings.nodemcu_base_url
    if not base_url:
        return {
            "configured": False,
            "connected": False,
            "ir_object_detected": False,
            "gate_open": False,
            "auto_cycle_armed": False,
            "bottle_accepted": False,
            "message": "NODEMCU_BASE_URL is not configured in backend/.env.",
        }

    url = f"{base_url}{path}"
    attempts = 2 if method == "POST" else 1
    last_exc = None
    for _ in range(attempts):
        req = request.Request(url=url, method=method)
        if method == "POST":
            req.data = b""
        try:
            with request.urlopen(req, timeout=settings.nodemcu_timeout_seconds) as resp:
                raw = resp.read().decode("utf-8")
                data = json.loads(raw) if raw else {}
                return {
                    "configured": True,
                    "connected": bool(data.get("wifi_connected", True)),
                    "ip": data.get("ip"),
                    "ir_object_detected": bool(data.get("ir_object_detected", False)),
                    "gate_open": bool(
                        data.get("gate_open", data.get("first_gate_open", False))
                    ),
                    "auto_cycle_armed": bool(data.get("auto_cycle_armed", False)),
                    "bottle_accepted": bool(data.get("bottle_accepted", False)),
                    "message": "Connected to NodeMCU v3 hardware controller.",
                }
        except (error.URLError, error.HTTPError, TimeoutError, ValueError) as exc:
            last_exc = exc

    logger.warning("NodeMCU request failed (%s %s): %s", method, path, last_exc)
    return {
        "configured": True,
        "connected": False,
        "ir_object_detected": False,
        "gate_open": False,
        "auto_cycle_armed": False,
        "bottle_accepted": False,
        "message": "Unable to reach NodeMCU v3 hardware controller.",
    }


def get_hardware_status() -> dict:
    """Fetch live IR sensor and gate status from NodeMCU v3."""
    return _request_nodemcu("/status", method="GET")


def arm_gate_cycle() -> dict:
    """Open the servo gate and arm the IR sensor for bottle insertion."""
    return _request_nodemcu("/cycle/arm", method="POST")


def close_gate() -> dict:
    """Close the servo gate."""
    return _request_nodemcu("/gate/close", method="POST")
