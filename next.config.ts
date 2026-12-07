import type { NextConfig } from "next";

/**
 * Cabeceras de seguridad que no dependen de cada pedido (la CSP con nonce se arma en src/proxy.ts).
 * HSTS NO se fija acá: solo tiene sentido sobre HTTPS y lo define la plataforma de despliegue (F07).
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // La cámara se usa solo en la puerta (misma origen). Sin micrófono, ubicación ni pagos del navegador.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  // Permite abrir el dev server desde un celular de la red local (ver README-LOCAL.md).
  allowedDevOrigins: ["127.0.0.1", "localhost", "*.local"],
  // La sección «Archivo» pasó a llamarse «Galería»: los enlaces viejos (redes, favoritos, buscadores) siguen funcionando.
  async redirects() {
    return [
      { source: "/archivo", destination: "/galeria", permanent: true },
      { source: "/produccion/:path*", destination: "/admin/:path*", permanent: true },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default config;
