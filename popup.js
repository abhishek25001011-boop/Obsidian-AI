const output = document.getElementById("output");

document.getElementById("scan").onclick = () => {
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    if (!tabs[0]?.id) {
      output.innerHTML = "❌ No active tab";
      return;
    }

    chrome.tabs.sendMessage(
      tabs[0].id,
      { action: "scan" },
      response => {
        if (chrome.runtime.lastError) {
          output.innerHTML =
            "❌ This page cannot be scanned";
          return;
        }
        render(response);
      }
    );
  });
};


document.getElementById("scanEmail").onclick = () =>
  scanText("email://local");

document.getElementById("scanSMS").onclick = () =>
  scanText("sms://local");

async function scanText(fakeUrl) {
  const text = document.getElementById("textInput").value.trim();

  if (!text) {
    output.innerHTML = "❌ Please enter text to scan";
    return;
  }

  try {
    const res = await fetch("http://127.0.0.1:8000/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, url: fakeUrl })
    });

    if (!res.ok) {
      throw new Error("Backend error");
    }

    const data = await res.json();
    render(data);

  } catch (err) {
    console.error("Email/SMS scan failed:", err);
    output.innerHTML = "❌ Backend not reachable (Email/SMS)";
  }
}

function render(data) {
  if (!data || data.error) {
    output.innerHTML = "❌ No response";
    return;
  }

  const color =
    data.risk_level === "HIGH" ? "red" :
    data.risk_level === "MEDIUM" ? "orange" : "green";

  output.innerHTML = `
    <b>Channel:</b> ${data.channel}<br>
    <b>Risk Level:</b> <span style="color:${color}">
      ${data.risk_level}
    </span><br>
    <b>Risk Score:</b> ${data.risk_score}
    <ul>${data.reasons.map(r => `<li>${r}</li>`).join("")}</ul>
  `;
}

