import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireRole } from "@/lib/auth"
import { mapErrorToResponse } from "@/lib/api-utils"

type SurveyType = "BUYER" | "SELLER"

interface SurveyAnswer {
  questionId: string
  answerText?: string
  selectedOptions?: string[]
}

interface SurveySubmission {
  surveyType: SurveyType
  respondentEmail?: string
  respondentName?: string
  isAnonymous?: boolean
  answers: SurveyAnswer[]
}

export async function POST(request: NextRequest) {
  try {
    const body: SurveySubmission = await request.json()
    const { surveyType, respondentEmail, respondentName, isAnonymous = true, answers } = body

    if (surveyType !== "BUYER" && surveyType !== "SELLER") {
      return NextResponse.json({ error: "Invalid surveyType" }, { status: 400 })
    }
    if (!Array.isArray(answers) || answers.length === 0 || answers.length > 100) {
      return NextResponse.json({ error: "answers must be a non-empty array (max 100)" }, { status: 400 })
    }

    const ipAddress =
      request.headers.get("x-forwarded-for") ||
      request.headers.get("x-real-ip") ||
      "unknown"

    const userAgent = request.headers.get("user-agent") || "unknown"

    const surveyResponse = await prisma.surveyResponse.create({
      data: {
        surveyType,
        respondentEmail: isAnonymous ? null : respondentEmail,
        respondentName: isAnonymous ? null : respondentName,
        isAnonymous,
        ipAddress,
        userAgent,
        completedAt: new Date(),
      },
    })

    const answerPromises = answers.map((answer) =>
      prisma.surveyAnswer.create({
        data: {
          responseId: surveyResponse.id,
          questionId: answer.questionId,
          answerText: answer.answerText,
          selectedOptions: Array.isArray(answer.selectedOptions) ? answer.selectedOptions : [],
        },
      })
    )

    await Promise.all(answerPromises)

    return NextResponse.json(
      {
        success: true,
        responseId: surveyResponse.id,
        message: "Survey submitted successfully",
      },
      { status: 201 }
    )
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: "survey.POST" })
    return NextResponse.json({ error: message }, { status })
  }
}

export async function GET(request: NextRequest) {
  try {
    await requireRole(["ADMIN", "SUPER_ADMIN"])

    const { searchParams } = new URL(request.url)
    const surveyType = searchParams.get("surveyType") as SurveyType
    const rawPage = Number.parseInt(searchParams.get("page") || "1", 10)
    const rawLimit = Number.parseInt(searchParams.get("limit") || "10", 10)
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 10

    if (surveyType !== "BUYER" && surveyType !== "SELLER") {
      return NextResponse.json({ error: "Valid surveyType parameter (BUYER or SELLER) is required" }, { status: 400 })
    }

    const where = { surveyType }

    const [responses, total] = await Promise.all([
      prisma.surveyResponse.findMany({
        where,
        include: {
          answers: {
            include: {
              question: true,
            },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.surveyResponse.count({ where }),
    ])

    return NextResponse.json({
      responses,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: "survey.GET" })
    return NextResponse.json({ error: message }, { status })
  }
}
