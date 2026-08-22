const express = require("express");
const cors = require("cors");
const multer = require("multer");
const dotenv = require("dotenv");

const { GoogleGenAI } = require("@google/genai");

dotenv.config();

const app = express();

const PORT = process.env.PORT || 3000;

const upload = multer({
    limits: {
        fileSize: 10 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {
        if (file.mimetype === "application/pdf") {
            cb(null, true);
        } else {
            cb(new Error("Only PDF files are allowed."));
        }
    }
});

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

app.use(cors());
app.use(express.static(__dirname));


app.post("/upload", upload.single("resume"), async (req, res) => {
    try {
        // -----------------------------------
        // 1. Check uploaded file
        // -----------------------------------

        if (!req.file) {
            return res.status(400).json({
                message: "Please upload a resume."
            });
        }

        console.log("File received:", req.file.originalname);


        // -----------------------------------
        // 2. Load PDF.js
        // -----------------------------------

        const pdfjsLib = await import(
            "pdfjs-dist/legacy/build/pdf.mjs"
        );


        // -----------------------------------
        // 3. Convert PDF Buffer to Uint8Array
        // -----------------------------------

        const pdf = await pdfjsLib.getDocument({
            data: new Uint8Array(req.file.buffer),
            disableWorker: true
        }).promise;


        // -----------------------------------
        // 4. Extract text from PDF
        // -----------------------------------

        let resumeText = "";

        for (
            let pageNumber = 1;
            pageNumber <= pdf.numPages;
            pageNumber++
        ) {
            const page = await pdf.getPage(pageNumber);

            const content = await page.getTextContent();

            const pageText = content.items
                .map(item => item.str)
                .join(" ");

            resumeText += pageText + "\n";
        }

        console.log("Resume text extracted.");

        console.log("========== RESUME TEXT ==========");
        console.log(resumeText);
        console.log("=================================");


        // -----------------------------------
        // 5. Send resume to Gemini
        // -----------------------------------

        const response = await ai.models.generateContent({
            model: "gemini-3.6-flash",

            config: {
                responseMimeType: "application/json"
            },

            contents: `
You are an expert professional resume reviewer.

Analyze the following resume.

Return ONLY valid JSON.

Use exactly this structure:

{
    "score": 0,
    "summary": "",
    "strengths": [],
    "weaknesses": [],
    "improvements": []
}

Rules:

- score must be a number from 0 to 100
- summary must be a short paragraph
- strengths must contain exactly 3 items
- weaknesses must contain exactly 3 items
- improvements must contain exactly 5 items
- Be honest, practical, and specific
- Do not use Markdown
- Do not put anything outside the JSON

RESUME:

${resumeText}
`
        });


        // -----------------------------------
        // 6. Get Gemini response
        // -----------------------------------

        const rawText = response.text;

        console.log("========== RAW GEMINI RESPONSE ==========");
        console.log(rawText);
        console.log("=========================================");


        // -----------------------------------
        // 7. Clean Gemini response
        // -----------------------------------

        let cleanedText = rawText.trim();

        // Remove Markdown JSON fences if Gemini adds them
        cleanedText = cleanedText
            .replace(/^```json\s*/i, "")
            .replace(/^```\s*/i, "")
            .replace(/\s*```$/i, "")
            .trim();


        // -----------------------------------
        // 8. Extract JSON object
        // -----------------------------------

        const firstBrace = cleanedText.indexOf("{");
        const lastBrace = cleanedText.lastIndexOf("}");

        if (firstBrace === -1 || lastBrace === -1) {
            throw new Error(
                "Gemini did not return a valid JSON object."
            );
        }

        cleanedText = cleanedText.substring(
            firstBrace,
            lastBrace + 1
        );


        // -----------------------------------
        // 9. Parse JSON safely
        // -----------------------------------

        let analysis;

        try {
            analysis = JSON.parse(cleanedText);
        } catch (jsonError) {
            console.error(
                "Gemini returned invalid JSON:",
                cleanedText
            );

            throw new Error(
                "Gemini returned invalid analysis data."
            );
        }


        // -----------------------------------
        // 10. Validate response
        // -----------------------------------

        if (
            typeof analysis.score !== "number" ||
            typeof analysis.summary !== "string" ||
            !Array.isArray(analysis.strengths) ||
            !Array.isArray(analysis.weaknesses) ||
            !Array.isArray(analysis.improvements)
        ) {
            throw new Error(
                "Gemini returned an unexpected analysis format."
            );
        }


        console.log("========== AI ANALYSIS ==========");
        console.log(analysis);
        console.log("=================================");


        // -----------------------------------
        // 11. Send clean JSON to frontend
        // -----------------------------------

        return res.status(200).json({
            message: "Resume analyzed successfully",
            analysis: analysis
        });

    } catch (error) {

        console.error("=================================");
        console.error("RESUME ANALYSIS ERROR");
        console.error(error);
        console.error("=================================");

        return res.status(500).json({
            message: error.message ||
                "Something went wrong while analyzing the resume."
        });
    }
});


// -----------------------------------
// Upload / Multer error handler
// -----------------------------------

app.use((error, req, res, next) => {

    console.error("Upload error:", error.message);

    if (error instanceof multer.MulterError) {

        if (error.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({
                message: "File is too large. Maximum size is 10 MB."
            });
        }

        return res.status(400).json({
            message: error.message
        });
    }

    if (error.message === "Only PDF files are allowed.") {
        return res.status(400).json({
            message: error.message
        });
    }

    return res.status(500).json({
        message: error.message || "Something went wrong."
    });
});


// -----------------------------------
// Start server
// -----------------------------------

app.listen(PORT, () => {
    console.log(
        `Server is running on http://localhost:${PORT}`
    );
});