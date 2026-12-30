import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./multi-agent-dashboard.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
