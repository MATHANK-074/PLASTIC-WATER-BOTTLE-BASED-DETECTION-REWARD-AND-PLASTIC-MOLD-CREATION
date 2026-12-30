"""YOLO11n bottle detector using COCO class ID 39 (generic bottle)."""

import time
import cv2
import numpy as np
from ultralytics import YOLO


class BottleDetector:
    """Loads a pretrained YOLO model once and runs in-memory bottle detection."""

    def __init__(
        self,
        model_path: str = "yolo11n.pt",
        target_class_id: int = 39,
        confidence_threshold: float = 0.10,
    ) -> None:
        self.model_path = model_path
        self.target_class_id = target_class_id
        self.confidence_threshold = confidence_threshold
        self._model: YOLO | None = None

    @property
    def is_initialized(self) -> bool:
        """Return True if the YOLO model has been loaded into memory."""
        return self._model is not None

    def load(self) -> None:
        """Load the YOLO model weights once at application startup."""
        if self._model is None:
            self._model = YOLO(self.model_path)

    def _reset_tracker(self) -> None:
        """Reset Ultralytics tracker state between independent video scans."""
        if self._model is not None and getattr(self._model, "predictor", None) is not None:
            self._model.predictor = None

    def detect_from_bytes(self, image_bytes: bytes) -> dict:
        """Decode image bytes with OpenCV and detect COCO bottle class (ID 39)."""
        if self._model is None:
            raise RuntimeError("Detector is not initialized.")

        if not image_bytes:
            raise ValueError("Uploaded image file is empty.")

        np_buffer = np.frombuffer(image_bytes, dtype=np.uint8)
        frame = cv2.imdecode(np_buffer, cv2.IMREAD_COLOR)
        if frame is None:
            raise ValueError("Invalid or unsupported image file.")

        results = self._model.predict(
            source=frame,
            conf=self.confidence_threshold,
            verbose=False,
        )

        detections: list[dict] = []
        all_predictions: list[dict] = []

        if results and results[0].boxes is not None:
            names = results[0].names or {}
            for box in results[0].boxes:
                coords = [round(float(v), 2) for v in box.xyxy[0].tolist()]
                conf = round(float(box.conf[0]), 4)
                cls_id = int(box.cls[0])
                cls_name = str(names.get(cls_id, str(cls_id)))

                all_predictions.append(
                    {
                        "class_id": cls_id,
                        "class_name": cls_name,
                        "confidence": conf,
                    }
                )

                if cls_id == self.target_class_id:
                    detections.append(
                        {
                            "bbox": {
                                "x1": coords[0],
                                "y1": coords[1],
                                "x2": coords[2],
                                "y2": coords[3],
                            },
                            "confidence": conf,
                            "class_name": cls_name,
                        }
                    )

        all_predictions.sort(key=lambda item: item["confidence"], reverse=True)
        detected = len(detections) > 0

        return {
            "detected": detected,
            "count": len(detections),
            "detections": detections,
            "diagnostic_top_predictions": all_predictions[:5],
            "message": (
                "Bottle detected (generic COCO bottle class)."
                if detected
                else "No bottle detected."
            ),
        }

    def detect_video_from_path(
        self, video_path: str, sample_interval_seconds: float = 0.5
    ) -> dict:
        """Sample frames from a video file and count unique tracked COCO bottles."""
        if self._model is None:
            raise RuntimeError("Detector is not initialized.")

        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            cap.release()
            raise ValueError("Invalid or unsupported video file.")

        self._reset_tracker()

        started_at = time.monotonic()
        frames_processed = 0
        unique_track_ids: set[int] = set()
        fallback_untracked_detected = False

        try:
            fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
            valid_fps = fps if 1.0 <= fps <= 120.0 else 30.0
            frame_step = max(1, int(round(valid_fps * sample_interval_seconds)))

            frame_index = 0
            last_sampled_msec: float | None = None
            interval_msec = sample_interval_seconds * 1000.0

            while True:
                ret, frame = cap.read()
                if not ret or frame is None:
                    break

                pos_msec = float(cap.get(cv2.CAP_PROP_POS_MSEC) or 0.0)
                if pos_msec > 0.0:
                    should_sample = (
                        last_sampled_msec is None
                        or (pos_msec - last_sampled_msec) >= interval_msec
                    )
                else:
                    should_sample = frame_index % frame_step == 0

                if should_sample:
                    if pos_msec > 0.0:
                        last_sampled_msec = pos_msec

                    results = self._model.track(
                        source=frame,
                        classes=[self.target_class_id],
                        conf=self.confidence_threshold,
                        persist=True,
                        verbose=False,
                    )
                    frames_processed += 1

                    if results and results[0].boxes is not None:
                        for box in results[0].boxes:
                            cls_id = int(box.cls[0])
                            if cls_id != self.target_class_id:
                                continue
                            if box.id is not None:
                                unique_track_ids.add(int(box.id[0]))
                            else:
                                fallback_untracked_detected = True

                frame_index += 1
        finally:
            cap.release()
            self._reset_tracker()

        if frames_processed == 0:
            raise ValueError("Invalid or empty video file (no readable frames).")

        scan_duration_seconds = round(time.monotonic() - started_at, 2)
        if unique_track_ids:
            session_bottle_count = len(unique_track_ids)
        elif fallback_untracked_detected:
            session_bottle_count = 1
        else:
            session_bottle_count = 0

        detected = session_bottle_count > 0
        if detected:
            noun = "bottle" if session_bottle_count == 1 else "bottles"
            message = (
                f"Detected {session_bottle_count} unique {noun} during scan "
                "(generic COCO bottle class)."
            )
        else:
            message = "No bottles detected during scan."

        return {
            "detected": detected,
            "session_bottle_count": session_bottle_count,
            "frames_processed": frames_processed,
            "scan_duration_seconds": scan_duration_seconds,
            "message": message,
        }
