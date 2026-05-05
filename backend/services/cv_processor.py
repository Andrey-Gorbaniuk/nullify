import cv2
import mediapipe as mp
from pathlib import Path

# =========================
# MediaPipe Face Mesh setup
# =========================

mp_face_mesh = mp.solutions.face_mesh

face_mesh = mp_face_mesh.FaceMesh(
    static_image_mode=True,
    max_num_faces=10,
    refine_landmarks=True,
    min_detection_confidence=0.5
)

# Контуры глаз MediaPipe
LEFT_EYE_INDICES = [
    362, 382, 381, 380, 374, 373, 390, 249,
    263, 466, 388, 387, 386, 385, 384, 398
]

RIGHT_EYE_INDICES = [
    33, 7, 163, 144, 145, 153, 154, 155,
    133, 173, 157, 158, 159, 160, 161, 246
]

ALL_EYE_INDICES = LEFT_EYE_INDICES + RIGHT_EYE_INDICES


# =========================
# Core processing function
# =========================

def process_image_stub(input_path: str, output_folder: str, filename: str) -> str:

    input_path = Path(input_path)
    output_folder = Path(output_folder)
    output_folder.mkdir(parents=True, exist_ok=True)

    output_filename = f"processed_{filename}"
    output_path = output_folder / output_filename

    try:
        image = cv2.imread(str(input_path))
        if image is None:
            raise ValueError(f"Не удалось прочитать файл: {input_path}")

        height, width, _ = image.shape
        image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)

        results = face_mesh.process(image_rgb)

        if not results.multi_face_landmarks:
            cv2.imwrite(str(output_path), image)
            return output_filename

        for face_landmarks in results.multi_face_landmarks:
            xs, ys = [], []

            for idx in ALL_EYE_INDICES:
                lm = face_landmarks.landmark[idx]
                xs.append(int(lm.x * width))
                ys.append(int(lm.y * height))

            # Bounding box для обоих глаз
            padding_x = 25
            padding_y = 18

            x_min = max(min(xs) - padding_x, 0)
            x_max = min(max(xs) + padding_x, width)
            y_min = max(min(ys) - padding_y, 0)
            y_max = min(max(ys) + padding_y, height)

            # ЧЕРНЫЙ ПРЯМОУГОЛЬНИК
            image[y_min:y_max, x_min:x_max] = (0, 0, 0)

        cv2.imwrite(str(output_path), image)
        return output_filename

    except Exception as e:
        print(f"[cv_processor] Ошибка: {e}")
        return None
