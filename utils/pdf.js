// ================= HTML -> PDF (puppeteer) =================
// Uses puppeteer's light "headless shell" browser. --no-sandbox is needed on most Linux hosts (and some Windows setups).
// If the server cannot run the bundled browser, set PUPPETEER_EXECUTABLE_PATH to an installed Chrome / Chromium.
import puppeteer from "puppeteer";

const LAUNCH_TIMEOUT_MS = 30000;

/** Renders a full HTML document to an A4 PDF Buffer. Throws when no browser can be started. */
export async function htmlToPdf(html, { landscape = false } = {}) {
  const browser = await puppeteer.launch({
    headless: "shell",
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    timeout: LAUNCH_TIMEOUT_MS,
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    const pdf = await page.pdf({
      format: "A4",
      landscape,
      printBackground: true,
      margin: { top: "14mm", right: "12mm", bottom: "14mm", left: "12mm" },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
