const resumeInput = document.getElementById("resumeInput");
const analyzeButton = document.getElementById("analyzeButton");
const dropZone = document.getElementById("dropZone");
const selectedFile = document.getElementById("selectedFile");


resumeInput.addEventListener("change", () => {
    showSelectedFile();
});

function showSelectedFile() {
    if (resumeInput.files.length === 0) {
        selectedFile.style.display = "none";
        return;
    }

    const file = resumeInput.files[0];

    selectedFile.textContent = `✓ ${file.name}`;
    selectedFile.style.display = "block";
}

dropZone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropZone.classList.add("dragging");
});

dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("dragging");
});

dropZone.addEventListener("drop", (event) => {
    event.preventDefault();

    dropZone.classList.remove("dragging");

    const files = event.dataTransfer.files;

    if (files.length === 0) {
        return;
    }

    resumeInput.files = files;

    showSelectedFile();
});
analyzeButton.addEventListener("click", async () => {
    console.log("Analyze button clicked");

    if (resumeInput.files.length === 0) {
        alert("Please select a resume first.");
        return;
    }

    analyzeButton.disabled = true;
    analyzeButton.textContent = "Analyzing...";

    try {
        // Create FormData
        const formData = new FormData();

        formData.append("resume", resumeInput.files[0]);

        // Send resume to backend
        const response = await fetch("http://localhost:3000/upload", {
            method: "POST",
            body: formData
        });

        // Get response
        const data = await response.json();

        console.log("Server response:", data);

        if (!response.ok) {
            throw new Error(data.message || "Something went wrong.");
        }

        // Get AI analysis
        const analysis = data.analysis;

        console.log("AI analysis:", analysis);

        // Find results container
        let result = document.getElementById("analysisResult");

        if (!result) {
            result = document.createElement("div");
            result.id = "analysisResult";
            document.body.appendChild(result);
        }

        // Clear previous results
        result.innerHTML = "";

        // Title
        const heading = document.createElement("h2");
        heading.textContent = "🤖 Resume Analysis";

        result.appendChild(heading);

        // Score
        const scoreCard = document.createElement("div");
        scoreCard.className = "score-card";

        const score = document.createElement("div");
        score.className = "score";
        score.textContent = analysis.score;

        const scoreLabel = document.createElement("div");
        scoreLabel.className = "score-label";
        scoreLabel.textContent = "Resume Score / 100";

        scoreCard.appendChild(score);
        scoreCard.appendChild(scoreLabel);

        result.appendChild(scoreCard);

        // Summary
        const summarySection = document.createElement("div");
        summarySection.className = "analysis-section";

        const summaryHeading = document.createElement("h3");
        summaryHeading.textContent = "Summary";

        const summaryText = document.createElement("p");
        summaryText.textContent = analysis.summary;

        summarySection.appendChild(summaryHeading);
        summarySection.appendChild(summaryText);

        result.appendChild(summarySection);

        // Strengths
        const strengthsSection = document.createElement("div");
        strengthsSection.className = "analysis-section";

        const strengthsHeading = document.createElement("h3");
        strengthsHeading.textContent = "✅ Strengths";

        const strengthsList = document.createElement("ul");

        analysis.strengths.forEach((strength) => {
            const li = document.createElement("li");
            li.textContent = strength;
            strengthsList.appendChild(li);
        });

        strengthsSection.appendChild(strengthsHeading);
        strengthsSection.appendChild(strengthsList);

        result.appendChild(strengthsSection);

        // Weaknesses
        const weaknessesSection = document.createElement("div");
        weaknessesSection.className = "analysis-section";

        const weaknessesHeading = document.createElement("h3");
        weaknessesHeading.textContent = "⚠️ Weaknesses";

        const weaknessesList = document.createElement("ul");

        analysis.weaknesses.forEach((weakness) => {
            const li = document.createElement("li");
            li.textContent = weakness;
            weaknessesList.appendChild(li);
        });

        weaknessesSection.appendChild(weaknessesHeading);
        weaknessesSection.appendChild(weaknessesList);

        result.appendChild(weaknessesSection);

        // Improvements
        const improvementsSection = document.createElement("div");
        improvementsSection.className = "analysis-section";

        const improvementsHeading = document.createElement("h3");
        improvementsHeading.textContent = "💡 Improvements";

        const improvementsList = document.createElement("ol");

        analysis.improvements.forEach((improvement) => {
            const li = document.createElement("li");
            li.textContent = improvement;
            improvementsList.appendChild(li);
        });

        improvementsSection.appendChild(improvementsHeading);
        improvementsSection.appendChild(improvementsList);

        result.appendChild(improvementsSection);

    } catch (error) {
        console.error("Error:", error);

        alert(error.message);

    } finally {
        analyzeButton.disabled = false;
        analyzeButton.textContent = "Analyze Resume";
    }
});