from pathlib import Path

import cv2
import numpy as np

from services.cv_processor import process_image_stub


def test_process_image_writes_processed_file_when_no_face_is_detected(tmp_path: Path) -> None:
    input_path = tmp_path / "plain.jpg"
    image = np.full((24, 24, 3), 255, dtype=np.uint8)
    cv2.imwrite(str(input_path), image)

    output_filename = process_image_stub(str(input_path), str(tmp_path), "plain.jpg")

    assert output_filename == "processed_plain.jpg"
    assert (tmp_path / output_filename).exists()


def test_process_image_returns_none_for_unreadable_file(tmp_path: Path) -> None:
    missing_file = tmp_path / "missing.jpg"

    output_filename = process_image_stub(str(missing_file), str(tmp_path), "missing.jpg")

    assert output_filename is None
