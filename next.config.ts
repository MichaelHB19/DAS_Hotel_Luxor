import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    serverExternalPackages: ["pg"],
    // Imagen Docker mínima (ver Dockerfile).
    output: "standalone",
    // No generar AGENTS.md/CLAUDE.md automáticamente.
    agentRules: false,
};

export default nextConfig;
