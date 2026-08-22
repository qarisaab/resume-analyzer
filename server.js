const express = require("express");
const cors = require("cors");
const multer = require("multer");
const dotenv = require("dotenv");

const { GoogleGenAI } = require("@google/genai");

dotenv.config();

const app = express();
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

const PORT = 3000;

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

app.use(cors());

app.post("/upload", upload.single("resume"), async (req, res) => {
    try {
        // Check if a file was uploaded
        if (!req.file) {
            return res.status(400).json({
                message: "Please upload a resume."
            });
        }

        console.log("File received:", req.file.originalname);

        // Load PDF.js
        const pdfjsLib = await import(
            "pdfjs-dist/legacy/build/pdf.mjs"
        );

        // Convert Buffer to Uint8Array
        const pdf = await pdfjsLib.getDocument({
            data: new Uint8Array(req.file.buffer),
            disableWorker: true
        }).promise;

        // Extract text from every page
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

        // Send resume text to Gemini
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

        // Convert Gemini's JSON text into a JavaScript object
        const analysis = JSON.parse(response.text);

        console.log("========== AI ANALYSIS ==========");
        console.log(analysis);
        console.log("=================================");

        // Send the analysis to the frontend
        res.json({
            message: "Resume analyzed successfully",
            analysis: analysis
        });

    } catch (error) {
        console.error("ERROR:", error);

        res.status(500).json({
            message: "Something went wrong while analyzing the resume.",
            error: error.message
        });
    }
});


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

    res.status(500).json({
        message: "Something went wrong."
    });
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});