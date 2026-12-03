import "./version-watermark.css";
import { APP_VERSION, BUILD_REVISION } from "../core/version";

export function mountVersionWatermark() {
  if (document.querySelector(".game-version-watermark")) return;
  const mark = document.createElement("div");
  mark.className = "game-version-watermark";
  mark.textContent = `v${APP_VERSION} · ${BUILD_REVISION}`;
  mark.setAttribute(
    "aria-label",
    `Game version ${APP_VERSION}, build ${BUILD_REVISION}`,
  );
  document.body.append(mark);
}
