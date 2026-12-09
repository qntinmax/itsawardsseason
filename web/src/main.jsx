import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { publicPath } from "./api.js";
import { App } from "./App.jsx";
import "./styles.css";

document.documentElement.style.setProperty("--laurel", `url("${publicPath("laurel.png")}")`);

const basename = import.meta.env.BASE_URL.replace(/\/$/, "");

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
