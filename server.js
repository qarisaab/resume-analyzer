const express = require("express");
const cors = require("cors");
const multer = require("multer");
const dotenv = require("dotenv");
const { GoogleGenAI } = require("@google/genai");

dotenv.config();

const app = express();

const PORT = process.env.PORT || 3000;

// -----------------------------------
// File upload
// -----------------------------------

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

// -----------------------------------
// Gemini
// -----------------------------------

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

// -----------------------------------
// Middleware
// -----------------------------------

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));
app.get("/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        service: "resume-analyzer",
        timestamp: new Date().toISOString()
    });
});

// ===================================
// RESUME ANALYSIS
// ===================================

app.post(
    "/upload",
    upload.single("resume"),
    async (req, res) => {

        try {

            // -----------------------------------
            // 1. Check resume
            // -----------------------------------

            if (!req.file) {
                return res.status(400).json({
                    message: "Please upload a resume."
                });
            }


            // -----------------------------------
            // 2. Get job description
            // -----------------------------------

            const jobDescription =
                req.body.jobDescription?.trim();


            if (!jobDescription) {
                return res.status(400).json({
                    message: "Please provide a job description."
                });
            }


            console.log(
                "File received:",
                req.file.originalname
            );

            console.log(
                "Job description received."
            );


            // -----------------------------------
            // 3. Load PDF.js
            // -----------------------------------

            const pdfjsLib = await import(
                "pdfjs-dist/legacy/build/pdf.mjs"
            );


            // -----------------------------------
            // 4. Read PDF
            // -----------------------------------

            const pdf =
                await pdfjsLib.getDocument({
                    data: new Uint8Array(
                        req.file.buffer
                    ),
                    disableWorker: true
                }).promise;


            // -----------------------------------
            // 5. Extract resume text
            // -----------------------------------

            let resumeText = "";


            for (
                let pageNumber = 1;
                pageNumber <= pdf.numPages;
                pageNumber++
            ) {

                const page =
                    await pdf.getPage(pageNumber);

                const content =
                    await page.getTextContent();

                const pageText =
                    content.items
                        .map(item => item.str)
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


            // -----------------------------------
            // 6. Gemini analysis
            // -----------------------------------

            const prompt = `

You are an expert resume reviewer, ATS specialist,
technical recruiter, and hiring manager.

Your task is to analyze a candidate's resume
against a specific job description.

IMPORTANT:

Judge ONLY what is actually supported by the
resume.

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

- matchedSkills should contain important skills, technologies,
  tools, qualifications, or competencies that appear in BOTH
  the resume and the job description

- Look carefully for direct matches and obvious equivalent
  terminology. For example, "REST API" and "RESTful APIs"
  can be considered the same skill.

- Do NOT require the wording to be perfectly identical.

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


            const response =
                await ai.models.generateContent({

                    model: "gemini-3.6-flash",

                    config: {
                        responseMimeType:
                            "application/json"
                    },

                    contents: prompt
                });


            // -----------------------------------
            // 7. Get Gemini response
            // -----------------------------------

            const rawText =
                response.text.trim();


            console.log(
                "========== RAW GEMINI RESPONSE =========="
            );

            console.log(rawText);

            console.log(
                "========================================="
            );


            // -----------------------------------
            // 8. Clean response
            // -----------------------------------

            let cleanedText =
                rawText
                    .replace(/^```json\s*/i, "")
                    .replace(/^```\s*/i, "")
                    .replace(/\s*```$/i, "")
                    .trim();


            // -----------------------------------
            // 9. Find JSON
            // -----------------------------------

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


            // -----------------------------------
            // 10. Parse JSON
            // -----------------------------------

            let analysis;


            try {

                analysis =
                    JSON.parse(cleanedText);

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


            // -----------------------------------
            // 11. Validate structure
            // -----------------------------------

            if (
                typeof analysis.score !== "number" ||
                typeof analysis.atsScore !== "number" ||
                typeof analysis.matchPercentage !== "number" ||
                typeof analysis.summary !== "string" ||
                !Array.isArray(analysis.strengths) ||
                !Array.isArray(analysis.weaknesses) ||
                !Array.isArray(analysis.improvements) ||
                !Array.isArray(analysis.matchedSkills) ||
                !Array.isArray(analysis.missingSkills) ||
                !Array.isArray(analysis.keywordSuggestions)
            ) {

                throw new Error(
                    "Gemini returned an unexpected analysis format."
                );
            }


            // -----------------------------------
            // 12. Keep scores between 0 and 100
            // -----------------------------------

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


            // -----------------------------------
            // 13. Ensure arrays exist
            // -----------------------------------

            analysis.strengths =
                analysis.strengths.slice(0, 3);

            analysis.weaknesses =
                analysis.weaknesses.slice(0, 3);

            analysis.improvements =
                analysis.improvements.slice(0, 5);


            // -----------------------------------
            // 14. Log final analysis
            // -----------------------------------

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


            // -----------------------------------
            // 15. Send to frontend
            // -----------------------------------

            return res.status(200).json({

                message:
                    "Resume analyzed successfully",

                analysis:
                    analysis

            });


        } catch (error) {

            console.error(
                "================================="
            );

            console.error(
                "RESUME ANALYSIS ERROR"
            );

            console.error(error);

            console.error(
                "================================="
            );


            return res.status(500).json({

                message:
                    error.message ||
                    "Something went wrong while analyzing the resume."

            });
        }
    }
);


// ===================================
// ERROR HANDLER
// ===================================

app.use(
    (error, req, res, next) => {

        console.error(
            "Upload error:",
            error.message
        );


        if (
            error instanceof multer.MulterError
        ) {

            if (
                error.code === "LIMIT_FILE_SIZE"
            ) {

                return res.status(400).json({

                    message:
                        "File is too large. Maximum size is 10 MB."

                });
            }


            return res.status(400).json({

                message:
                    error.message

            });
        }


        if (
            error.message ===
            "Only PDF files are allowed."
        ) {

            return res.status(400).json({

                message:
                    error.message

            });
        }


        return res.status(500).json({

            message:
                error.message ||
                "Something went wrong."

        });
    }
);


// ===================================
// START SERVER
// ===================================

app.listen(
    PORT,
    () => {

        console.log(
            `Server is running on http://localhost:${PORT}`
        );

    }
);
