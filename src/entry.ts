import { mountVersionWatermark } from "./ui/version-watermark";
async function start() {
  const path = location.pathname.replace(/\/$/, "") || "/";
  if (
    path === "/party" ||
    path.startsWith("/party/") ||
    path === "/play/2d" ||
    path === "/play/3d"
  )
    mountVersionWatermark();
  if (path === "/party" || path.startsWith("/party/")) {
    await import("./online/party");
    return;
  }
  if (path === "/play/2d" || path === "/play/3d") {
    const { state } = await import("./core/state");
    state.view = path.endsWith("2d") ? "court" : "firstPerson";
    await import("./main");
    const home = document.createElement("a");
    home.href = "/";
    home.className = "return-lobby";
    home.textContent = "Lobby";
    document.querySelector(".utility")?.prepend(home);
  } else {
    await import("./ui/lobby");
  }
}
void start().catch((error) => {
  console.error(error);
  document.querySelector("#app")!.textContent =
    "Unable to load IsoPong. Please reload to try again.";
});
export {};
