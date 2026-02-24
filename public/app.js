const form = document.getElementById("planner-form");
const submitBtn = document.getElementById("submit-btn");
const status = document.getElementById("status");
const result = document.getElementById("result");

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
  } catch (error) {
    status.textContent = "Erreur pendant la génération.";
    result.textContent = error.message;
  } finally {
    submitBtn.disabled = false;
  }
});