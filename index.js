const resumeInput = document.getElementById("resumeInput");
const analyzeButton = document.getElementById("analyzeButton");
const dropZone = document.getElementById("dropZone");

const selectedFile = document.getElementById("selectedFile");

const jobDescription = document.getElementById("jobDescription");
const characterCount = document.getElementById("characterCount");

const loadingPanel = document.getElementById("loadingPanel");
const loadingTitle = document.getElementById("loadingTitle");
const loadingMessage = document.getElementById("loadingMessage");

const errorBox = document.getElementById("errorBox");

const analysisResult = document.getElementById("analysisResult");

const downloadButton = document.getElementById("downloadButton");
const resetButton = document.getElementById("resetButton");
const bottomResetButton = document.getElementById("bottomResetButton");


let selectedResume = null;


/*
    ================================
    API URL
    ================================
*/

const isLocalFrontend =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

const API_BASE = isLocalFrontend
    ? "http://localhost:3000"
    : "";


/*
    ================================
    ERROR HANDLING
    ================================
*/

function showError(message) {

    errorBox.textContent = message;

    errorBox.hidden = false;
}


function hideError() {

    errorBox.textContent = "";

    errorBox.hidden = true;
}


/*
    ================================
    BUTTON STATE
    ================================
*/

function updateAnalyzeButton() {

    const hasResume = !!selectedResume;

    const hasJobDescription =
        jobDescription.value.trim().length > 0;

    const isLoading =
        !loadingPanel.hidden;

    analyzeButton.disabled =
        !hasResume ||
        !hasJobDescription ||
        isLoading;
}


/*
    ================================
    FILE SELECTION
    ================================
*/

function setSelectedFile(file) {

    hideError();


    if (!file) {

        selectedResume = null;

        selectedFile.textContent = "";

        selectedFile.style.display = "none";

        updateAnalyzeButton();

        return;
    }


    const isPDF =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");


    if (!isPDF) {

        selectedResume = null;

        selectedFile.style.display = "none";

        showError(
            "Please choose a PDF file."
        );

        updateAnalyzeButton();

        return;
    }


    if (file.size > 10 * 1024 * 1024) {

        selectedResume = null;

        selectedFile.style.display = "none";

        showError(
            "That file is larger than 10 MB. Please choose a smaller PDF."
        );

        updateAnalyzeButton();

        return;
    }


    selectedResume = file;


    selectedFile.textContent =
        `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB`;


    selectedFile.style.display = "flex";


    updateAnalyzeButton();
}


resumeInput.addEventListener(
    "change",
    () => {

        setSelectedFile(
            resumeInput.files[0] || null
        );

    }
);


/*
    ================================
    JOB DESCRIPTION
    ================================
*/

jobDescription.addEventListener(
    "input",
    () => {

        characterCount.textContent =
            jobDescription.value.length.toLocaleString();

        updateAnalyzeButton();

    }
);


/*
    ================================
    DRAG & DROP
    ================================
*/

[
    "dragenter",
    "dragover"
].forEach(eventName => {

    dropZone.addEventListener(
        eventName,
        event => {

            event.preventDefault();

            dropZone.classList.add("dragging");

        }
    );

});


[
    "dragleave",
    "drop"
].forEach(eventName => {

    dropZone.addEventListener(
        eventName,
        event => {

            event.preventDefault();

            dropZone.classList.remove("dragging");

        }
    );

});


dropZone.addEventListener(
    "drop",
    event => {

        const file =
            event.dataTransfer.files[0];

        setSelectedFile(file || null);

    }
);


/*
    Keyboard support
*/

dropZone.addEventListener(
    "keydown",
    event => {

        if (
            event.key === "Enter" ||
            event.key === " "
        ) {

            event.preventDefault();

            resumeInput.click();

        }

    }
);


/*
    ================================
    LOADING STATE
    ================================
*/

function setLoading(isLoading) {

    loadingPanel.hidden =
        !isLoading;


    if (isLoading) {

        analyzeButton.disabled = true;

        analyzeButton
            .querySelector(".button-text")
            .textContent = "Analyzing...";

    } else {

        analyzeButton
            .querySelector(".button-text")
            .textContent =
            "✨ Analyze Resume";

        updateAnalyzeButton();

    }
}


/*
    ================================
    SCORE
    ================================
*/

function setScore(
    scoreId,
    fillId,
    value
) {

    const safeValue =
        Math.max(
            0,
            Math.min(
                100,
                Number(value) || 0
            )
        );


    document.getElementById(
        scoreId
    ).textContent =
        Math.round(safeValue);


    document.getElementById(
        fillId
    ).style.width =
        `${safeValue}%`;
}


/*
    ================================
    TAGS
    ================================
*/

function renderTags(
    elementId,
    items,
    emptyText
) {

    const element =
        document.getElementById(
            elementId
        );


    element.innerHTML = "";


    const cleanItems =
        Array.isArray(items)
            ? items.filter(
                item =>
                    typeof item === "string" &&
                    item.trim()
            )
            : [];


    if (!cleanItems.length) {

        const empty =
            document.createElement(
                "span"
            );

        empty.className =
            "empty-state";

        empty.textContent =
            emptyText;

        element.appendChild(
            empty
        );

        return;
    }


    cleanItems.forEach(item => {

        const tag =
            document.createElement(
                "span"
            );

        tag.className =
            "tag";

        tag.textContent =
            item;

        element.appendChild(
            tag
        );

    });
}


/*
    ================================
    LISTS
    ================================
*/

function renderList(
    elementId,
    items,
    emptyText
) {

    const element =
        document.getElementById(
            elementId
        );


    element.innerHTML = "";


    const cleanItems =
        Array.isArray(items)
            ? items.filter(
                item =>
                    typeof item === "string" &&
                    item.trim()
            )
            : [];


    if (!cleanItems.length) {

        const li =
            document.createElement(
                "li"
            );

        li.className =
            "empty-state";

        li.textContent =
            emptyText;

        element.appendChild(
            li
        );

        return;
    }


    cleanItems.forEach(item => {

        const li =
            document.createElement(
                "li"
            );

        li.textContent =
            item;

        element.appendChild(
            li
        );

    });
}


/*
    ================================
    RENDER ANALYSIS
    ================================
*/

function renderAnalysis(
    analysis
) {

    setScore(
        "resumeScore",
        "resumeScoreFill",
        analysis.score
    );


    setScore(
        "atsScore",
        "atsScoreFill",
        analysis.atsScore
    );


    setScore(
        "jobMatch",
        "jobMatchFill",
        analysis.matchPercentage
    );


    document.getElementById(
        "summary"
    ).textContent =
        analysis.summary ||
        "No summary was returned.";


    renderTags(
        "matchedSkills",
        analysis.matchedSkills,
        "No matched skills were identified."
    );


    renderTags(
        "missingSkills",
        analysis.missingSkills,
        "No major missing skills were identified."
    );


    renderTags(
        "keywordSuggestions",
        analysis.keywordSuggestions,
        "No keyword suggestions were returned."
    );


    renderList(
        "strengths",
        analysis.strengths,
        "No strengths were returned."
    );


    renderList(
        "weaknesses",
        analysis.weaknesses,
        "No weaknesses were returned."
    );


    renderList(
        "improvements",
        analysis.improvements,
        "No improvements were returned."
    );


    analysisResult.hidden = false;


    analysisResult.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


/*
    ================================
    ANALYZE RESUME
    ================================
*/

async function analyzeResume() {

    hideError();

    if (!selectedResume) {
        showError("Please select a PDF resume first.");
        return;
    }

    const jobText = jobDescription.value.trim();

    if (!jobText) {
        showError("Please paste the job description first.");
        jobDescription.focus();
        return;
    }

    if (jobText.length < 30) {
        showError(
            "Please paste a more complete job description so the match score is meaningful."
        );
        jobDescription.focus();
        return;
    }

    const formData = new FormData();

    formData.append(
        "resume",
        selectedResume
    );

    formData.append(
        "jobDescription",
        jobText
    );

    setLoading(true);

    analysisResult.hidden = true;

    loadingTitle.textContent =
        "Analyzing your resume...";

    loadingMessage.textContent =
        "Extracting resume text and comparing it with the job.";

    /*
     * Bonto can temporarily return its "Starting..." HTML page
     * while the container is waking up.
     *
     * Instead of treating that as a permanent error,
     * we'll wait and retry the request.
     */

    const MAX_RETRIES = 8;
    const RETRY_DELAY = 3000;

    try {

        let response;
        let data;

        for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {

            loadingTitle.textContent =
                attempt === 1
                    ? "Analyzing your resume..."
                    : "Waking up the analyzer...";

            loadingMessage.textContent =
                attempt === 1
                    ? "Extracting resume text and comparing it with the job."
                    : `The analyzer is starting. Retrying automatically (${attempt}/${MAX_RETRIES})...`;

            response = await fetch(
                `${API_BASE}/upload`,
                {
                    method: "POST",
                    body: formData
                }
            );

            const responseText = await response.text();

            /*
             * Try JSON first.
             */

            try {

                data = JSON.parse(responseText);

            } catch {

                /*
                 * Detect Bonto's wake-up page.
                 */

                const isBontoWakePage =
                    responseText.includes(
                        "Starting resume-analyzer.bonto.run"
                    ) ||
                    responseText.includes(
                        "Waking up"
                    ) ||
                    responseText.includes(
                        "Starting container"
                    ) ||
                    responseText.includes(
                        "bonto.run"
                    );

                if (isBontoWakePage) {

                    if (attempt < MAX_RETRIES) {

                        console.log(
                            `Bonto is waking up. Retrying in ${RETRY_DELAY}ms...`
                        );

                        await new Promise(
                            resolve =>
                                setTimeout(
                                    resolve,
                                    RETRY_DELAY
                                )
                        );

                        continue;
                    }

                    throw new Error(
                        "The analyzer is taking too long to start. Please try again in a moment."
                    );
                }

                /*
                 * This is HTML, but NOT Bonto's wake-up page.
                 */

                if (
                    responseText.includes("<!DOCTYPE") ||
                    responseText.includes("<html")
                ) {

                    throw new Error(
                        "The server returned a web page instead of an API response."
                    );
                }

                throw new Error(
                    "The server returned an invalid response."
                );
            }

            /*
             * We received valid JSON.
             */

            if (!response.ok) {

                throw new Error(
                    data.message ||
                    "The server could not analyze this resume."
                );
            }

            if (!data.analysis) {

                throw new Error(
                    "The server returned no analysis data."
                );
            }

            /*
             * SUCCESS
             */

            loadingTitle.textContent =
                "Analysis complete";

            loadingMessage.textContent =
                "Preparing your results...";

            renderAnalysis(
                data.analysis
            );

            return;
        }

    } catch (error) {

        console.error(
            "Analysis error:",
            error
        );

        showError(
            error.message ||
            "Something went wrong while analyzing the resume."
        );

    } finally {

        setLoading(false);
    }
}

/*
    ================================
    RESET
================================
*/

function resetAnalyzer() {

    selectedResume = null;


    resumeInput.value = "";


    jobDescription.value = "";


    characterCount.textContent =
        "0";


    selectedFile.textContent =
        "";


    selectedFile.style.display =
        "none";


    analysisResult.hidden =
        true;


    hideError();


    setLoading(false);


    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}


/*
    ================================
    EVENTS
================================
*/

analyzeButton.addEventListener(
    "click",
    analyzeResume
);


downloadButton.addEventListener(
    "click",
    () => {

        window.print();

    }
);


resetButton.addEventListener(
    "click",
    resetAnalyzer
);


bottomResetButton.addEventListener(
    "click",
    resetAnalyzer
);


/*
    Initial state
*/

updateAnalyzeButton();