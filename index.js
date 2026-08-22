const resumeInput = document.getElementById("resumeInput");
const analyzeButton = document.getElementById("analyzeButton");
const dropZone = document.getElementById("dropZone");
const selectedFile = document.getElementById("selectedFile");

// --------------------------------------------------
// File selection
// --------------------------------------------------

resumeInput.addEventListener("change", () => {
    showSelectedFile();
});

function showSelectedFile() {
    if (!resumeInput.files || resumeInput.files.length === 0) {
        selectedFile.style.display = "none";
        selectedFile.textContent = "";
        return;
    }

    const file = resumeInput.files[0];

    selectedFile.textContent = `✓ ${file.name}`;
    selectedFile.style.display = "block";
}

// --------------------------------------------------
// Drag and drop
// --------------------------------------------------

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

    if (!files || files.length === 0) {
        return;
    }

    const file = files[0];

    // Only allow PDF files
    if (file.type !== "application/pdf") {
        alert("Only PDF files are allowed.");
        return;
    }

    // Check file size
    if (file.size > 10 * 1024 * 1024) {
        alert("File is too large. Maximum size is 10 MB.");
        return;
    }

    // Put dropped file into the file input
    try {
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        resumeInput.files = dataTransfer.files;
    } catch (error) {
        console.error("Could not set dropped file:", error);
        alert("Could not use the dropped file. Please click the upload area instead.");
        return;
    }

    showSelectedFile();
});

// --------------------------------------------------
// Analyze Resume
// --------------------------------------------------

analyzeButton.addEventListener("click", async () => {
    console.log("Analyze button clicked");

    // Make sure a file exists
    if (!resumeInput.files || resumeInput.files.length === 0) {
        alert("Please select a resume first.");
        return;
    }

    const file = resumeInput.files[0];

    // Make sure it is a PDF
    if (file.type !== "application/pdf") {
        alert("Only PDF files are allowed.");
        return;
    }

    // Make sure it is under 10 MB
    if (file.size > 10 * 1024 * 1024) {
        alert("File is too large. Maximum size is 10 MB.");
        return;
    }

    // Disable button while analyzing
    analyzeButton.disabled = true;
    analyzeButton.textContent = "Analyzing...";

    try {
        // --------------------------------------------------
        // Create FormData
        // --------------------------------------------------

        const formData = new FormData();

        formData.append("resume", file);

        console.log("Uploading:", file.name);
        console.log("File size:", file.size);
        console.log("File type:", file.type);

        // --------------------------------------------------
        // Send PDF to backend
        // --------------------------------------------------

        const response = await fetch("/upload", {
            method: "POST",
            body: formData
        });

        console.log("Response status:", response.status);
        console.log(
            "Response content type:",
            response.headers.get("content-type")
        );

        // --------------------------------------------------
        // Read response
        // --------------------------------------------------

        const responseText = await response.text();

        console.log("Raw server response:");
        console.log(responseText);

        // --------------------------------------------------
        // Check HTTP error
        // --------------------------------------------------

        if (!response.ok) {
            let errorMessage = `Server error (${response.status})`;

            try {
                const errorData = JSON.parse(responseText);

                if (errorData.message) {
                    errorMessage = errorData.message;
                }
            } catch (error) {
                // Server did not return JSON
                console.error("Server returned non-JSON error.");
            }

            throw new Error(errorMessage);
        }

        // --------------------------------------------------
        // Convert response to JSON
        // --------------------------------------------------

        let data;

        try {
            data = JSON.parse(responseText);
        } catch (parseError) {
            console.error("JSON parsing failed.");
            console.error("Server returned:", responseText);

            throw new Error(
                "The server returned an invalid response. Please check the Bonto console."
            );
        }

        console.log("Server response:", data);

        // --------------------------------------------------
        // Get AI analysis
        // --------------------------------------------------

        if (!data.analysis) {
            console.error("No analysis found in response:", data);

            throw new Error(
                "The server response did not contain an AI analysis."
            );
        }

        const analysis = data.analysis;

        console.log("AI analysis:", analysis);

        // --------------------------------------------------
        // Display results
        // --------------------------------------------------

        displayAnalysis(analysis);

        // Scroll to results
        const result = document.getElementById("analysisResult");

        if (result) {
            result.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }

    } catch (error) {
        console.error("Analysis error:", error);

        alert(error.message || "Something went wrong while analyzing the resume.");

    } finally {
        // Re-enable button
        analyzeButton.disabled = false;
        analyzeButton.textContent = "Analyze Resume";
    }
});

// --------------------------------------------------
// Display AI analysis
// --------------------------------------------------

function displayAnalysis(analysis) {
    // Find existing result container
    let result = document.getElementById("analysisResult");

    // Create it if it doesn't exist
    if (!result) {
        result = document.createElement("div");
        result.id = "analysisResult";

        // Put results after the main content
        const main = document.querySelector("main");

        if (main) {
            main.appendChild(result);
        } else {
            document.body.appendChild(result);
        }
    }

    // Clear previous results
    result.innerHTML = "";

    // --------------------------------------------------
    // Title
    // --------------------------------------------------

    const heading = document.createElement("h2");
    heading.textContent = "🤖 Resume Analysis";

    result.appendChild(heading);

    // --------------------------------------------------
    // Score
    // --------------------------------------------------

    const scoreCard = document.createElement("div");
    scoreCard.className = "score-card";

    const score = document.createElement("div");
    score.className = "score";

    score.textContent =
        typeof analysis.score === "number"
            ? analysis.score
            : "—";

    const scoreLabel = document.createElement("div");
    scoreLabel.className = "score-label";
    scoreLabel.textContent = "Resume Score / 100";

    scoreCard.appendChild(score);
    scoreCard.appendChild(scoreLabel);

    result.appendChild(scoreCard);

    // --------------------------------------------------
    // Summary
    // --------------------------------------------------

    const summarySection = document.createElement("div");
    summarySection.className = "analysis-section";

    const summaryHeading = document.createElement("h3");
    summaryHeading.textContent = "Summary";

    const summaryText = document.createElement("p");
    summaryText.textContent =
        analysis.summary || "No summary was provided.";

    summarySection.appendChild(summaryHeading);
    summarySection.appendChild(summaryText);

    result.appendChild(summarySection);

    // --------------------------------------------------
    // Strengths
    // --------------------------------------------------

    const strengthsSection = document.createElement("div");
    strengthsSection.className = "analysis-section";

    const strengthsHeading = document.createElement("h3");
    strengthsHeading.textContent = "✅ Strengths";

    const strengthsList = document.createElement("ul");

    if (Array.isArray(analysis.strengths)) {
        analysis.strengths.forEach((strength) => {
            const li = document.createElement("li");
            li.textContent = strength;
            strengthsList.appendChild(li);
        });
    }

    strengthsSection.appendChild(strengthsHeading);
    strengthsSection.appendChild(strengthsList);

    result.appendChild(strengthsSection);

    // --------------------------------------------------
    // Weaknesses
    // --------------------------------------------------

    const weaknessesSection = document.createElement("div");
    weaknessesSection.className = "analysis-section";

    const weaknessesHeading = document.createElement("h3");
    weaknessesHeading.textContent = "⚠️ Weaknesses";

    const weaknessesList = document.createElement("ul");

    if (Array.isArray(analysis.weaknesses)) {
        analysis.weaknesses.forEach((weakness) => {
            const li = document.createElement("li");
            li.textContent = weakness;
            weaknessesList.appendChild(li);
        });
    }

    weaknessesSection.appendChild(weaknessesHeading);
    weaknessesSection.appendChild(weaknessesList);

    result.appendChild(weaknessesSection);

    // --------------------------------------------------
    // Improvements
    // --------------------------------------------------

    const improvementsSection = document.createElement("div");
    improvementsSection.className = "analysis-section";

    const improvementsHeading = document.createElement("h3");
    improvementsHeading.textContent = "💡 Improvements";

    const improvementsList = document.createElement("ol");

    if (Array.isArray(analysis.improvements)) {
        analysis.improvements.forEach((improvement) => {
            const li = document.createElement("li");
            li.textContent = improvement;
            improvementsList.appendChild(li);
        });
    }

    improvementsSection.appendChild(improvementsHeading);
    improvementsSection.appendChild(improvementsList);

    result.appendChild(improvementsSection);
}

// --------------------------------------------------
// Initial state
// --------------------------------------------------

if (selectedFile) {
    selectedFile.style.display = "none";
}