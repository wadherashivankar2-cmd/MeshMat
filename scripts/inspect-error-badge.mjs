import { spawn } from "child_process";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function inspectErrorBadge() {
  const server = spawn("cmd.exe", ["/c", "npx", "next", "dev", "-p", "3000"], {
    cwd: "frontend",
    stdio: "pipe",
  });

  await sleep(4000);

  const chrome = spawn(
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    [
      "--headless=new",
      "--remote-debugging-port=9229",
      "--no-first-run",
      "--no-default-browser-check",
      "--user-data-dir=C:\\Users\\shiva\\AppData\\Local\\Temp\\chrome-err2-" + Date.now(),
      "--window-size=1920,1080",
    ],
    { stdio: "ignore" }
  );

  await sleep(2000);

  try {
    const listRes = await fetch("http://127.0.0.1:9229/json/list");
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

    await send("Page.navigate", { url: "http://localhost:3000" });
    await sleep(4000);

    // Click the "1 error" badge to open the overlay dialog!
    const clickRes = await send("Runtime.evaluate", {
      expression: `(() => {
        const portal = document.querySelector('nextjs-portal');
        if (!portal || !portal.shadowRoot) return "No portal";
        const badge = portal.shadowRoot.querySelector('[data-nextjs-toast]');
        if (badge) {
          badge.click();
          return "Clicked badge";
        }
        return "Badge not found, children: " + portal.shadowRoot.innerHTML;
      })()`,
      returnByValue: true,
    });
    console.log("Badge click:", clickRes.result.value);

    await sleep(1500);

    // Now extract the full dialog message, title, file and line
    const detailsRes = await send("Runtime.evaluate", {
      expression: `(() => {
        const portal = document.querySelector('nextjs-portal');
        if (!portal || !portal.shadowRoot) return "No portal";
        const sr = portal.shadowRoot;
        
        const errorTitle = sr.querySelector('[data-nextjs-dialog-header]')?.textContent ||
                           sr.querySelector('h1, h2, h3')?.textContent || "";
        const errorDesc = sr.querySelector('[data-nextjs-dialog-body]')?.textContent ||
                          sr.querySelector('[data-nextjs-container-errors-pseudo-html]')?.textContent || "";
        const callStack = sr.querySelector('[data-nextjs-call-stack-frame]')?.textContent || "";
        
        return {
          title: errorTitle,
          description: errorDesc,
          callStack: callStack,
          fullText: sr.textContent
        };
      })()`,
      returnByValue: true,
    });

    console.log("Error Details:\n", JSON.stringify(detailsRes.result.value, null, 2));
    ws.close();
  } finally {
    server.kill("SIGKILL");
    chrome.kill("SIGKILL");
    spawn("taskkill", ["/F", "/IM", "chrome.exe", "/T"]);
    spawn("taskkill", ["/F", "/IM", "node.exe", "/T"]);
  }
}

inspectErrorBadge();
