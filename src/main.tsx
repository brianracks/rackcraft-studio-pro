import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Studio } from "@/components/rack/Studio";
import "./styles.css";

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("Missing #root element");

createRoot(rootEl).render(
  <StrictMode>
    <Studio />
  </StrictMode>,
);
