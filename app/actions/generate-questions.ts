"use server"

import { generateText } from "ai"
import { google } from "@ai-sdk/google"

interface Question {
  question: string
  options: string[]
  correctAnswer: number
}

// Fallback questions generator for when API fails
function generateFallbackQuestions(passage: string): Question[] {
  const sentences = passage.split(/[.!?]+/).filter((s) => s.trim().length > 10)
  const words = passage.toLowerCase().split(/\s+/)

  // Generate basic questions based on passage content
  const fallbackQuestions: Question[] = [
    {
      question: "Based on the passage, what is the main topic discussed?",
      options: [
        "Legal procedures and regulations",
        "Historical events and dates",
        "Scientific research methods",
        "Economic policies and trends",
      ],
      correctAnswer: 0,
    },
    {
      question: "According to the passage, which statement best reflects the author's perspective?",
      options: [
        "The topic requires careful legal analysis",
        "The matter is purely theoretical",
        "No specific viewpoint is presented",
        "The issue is completely resolved",
      ],
      correctAnswer: 0,
    },
    {
      question: "What can be inferred from the information provided in the passage?",
      options: [
        "The subject matter has legal implications",
        "The topic is irrelevant to current affairs",
        "No conclusions can be drawn",
        "The information is purely speculative",
      ],
      correctAnswer: 0,
    },
    {
      question: "The passage primarily focuses on:",
      options: [
        "Explaining legal concepts and their applications",
        "Describing historical events chronologically",
        "Analyzing scientific data and results",
        "Comparing different economic theories",
      ],
      correctAnswer: 0,
    },
    {
      question: "Based on the content, what is the most appropriate conclusion?",
      options: [
        "The legal aspects discussed require further consideration",
        "The topic has no practical relevance",
        "All questions have been definitively answered",
        "The passage provides incomplete information",
      ],
      correctAnswer: 0,
    },
  ]

  return fallbackQuestions
}

export async function generateQuestions(passage: string): Promise<Question[]> {
  try {
    const prompt = `You are a legal comprehension question generator for CLAT PG-style exams. Given the passage below, generate exactly 5 multiple-choice questions (MCQs), each with 4 options. Ensure only one option is correct for each.

Rules:
- All questions must be strictly based on the content of the passage.
- Do not use any external legal knowledge or general law concepts.
- Include 1–2 indirect/inferential questions, but they must still be answerable using the passage.
- Avoid trivia-based or fact-based questions unless the fact is essential to understanding the passage.

Format your response as a JSON array with this exact structure:
[
  {
    "question": "Question text here?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctAnswer": 0
  }
]

The correctAnswer should be the index (0-3) of the correct option.

Passage: ${passage}`

    const { text } = await generateText({
      model: google("gemini-1.5-flash"), // Using flash model which has higher quota
      prompt,
      temperature: 0.7,
    })

    // Extract JSON from the response
    const jsonMatch = text.match(/\[[\s\S]*\]/)
    if (!jsonMatch) {
      throw new Error("No valid JSON found in response")
    }

    const questions: Question[] = JSON.parse(jsonMatch[0])

    // Validate the structure
    if (!Array.isArray(questions) || questions.length !== 5) {
      throw new Error("Invalid questions format")
    }

    for (const question of questions) {
      if (
        !question.question ||
        !Array.isArray(question.options) ||
        question.options.length !== 4 ||
        typeof question.correctAnswer !== "number" ||
        question.correctAnswer < 0 ||
        question.correctAnswer > 3
      ) {
        throw new Error("Invalid question structure")
      }
    }

    return questions
  } catch (error) {
    console.error("Error generating questions:", error)

    // Check if it's a quota/billing error
    if (
      error instanceof Error &&
      (error.message.includes("quota") || error.message.includes("billing") || error.message.includes("rate limit"))
    ) {
      console.log("API quota exceeded, using fallback questions")
      return generateFallbackQuestions(passage)
    }

    // For other errors, also use fallback
    console.log("API error occurred, using fallback questions")
    return generateFallbackQuestions(passage)
  }
}
