const express = require("express");
const cors = require("cors");
const multer = require("multer");
const dotenv = require("dotenv");

const { GoogleGenAI } = require("@google/genai");

dotenv.config();

const app = express();

const PORT = process.env.PORT || 3000;


/*
================================
FILE UPLOAD
================================
*/

const upload = multer({
    limits: {
        fileSize: 10 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {

        if (file.mimetype === "application/pdf") {
            cb(null, true);
        } else {
            cb(
                new Error(
                    "Only PDF files are allowed."
                )
            );
        }
    }
});


/*
================================
GEMINI
================================
*/

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});


/*
================================
MIDDLEWARE
================================
*/

app.use(cors());

app.use(express.json());

app.use(express.static(__dirname));


/*
================================
HEALTH CHECK
================================
*/

app.get("/health", (req, res) => {

    return res.status(200).json({
        status: "ok",
        service: "resume-analyzer",
        timestamp: new Date().toISOString()
    });

});


/*
================================
RESUME ANALYSIS
================================
*/

app.post(
    "/upload",
    upload.single("resume"),
    async (req, res) => {

        try {

            /*
            ================================
            1. CHECK RESUME
            ================================
            */

            if (!req.file) {

                return res.status(400).json({
                    message:
                        "Please upload a PDF resume."
                });

            }


            /*
            ================================
            2. GET JOB DESCRIPTION
            ================================
            */

            const jobDescription =
                String(
                    req.body.jobDescription || ""
                ).trim();


            if (!jobDescription) {

                return res.status(400).json({
                    message:
                        "Please provide a job description."
                });

            }


            if (jobDescription.length > 20000) {

                return res.status(400).json({
                    message:
                        "Job description is too long. Maximum 20,000 characters."
                });

            }


            console.log(
                "--------------------------------"
            );

            console.log(
                "POST /upload received"
            );

            console.log(
                "File received:",
                req.file.originalname
            );

            console.log(
                "Job description received:",
                jobDescription.length,
                "characters"
            );


            /*
            ================================
            3. LOAD PDF.JS
            ================================
            */

            console.log(
                "Loading PDF.js..."
            );

            const pdfjsLib =
                await import(
                    "pdfjs-dist/legacy/build/pdf.mjs"
                );


            /*
            ================================
            4. READ PDF
            ================================
            */

            console.log(
                "Reading PDF..."
            );

            const pdf =
                await pdfjsLib.getDocument({
                    data: new Uint8Array(
                        req.file.buffer
                    ),
                    disableWorker: true
                }).promise;


            console.log(
                "PDF pages:",
                pdf.numPages
            );


            /*
            ================================
            5. EXTRACT RESUME TEXT
            ================================
            */

            let resumeText = "";


            for (
                let pageNumber = 1;
                pageNumber <= pdf.numPages;
                pageNumber++
            ) {

                const page =
                    await pdf.getPage(
                        pageNumber
                    );


                const content =
                    await page.getTextContent();


                const pageText =
                    content.items
                        .map(
                            item => item.str
                        )
                        .join(" ");


                resumeText +=
                    pageText + "\n";

            }


            resumeText =
                resumeText.trim();


            if (!resumeText) {

                throw new Error(
                    "Could not extract text from this PDF. Please upload a text-based resume PDF."
                );

            }


            console.log(
                "Resume text extracted."
            );

            console.log(
                "Resume characters:",
                resumeText.length
            );


            /*
            ================================
            6. GEMINI PROMPT
            ================================
            */

            const prompt = `

You are an expert resume reviewer, ATS specialist,
technical recruiter, and hiring manager.

Your task is to analyze a candidate's resume
against a specific job description.

IMPORTANT:

Judge ONLY what is actually supported by the resume.

Do not invent:
- experience
- skills
- projects
- certifications
- education
- achievements
- job responsibilities

If something is not clearly demonstrated in the
resume, treat it as missing or unproven.

Analyze BOTH:

1. Overall resume quality
2. ATS compatibility
3. Job-description match
4. Skills match
5. Keyword match
6. Missing requirements
7. Specific improvements

RETURN ONLY VALID JSON.

Do not use Markdown.
Do not use code fences.
Do not write explanations outside the JSON.

Use EXACTLY this structure:

{
    "score": 0,
    "atsScore": 0,
    "matchPercentage": 0,
    "summary": "",
    "strengths": [],
    "weaknesses": [],
    "improvements": [],
    "matchedSkills": [],
    "missingSkills": [],
    "keywordSuggestions": []
}

SCORING:

score:
Overall quality of the resume from 0 to 100.

Consider:
- clarity
- experience
- achievements
- projects
- technical skills
- education
- professionalism
- relevance

atsScore:
Estimate how well the resume would perform in an ATS
from 0 to 100.

Consider:
- relevant keywords
- standard section names
- readable formatting
- skills alignment
- measurable achievements
- job-specific terminology

matchPercentage:
Estimate how closely the resume matches the supplied
job description from 0 to 100.

Consider:
- required skills
- preferred skills
- experience
- responsibilities
- technologies
- qualifications
- keywords

RULES:

- score must be 0-100
- atsScore must be 0-100
- matchPercentage must be 0-100

- summary must be one concise paragraph

- strengths must contain exactly 3 useful observations

- weaknesses must contain exactly 3 useful observations

- improvements must contain exactly 5 specific actions

- matchedSkills should contain important skills,
  technologies, tools, qualifications, or competencies
  that appear in BOTH the resume and job description

- Look carefully for direct matches and obvious equivalent
  terminology. For example, "REST API" and "RESTful APIs"
  can be considered the same skill.

- Do NOT require wording to be perfectly identical.

- matchedSkills should normally contain at least 1 item when
  the resume and job description share any genuine skill,
  technology, tool, qualification, or competency.

- Only leave matchedSkills empty when there is genuinely
  no meaningful overlap.

- missingSkills should contain important job requirements
  that are not clearly demonstrated in the resume

- keywordSuggestions should contain important keywords
  from the job description that could be added ONLY if
  they are truthful and supported by the candidate's
  actual experience

- Do not recommend adding a skill the candidate does not have

- Do not simply copy the entire job description

- Prioritize important skills over minor keywords

- Be specific rather than generic

- Focus on practical hiring/ATS value


========================================
RESUME
========================================

${resumeText}


========================================
JOB DESCRIPTION
========================================

${jobDescription}


========================================
END INPUT
========================================
`;


            /*
            ================================
            7. SEND TO GEMINI
            ================================
            */

            console.log(
                "Sending resume to Gemini..."
            );


            const response =
                await ai.models.generateContent({

                    model:
                        "gemini-3.6-flash",

                    config: {
                        responseMimeType:
                            "application/json"
                    },

                    contents:
                        prompt

                });


            /*
            ================================
            8. GET GEMINI RESPONSE
            ================================
            */

            const rawText =
                response.text.trim();


            console.log(
                "========== RAW GEMINI RESPONSE =========="
            );

            console.log(
                rawText
            );

            console.log(
                "========================================="
            );


            if (!rawText) {

                throw new Error(
                    "Gemini returned an empty response."
                );

            }


            /*
            ================================
            9. CLEAN GEMINI RESPONSE
            ================================
            */

            let cleanedText =
                rawText
                    .replace(
                        /^```json\s*/i,
                        ""
                    )
                    .replace(
                        /^```\s*/i,
                        ""
                    )
                    .replace(
                        /\s*```$/i,
                        ""
                    )
                    .trim();


            /*
            ================================
            10. FIND JSON OBJECT
            ================================
            */

            const firstBrace =
                cleanedText.indexOf("{");


            const lastBrace =
                cleanedText.lastIndexOf("}");


            if (
                firstBrace === -1 ||
                lastBrace === -1
            ) {

                throw new Error(
                    "Gemini did not return a valid JSON object."
                );

            }


            cleanedText =
                cleanedText.substring(
                    firstBrace,
                    lastBrace + 1
                );


            /*
            ================================
            11. PARSE JSON
            ================================
            */

            let analysis;


            try {

                analysis =
                    JSON.parse(
                        cleanedText
                    );

            } catch (error) {

                console.error(
                    "Invalid Gemini JSON:"
                );

                console.error(
                    cleanedText
                );

                throw new Error(
                    "Gemini returned invalid analysis data."
                );

            }


            /*
            ================================
            12. VALIDATE STRUCTURE
            ================================
            */

            if (
                typeof analysis.score !== "number" ||
                typeof analysis.atsScore !== "number" ||
                typeof analysis.matchPercentage !== "number" ||
                typeof analysis.summary !== "string" ||
                !Array.isArray(
                    analysis.strengths
                ) ||
                !Array.isArray(
                    analysis.weaknesses
                ) ||
                !Array.isArray(
                    analysis.improvements
                ) ||
                !Array.isArray(
                    analysis.matchedSkills
                ) ||
                !Array.isArray(
                    analysis.missingSkills
                ) ||
                !Array.isArray(
                    analysis.keywordSuggestions
                )
            ) {

                throw new Error(
                    "Gemini returned an unexpected analysis format."
                );

            }


            /*
            ================================
            13. KEEP SCORES 0-100
            ================================
            */

            analysis.score =
                Math.max(
                    0,
                    Math.min(
                        100,
                        analysis.score
                    )
                );


            analysis.atsScore =
                Math.max(
                    0,
                    Math.min(
                        100,
                        analysis.atsScore
                    )
                );


            analysis.matchPercentage =
                Math.max(
                    0,
                    Math.min(
                        100,
                        analysis.matchPercentage
                    )
                );


            /*
            ================================
            14. LIMIT RESULT ARRAYS
            ================================
            */

            analysis.strengths =
                analysis.strengths
                    .filter(
                        item =>
                            typeof item === "string"
                    )
                    .slice(0, 3);


            analysis.weaknesses =
                analysis.weaknesses
                    .filter(
                        item =>
                            typeof item === "string"
                    )
                    .slice(0, 3);


            analysis.improvements =
                analysis.improvements
                    .filter(
                        item =>
                            typeof item === "string"
                    )
                    .slice(0, 5);


            analysis.matchedSkills =
                analysis.matchedSkills
                    .filter(
                        item =>
                            typeof item === "string"
                    );


            analysis.missingSkills =
                analysis.missingSkills
                    .filter(
                        item =>
                            typeof item === "string"
                    );


            analysis.keywordSuggestions =
                analysis.keywordSuggestions
                    .filter(
                        item =>
                            typeof item === "string"
                    );


            /*
            ================================
            15. LOG FINAL ANALYSIS
            ================================
            */

            console.log(
                "========== FINAL AI ANALYSIS =========="
            );

            console.log(
                JSON.stringify(
                    analysis,
                    null,
                    2
                )
            );

            console.log(
                "======================================="
            );


            /*
            ================================
            16. SEND JSON TO FRONTEND
            ================================
            */

            const responseBody = {
                message:
                    "Resume analyzed successfully",

                analysis:
                    analysis
            };


            console.log(
                "SENDING JSON RESPONSE TO BROWSER"
            );


            res.status(200);

            res.setHeader(
                "Content-Type",
                "application/json; charset=utf-8"
            );

            res.setHeader(
                "Cache-Control",
                "no-store"
            );


            return res.end(
                JSON.stringify(
                    responseBody
                )
            );

        } catch (error) {

            console.error(
                "================================="
            );

            console.error(
                "RESUME ANALYSIS ERROR"
            );

            console.error(
                error
            );

            console.error(
                "================================="
            );


            const errorBody = {
                message:
                    error.message ||
                    "Something went wrong while analyzing the resume."
            };


            res.status(500);

            res.setHeader(
                "Content-Type",
                "application/json; charset=utf-8"
            );

            res.setHeader(
                "Cache-Control",
                "no-store"
            );


            return res.end(
                JSON.stringify(
                    errorBody
                )
            );

        }

    }
);


/*
================================
UPLOAD ERROR HANDLER
================================
*/

app.use(
    (error, req, res, next) => {

        console.error(
            "Upload error:",
            error.message
        );


        if (
            error instanceof
            multer.MulterError
        ) {

            if (
                error.code ===
                "LIMIT_FILE_SIZE"
            ) {

                res.status(400);

                res.setHeader(
                    "Content-Type",
                    "application/json; charset=utf-8"
                );

                return res.end(
                    JSON.stringify({
                        message:
                            "File is too large. Maximum size is 10 MB."
                    })
                );

            }


            res.status(400);

            res.setHeader(
                "Content-Type",
                "application/json; charset=utf-8"
            );

            return res.end(
                JSON.stringify({
                    message:
                        error.message
                })
            );

        }


        if (
            error.message ===
            "Only PDF files are allowed."
        ) {

            res.status(400);

            res.setHeader(
                "Content-Type",
                "application/json; charset=utf-8"
            );

            return res.end(
                JSON.stringify({
                    message:
                        error.message
                })
            );

        }


        res.status(500);

        res.setHeader(
            "Content-Type",
            "application/json; charset=utf-8"
        );

        return res.end(
            JSON.stringify({
                message:
                    error.message ||
                    "Something went wrong."
            })
        );

    }
);


/*
================================
START SERVER
================================
*/

app.listen(
    PORT,
    () => {

        console.log(
            `Server is running on http://localhost:${PORT}`
        );

        console.log(
            "Resume Analyzer API is ready."
        );

    }
);