import { spawn } from "child_process";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function captureError() {
  const server = spawn("cmd.exe", ["/c", "npx", "next", "dev", "-p", "3000"], {
    cwd: "frontend",
    stdio: "pipe",
  });

  server.stdout.on("data", (data) => {
    const str = data.toString();
    if (str.includes("Error") || str.includes("Warning") || str.includes("hydrat")) {
      console.log("[SERVER LOG]:", str);
    }
  });

  server.stderr.on("data", (data) => {
    console.log("[SERVER ERR]:", data.toString());
  });

  await sleep(4000);

  const chrome = spawn(
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    [
      "--headless=new",
      "--remote-debugging-port=9228",
      "--no-first-run",
      "--no-default-browser-check",
      "--user-data-dir=C:\\Users\\shiva\\AppData\\Local\\Temp\\chrome-err-" + Date.now(),
      "--window-size=1920,1080",
    ],
    { stdio: "ignore" }
  );

  await sleep(2000);

  try {
    const listRes = await fetch("http://127.0.0.1:9228/json/list");
    const targets = await listRes.json();
    let wsUrl = targets[0]?.webSocketDebuggerUrl;

    const ws = new WebSocket(wsUrl);
    await new Promise((r) => (ws.onopen = r));

    let msgId = 1;
    function send(method, params = {}) {
      return new Promise((res, rej) => {
        const id = msgId++;
        const handler = (e) => {
          const d = JSON.parse(e.data);
          if (d.id === id) {
            ws.removeEventListener("message", handler);
            if (d.error) rej(d.error);
            else res(d.result);
          }
        };
        ws.addEventListener("message", handler);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    await send("Page.enable");
    await send("Runtime.enable");

    // Set localStorage first so mismatch happens
    await send("Page.navigate", { url: "http://localhost:3000" });
    await sleep(3000);

    await send("Runtime.evaluate", {
      expression: `localStorage.setItem('meshmat_sidebar_collapsed', 'true')`,
    });

    // Hard reload
    await send("Page.reload", { ignoreCache: true });
    await sleep(4000);

    // Read error overlay from DOM
    const overlayRes = await send("Runtime.evaluate", {
      expression: `(() => {
        // Next.js error overlay shadow root or portal
        const nextPortal = document.querySelector('nextjs-portal');
        let overlayText = "";
        if (nextPortal && nextPortal.shadowRoot) {
          overlayText = nextPortal.shadowRoot.textContent || "";
        }
        
        // Also check any dialog or error toast
        const dialog = document.querySelector('[data-nextjs-dialog-overlay]');
        const toast = document.querySelector('[data-nextjs-toast]');
        
        return {
          hasPortal: Boolean(nextPortal),
          portalText: overlayText,
          dialog: dialog ? dialog.textContent : null,
          toast: toast ? toast.textContent : null,
          bodyText: document.body.innerText.slice(0, 500)
        };
      })()`,
      returnByValue: true,
    });

    console.log("Overlay info:", JSON.stringify(overlayRes.result.value, null, 2));
    ws.close();
  } finally {
    server.kill("SIGKILL");
    chrome.kill("SIGKILL");
    spawn("taskkill", ["/F", "/IM", "chrome.exe", "/T"]);
    spawn("taskkill", ["/F", "/IM", "node.exe", "/T"]);
  }
}

captureError();
