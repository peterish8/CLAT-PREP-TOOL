"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Upload, Clock, BookOpen, Brain, Trophy, FileText, Timer, Target } from "lucide-react"
import { generateQuestions } from "./actions/generate-questions"

interface Question {
  question: string
  options: string[]
  correctAnswer: number
}

interface TestResult {
  wpm: number
  accuracy: number
  correctAnswers: number
  totalQuestions: number
  timeTaken: number
}

type Phase = "input" | "countdown" | "reading" | "quiz" | "results"

export default function ReadTestify() {
  const [phase, setPhase] = useState<Phase>("input")
  const [passage, setPassage] = useState("")
  const [countdown, setCountdown] = useState(3)
  const [readingTime, setReadingTime] = useState(0)
  const [questions, setQuestions] = useState<Question[]>([])
  const [userAnswers, setUserAnswers] = useState<number[]>([])
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [isGenerating, setIsGenerating] = useState(false)
  const [result, setResult] = useState<TestResult | null>(null)
  const [error, setError] = useState("")

  const startTimeRef = useRef<number>(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Timer effect for reading phase
  useEffect(() => {
    let interval: NodeJS.Timeout
    if (phase === "reading") {
      interval = setInterval(() => {
        setReadingTime((prev) => prev + 1)
      }, 1000)
    }
    return () => clearInterval(interval)
  }, [phase])

  // Countdown effect
  useEffect(() => {
    if (phase === "countdown" && countdown > 0) {
      const timer = setTimeout(() => {
        setCountdown((prev) => prev - 1)
      }, 1000)
      return () => clearTimeout(timer)
    } else if (phase === "countdown" && countdown === 0) {
      setPhase("reading")
      startTimeRef.current = Date.now()
      setReadingTime(0)
    }
  }, [phase, countdown])

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file && file.type === "text/plain") {
      const reader = new FileReader()
      reader.onload = (e) => {
        const content = e.target?.result as string
        setPassage(content)
      }
      reader.readAsText(file)
    } else {
      setError("Please upload a valid .txt file")
    }
  }

  const startTest = () => {
    if (!passage.trim()) {
      setError("Please provide a passage to start the test")
      return
    }
    setError("")
    setCountdown(3)
    setPhase("countdown")
  }

  const finishReading = async () => {
    setPhase("quiz")
    setIsGenerating(true)

    try {
      const generatedQuestions = await generateQuestions(passage)
      setQuestions(generatedQuestions)
      setUserAnswers(new Array(generatedQuestions.length).fill(-1))
      setError("") // Clear any previous errors
    } catch (err) {
      console.error("Question generation failed:", err)
      setError("Unable to generate questions. Please try again with a different passage.")
      setPhase("reading")
    } finally {
      setIsGenerating(false)
    }
  }

  const handleAnswerSelect = (questionIndex: number, answerIndex: number) => {
    const newAnswers = [...userAnswers]
    newAnswers[questionIndex] = answerIndex
    setUserAnswers(newAnswers)
  }

  const submitTest = () => {
    const correctAnswers = questions.reduce((count, question, index) => {
      return count + (userAnswers[index] === question.correctAnswer ? 1 : 0)
    }, 0)

    const wordCount = passage.trim().split(/\s+/).length
    const timeInMinutes = readingTime / 60
    const wpm = Math.round(wordCount / timeInMinutes)

    const testResult: TestResult = {
      wpm,
      accuracy: Math.round((correctAnswers / questions.length) * 100),
      correctAnswers,
      totalQuestions: questions.length,
      timeTaken: readingTime,
    }

    setResult(testResult)
    setPhase("results")
  }

  const resetTest = () => {
    setPhase("input")
    setPassage("")
    setCountdown(3)
    setReadingTime(0)
    setQuestions([])
    setUserAnswers([])
    setCurrentQuestion(0)
    setResult(null)
    setError("")
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, "0")}`
  }

  const allQuestionsAnswered = userAnswers.every((answer) => answer !== -1)

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">ReadTestify</h1>
          <p className="text-lg text-gray-600">CLAT PG Reading Comprehension Practice</p>
        </div>

        {/* Input Phase */}
        {phase === "input" && (
          <Card className="w-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Upload Your Passage
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="file-upload">Upload .txt file</Label>
                  <Input
                    id="file-upload"
                    type="file"
                    accept=".txt"
                    onChange={handleFileUpload}
                    ref={fileInputRef}
                    className="mt-1"
                  />
                </div>

                <div className="text-center text-gray-500">or</div>

                <div>
                  <Label htmlFor="passage-text">Paste your passage</Label>
                  <Textarea
                    id="passage-text"
                    placeholder="Paste your legal passage here..."
                    value={passage}
                    onChange={(e) => setPassage(e.target.value)}
                    className="min-h-[200px] mt-1"
                  />
                </div>
              </div>

              {error && <div className="text-red-600 text-sm">{error}</div>}

              <Button onClick={startTest} className="w-full" size="lg" disabled={!passage.trim()}>
                <Upload className="mr-2 h-4 w-4" />
                Start Test
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Countdown Phase */}
        {phase === "countdown" && (
          <Card className="w-full">
            <CardContent className="flex flex-col items-center justify-center py-20">
              <div className="text-8xl font-bold text-blue-600 mb-4">{countdown}</div>
              <p className="text-xl text-gray-600">Get ready to read...</p>
            </CardContent>
          </Card>
        )}

        {/* Reading Phase */}
        {phase === "reading" && (
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <CardTitle className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5" />
                    Reading Phase
                  </CardTitle>
                  <Badge variant="outline" className="flex items-center gap-1">
                    <Timer className="h-4 w-4" />
                    {formatTime(readingTime)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="prose max-w-none bg-white p-6 rounded-lg border max-h-96 overflow-y-auto">
                  <div className="whitespace-pre-wrap text-gray-800 leading-relaxed">{passage}</div>
                </div>
                <Button onClick={finishReading} className="w-full mt-4" size="lg">
                  <Clock className="mr-2 h-4 w-4" />
                  Done Reading
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Quiz Phase */}
        {phase === "quiz" && (
          <div className="space-y-4">
            {isGenerating ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-20">
                  <Brain className="h-12 w-12 text-blue-600 animate-pulse mb-4" />
                  <p className="text-xl text-gray-600">Generating questions...</p>
                  <p className="text-sm text-gray-500 mt-2">Creating CLAT PG-style comprehension questions</p>
                  <div className="mt-4 text-xs text-gray-400 text-center max-w-md">
                    <p>Using AI to analyze your passage and create relevant multiple-choice questions</p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader>
                  <div className="flex justify-between items-center">
                    <CardTitle className="flex items-center gap-2">
                      <Brain className="h-5 w-5" />
                      Quiz Phase
                    </CardTitle>
                    <Badge variant="outline">
                      {userAnswers.filter((a) => a !== -1).length}/{questions.length} answered
                    </Badge>
                  </div>
                  <Progress
                    value={(userAnswers.filter((a) => a !== -1).length / questions.length) * 100}
                    className="w-full"
                  />
                </CardHeader>
                <CardContent className="space-y-6">
                  {questions.map((question, qIndex) => (
                    <div key={qIndex} className="space-y-4 p-4 border rounded-lg">
                      <h3 className="font-semibold text-lg">
                        {qIndex + 1}. {question.question}
                      </h3>
                      <div className="space-y-2">
                        {question.options.map((option, oIndex) => (
                          <label
                            key={oIndex}
                            className={`flex items-center space-x-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                              userAnswers[qIndex] === oIndex ? "bg-blue-50 border-blue-300" : "hover:bg-gray-50"
                            }`}
                          >
                            <input
                              type="radio"
                              name={`question-${qIndex}`}
                              value={oIndex}
                              checked={userAnswers[qIndex] === oIndex}
                              onChange={() => handleAnswerSelect(qIndex, oIndex)}
                              className="text-blue-600"
                            />
                            <span className="text-gray-700">{option}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}

                  <Button onClick={submitTest} className="w-full" size="lg" disabled={!allQuestionsAnswered}>
                    <Target className="mr-2 h-4 w-4" />
                    Submit Test
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Results Phase */}
        {phase === "results" && result && (
          <Card className="w-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5" />
                Test Results
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-4 text-center">
                    <div className="text-2xl font-bold text-blue-600">{result.wpm}</div>
                    <div className="text-sm text-gray-600">Words per Minute</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 text-center">
                    <div className="text-2xl font-bold text-green-600">{result.accuracy}%</div>
                    <div className="text-sm text-gray-600">Accuracy</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 text-center">
                    <div className="text-2xl font-bold text-purple-600">
                      {result.correctAnswers}/{result.totalQuestions}
                    </div>
                    <div className="text-sm text-gray-600">Correct Answers</div>
                  </CardContent>
                </Card>
              </div>

              <Separator />

              <div className="space-y-4">
                <h3 className="font-semibold text-lg">Detailed Review</h3>
                {questions.map((question, index) => (
                  <div key={index} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="font-medium">
                        {index + 1}. {question.question}
                      </h4>
                      <Badge variant={userAnswers[index] === question.correctAnswer ? "default" : "destructive"}>
                        {userAnswers[index] === question.correctAnswer ? "Correct" : "Incorrect"}
                      </Badge>
                    </div>
                    <div className="text-sm text-gray-600">
                      <p>Your answer: {question.options[userAnswers[index]] || "Not answered"}</p>
                      <p>Correct answer: {question.options[question.correctAnswer]}</p>
                    </div>
                  </div>
                ))}
              </div>

              <Button onClick={resetTest} className="w-full" size="lg">
                Take Another Test
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
