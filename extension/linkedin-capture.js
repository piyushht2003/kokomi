(() => {
  if (document.getElementById("kokomi-job-capture")) return;

  const button = document.createElement("button");
  button.id = "kokomi-job-capture";
  button.type = "button";
  button.textContent = "Send job to KOKOMI";
  Object.assign(button.style, {
    position: "fixed", right: "22px", bottom: "22px", zIndex: "2147483647",
    border: "1px solid #e9a9bd", borderRadius: "999px", padding: "12px 18px",
    background: "#f3b6c9", color: "#35262c", font: "600 14px system-ui", cursor: "pointer",
    boxShadow: "0 8px 28px rgba(38, 20, 28, .22)"
  });

  button.addEventListener("click", () => {
    const title = document.querySelector("main h1")?.innerText?.trim() || document.querySelector("h1")?.innerText?.trim() || "";
    const company = document.querySelector(".jobs-unified-top-card__company-name")?.innerText?.trim()
      || document.querySelector(".job-details-jobs-unified-top-card__company-name")?.innerText?.trim()
      || "";
    const selectors = [".jobs-description-content__text", ".jobs-box__html-content", ".jobs-description__content", "[data-job-details]"];
    let description = "";
    for (const selector of selectors) {
      const found = [...document.querySelectorAll(selector)].map((node) => node.innerText?.trim() || "").filter(Boolean).sort((a, b) => b.length - a.length)[0];
      if (found && found.length > description.length) description = found;
    }
    if (!description) {
      window.alert("KOKOMI could not read the visible job description. Open the job details and try again.");
      return;
    }
    button.disabled = true;
    button.textContent = "Opening KOKOMI…";
    chrome.runtime.sendMessage({ type: "KOKOMI_CAPTURE_JOB", payload: { url: location.href, title, company, description: description.slice(0, 20000) } }, (response) => {
      if (chrome.runtime.lastError || !response?.ok) {
        button.disabled = false;
        button.textContent = "Send job to KOKOMI";
        window.alert("Open your KOKOMI assistant in a browser tab, then try again.");
      }
    });
  });
  document.documentElement.appendChild(button);
})();
