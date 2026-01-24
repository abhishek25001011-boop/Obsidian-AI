console.log("Aletheia Phishing Guard loaded");

async function scanPage(sendResponse) {
  const text = document.body.innerText.slice(0, 3000);
  const url = window.location.href;

  try {
    const res = await fetch("http://127.0.0.1:8000/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, url })
    });

    const data = await res.json();
    enforceBlocking(data);
    sendResponse(data);

  } catch (err) {
    sendResponse({ error: "Backend not reachable" });
  }
}

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.action === "scan") {
    scanPage(sendResponse);
    return true;
  }
});

function enforceBlocking(data) {
  if (document.getElementById("aletheia-overlay")) return;

  const hasPasswordField = !!document.querySelector('input[type="password"]');
  const brandImpersonation =
    data.reasons?.some(r => r.toLowerCase().includes("brand impersonation"));

  const shouldBlock =
    data.risk_level === "HIGH" ||
    (data.risk_level === "MEDIUM" && (hasPasswordField || brandImpersonation));

  if (!shouldBlock) return;

  const overlay = document.createElement("div");
  overlay.id = "aletheia-overlay";
  overlay.innerHTML = `
    <div class="aletheia-box">
      <h2>⚠️ Phishing Page Blocked</h2>
      <p>This page is likely malicious.</p>
      <ul>
        ${data.reasons.map(r => `<li>${r}</li>`).join("")}
        ${hasPasswordField ? "<li>Credential harvesting detected</li>" : ""}
      </ul>
      <button id="back">Go Back</button>
      <button id="proceed">Proceed Anyway</button>
    </div>
  `;

  const style = document.createElement("style");
  style.innerHTML = `
    #aletheia-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.9);
      z-index: 2147483647;
      display: flex;
      justify-content: center;
      align-items: center;
    }
    .aletheia-box {
      background: white;
      padding: 28px;
      max-width: 450px;
      border-radius: 12px;
      text-align: center;
      font-family: Arial;
    }
    .aletheia-box h2 { color: red; }
    .aletheia-box button {
      margin: 10px;
      padding: 10px 16px;
      cursor: pointer;
    }
  `;

  document.body.appendChild(style);
  document.body.appendChild(overlay);

  overlay.querySelector("#back").onclick = () => history.back();
  overlay.querySelector("#proceed").onclick = () => overlay.remove();
}

