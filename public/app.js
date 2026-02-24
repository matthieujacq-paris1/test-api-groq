const form = document.getElementById("planner-form");
const submitBtn = document.getElementById("submit-btn");
const status = document.getElementById("status");
const result = document.getElementById("result");
const itineraryContainer = document.getElementById("itinerary");

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderItinerary(itinerary) {
  const days = Array.isArray(itinerary?.days) ? itinerary.days : [];
  const practicalTips = Array.isArray(itinerary?.practicalTips) ? itinerary.practicalTips : [];

  const daysHtml = days
    .map((day) => {
      const activities = Array.isArray(day.activities) ? day.activities : [];
      const activitiesHtml = activities.map((activity) => `<li>${escapeHtml(activity)}</li>`).join("");
      const imageHtml = day.imageDataUrl
        ? `<img class="day-image" src="${day.imageDataUrl}" alt="Illustration du jour ${escapeHtml(day.day)}" />`
        : `<div class="day-image-placeholder">Image indisponible pour ce jour</div>`;

      return `
        <article class="day-card">
          ${imageHtml}
          <div class="day-content">
            <h3>Jour ${escapeHtml(day.day)} — ${escapeHtml(day.title || "Programme")}</h3>
            <p>${escapeHtml(day.summary || "")}</p>
            <ul>${activitiesHtml}</ul>
          </div>
        </article>
      `;
    })
    .join("");

  const tipsHtml = practicalTips.length
    ? `<section class="tips"><h3>Conseils pratiques</h3><ul>${practicalTips
        .map((tip) => `<li>${escapeHtml(tip)}</li>`)
        .join("")}</ul></section>`
    : "";

  itineraryContainer.innerHTML = `${daysHtml}${tipsHtml}`;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const citiesRaw = document.getElementById("cities").value;
  const days = document.getElementById("days").value;
  const preferences = document.getElementById("preferences").value;

  const cities = citiesRaw
    .split(",")
    .map((city) => city.trim())
    .filter(Boolean);

  status.textContent = "Génération en cours...";
  result.textContent = "";
  itineraryContainer.innerHTML = "";
  submitBtn.disabled = true;

  try {
    const response = await fetch("/api/plan", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        cities,
        days: Number(days),
        preferences,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Erreur serveur");
    }

    status.textContent = "Plan généré.";
    result.textContent = data.planText;
    renderItinerary(data.itinerary);
  } catch (error) {
    status.textContent = "Erreur pendant la génération.";
    result.textContent = error.message;
  } finally {
    submitBtn.disabled = false;
  }
});