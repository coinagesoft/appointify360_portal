"use client";

import { useEffect } from "react";

export default function ApiDocsPage() {
  useEffect(() => {
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = "https://unpkg.com/swagger-ui-dist@5/swagger-ui.css";
    document.head.appendChild(stylesheet);

    const script = document.createElement("script");
    script.src = "https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js";
    script.onload = () => {
      const swagger = (window as Window & { SwaggerUIBundle?: (options: object) => unknown }).SwaggerUIBundle;
      swagger?.({ url: "/openapi.json", dom_id: "#swagger-ui", withCredentials: true, persistAuthorization: true });
    };
    document.body.appendChild(script);

    return () => {
      stylesheet.remove();
      script.remove();
      document.getElementById("swagger-ui")?.replaceChildren();
    };
  }, []);

  return <main style={{ minHeight: "100vh", background: "#fafafa" }}><div id="swagger-ui" /></main>;
}
