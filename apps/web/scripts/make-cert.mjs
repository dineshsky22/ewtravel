// Self-signed certificate for local HTTPS only. Browsers will show a warning.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";

if (!existsSync("certificates/cert.pem")) {
  mkdirSync("certificates", { recursive: true });
  execFileSync("openssl", [
    "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "365",
    "-keyout", "certificates/key.pem", "-out", "certificates/cert.pem",
    "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost,IP:127.0.0.1",
  ], { stdio: "inherit", env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
}
