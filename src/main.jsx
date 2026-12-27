import React from "react";
import { createRoot } from "react-dom/client";
import MementoApp from "./MementoApp.jsx";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <MementoApp />
  </React.StrictMode>
);
