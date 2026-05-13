// ==========================
// BACKEND - audio_controller.js
// ==========================

const { exec } = require("child_process");
const fs = require("fs");
const { Ollama } = require("ollama");

const ollama = new Ollama({
  host: "http://127.0.0.1:11434",
});

// 🧠 VALID MEDICAL CHECK
function isValidMedicalText(text) {
  const lower = text.toLowerCase();

  const keywords = [
    "fever",
    "pain",
    "cough",
    "cold",
    "tablet",
    "medicine",
    "dose",
    "paracetamol",
    "dolo",
    "बुखार",
    "दर्द",
    "खांसी",
  ];

  return keywords.some((k) => lower.includes(k));
}

// 🤖 AI EXTRACTION
async function extractPrescriptionAI(text) {

  const prompt = `
You are a medical AI assistant.

Analyze the medical conversation and extract:

- symptoms
- medicines
- dosage
- advice

STRICT RULES:
1. Return ONLY pure JSON
2. No explanation
3. No markdown
4. No extra text
5. No \`\`\`
6. If data missing return empty array

FORMAT:

{
  "symptoms": [],
  "medicines": [],
  "dosage": [],
  "advice": []
}

Conversation:
"${text}"
`;

  const response = await ollama.chat({
    model: "mistral",
    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],
  });

  const raw = response.message.content;

  const cleaned = raw
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();

  return cleaned;
}

// 🚀 MAIN API
exports.uploadAudio = async (req, res) => {

  try {

    console.log("🎤 FILE:", req.file);

    const filePath = req.file.path;

    exec(
      `python3 transcribe.py ${filePath}`,
      async (err, stdout, stderr) => {

        try {

          if (err) {
            console.error("❌ PYTHON ERROR:", err);

            return res.status(500).json({
              message: "Transcription error",
            });
          }

          if (stderr) {
            console.log("⚠️ STDERR:", stderr);
          }

          const originalText = stdout.trim();

          console.log("🧠 ORIGINAL:", originalText);

          // ❌ invalid speech
          if (
            originalText.length < 10 ||
            !isValidMedicalText(originalText)
          ) {

            fs.unlinkSync(filePath);

            return res.json({
              success: true,
              text: originalText,
              translatedText: "",
              prescription: JSON.stringify({
                symptoms: [],
                medicines: [],
                dosage: [],
                advice: [
                  "Invalid medical speech, please speak clearly",
                ],
              }),
            });
          }

          // 🤖 AI PRESCRIPTION
          const aiResponse =
            await extractPrescriptionAI(originalText);

          console.log("🤖 AI:", aiResponse);

          fs.unlinkSync(filePath);

          res.json({
            success: true,
            text: originalText,
            translatedText: originalText,
            prescription: aiResponse,
          });

        } catch (innerError) {

          console.error("❌ INNER ERROR:", innerError);

          res.status(500).json({
            message: "AI processing error",
          });
        }
      }
    );

  } catch (error) {

    console.error("❌ SERVER ERROR:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};
// const { exec } = require("child_process");
// const fs = require("fs");
// const stringSimilarity = require("string-similarity");

// // 💊 MASTER MEDICINE DB
// const MEDICINE_DB = [
//   "paracetamol",
//   "dolo",
//   "crocin",
//   "ibuprofen",
//   "combiflam",
//   "azithromycin",
//   "amoxicillin",
//   "cetirizine",
//   "pantoprazole",
// ];

// // 🔥 FUZZY MATCH
// function matchMedicine(word) {
//   const matches = stringSimilarity.findBestMatch(word, MEDICINE_DB);

//   if (matches.bestMatch.rating > 0.5) {
//     return matches.bestMatch.target;
//   }

//   return null;
// }

// function isValidMedicalText(text) {
//   const lower = text.toLowerCase();

//   const keywords = [
//     "fever", "pain", "cough", "cold",
//     "tablet", "medicine", "dose",
//     "बुखार", "दर्द", "खांसी",
//     "tablet", "dolo", "paracetamol"
//   ];

//   return keywords.some((k) => lower.includes(k));
// }

// // 🧠 SMART EXTRACTOR
// function extractPrescription(text) {
//   const lower = text.toLowerCase();

//   // 🧠 symptoms
//   const symptoms = [];
//   if (lower.includes("fever") || lower.includes("बुखार")) symptoms.push("fever");
//   if (lower.includes("cough") || lower.includes("खांसी")) symptoms.push("cough");
//   if (lower.includes("cold") || lower.includes("जुकाम")) symptoms.push("cold");
//   if (lower.includes("pain") || lower.includes("दर्द")) symptoms.push("pain");

//   // 💊 MEDICINES (FUZZY + MULTIPLE)
//   const words = lower.split(/\s+/);
//   const medicines = [];

//   words.forEach((word) => {
//     const clean = word.replace(/[^a-zA-Z]/g, "");

//     if (!clean) return;

//     const match = matchMedicine(clean);

//     if (match && !medicines.includes(match)) {
//       medicines.push(match);
//     }
//   });

//   // 💉 DOSAGE
//   const dosage = [];
//   if (lower.includes("once") || lower.includes("एक बार")) dosage.push("Once daily");
//   if (lower.includes("twice") || lower.includes("दो बार")) dosage.push("Twice daily");
//   if (lower.includes("thrice") || lower.includes("तीन बार")) dosage.push("Thrice daily");

//   // 🥗 ADVICE
//   const advice = [];

//   if (lower.includes("avoid") || lower.includes("परहेज")) {
//     if (lower.includes("cold") || lower.includes("ठंडी")) {
//       advice.push("Avoid cold drinks");
//     }
//     if (lower.includes("oily") || lower.includes("तला")) {
//       advice.push("Avoid oily food");
//     }
//     if (lower.includes("spicy") || lower.includes("मसालेदार")) {
//       advice.push("Avoid spicy food");
//     }
//   }

//   // 🔥 fallback
//   if (!symptoms.length && !medicines.length) {
//     advice.push("Please speak clearly or provide proper medical input");
//   }

//   return {
//     symptoms,
//     medicines,
//     dosage,
//     advice,
//   };
// }

// // 🌐 translation (skip for now)
// function translateToEnglish(text) {
//   return text;
// }

// exports.uploadAudio = async (req, res) => {
//   try {
//     console.log("🎤 File received:", req.file);

//     const filePath = req.file.path;

//     exec(`python3 transcribe.py ${filePath}`, (err, stdout, stderr) => {
//       if (err) {
//         console.error("❌ PYTHON ERROR:", err);
//         return res.status(500).json({ message: "Transcription error" });
//       }

//       if (stderr) {
//         console.error("⚠️ STDERR:", stderr);
//       }

//      const originalText = stdout.trim();
//      if (originalText.length < 10) {
//   return res.json({
//     success: true,
//     text: originalText,
//     translatedText: "",
//     prescription: JSON.stringify({
//       symptoms: [],
//       medicines: [],
//       dosage: [],
//       advice: ["Audio too short or unclear"]
//     }),
//   });
// }

// if (!isValidMedicalText(originalText)) {
//   return res.json({
//     success: true,
//     text: originalText,
//     translatedText: "",
//     prescription: JSON.stringify({
//       symptoms: [],
//       medicines: [],
//       dosage: [],
//       advice: ["Invalid medical speech, please speak clearly"]
//     }),
//   });
// }

//       console.log("🧠 ORIGINAL:", originalText);

//       const translatedText = translateToEnglish(originalText);

//       const prescription = extractPrescription(translatedText);

//       console.log("💊 PRESCRIPTION:", prescription);

//       fs.unlinkSync(filePath);

//       res.json({
//         success: true,
//         text: originalText,
//         translatedText,
//         prescription: JSON.stringify(prescription),
//       });
//     });

//   } catch (error) {
//     console.error("❌ ERROR:", error);
//     res.status(500).json({ message: "Server error" });
//   }
// };
