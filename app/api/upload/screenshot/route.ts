import { NextRequest, NextResponse } from "next/server"
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3"
import { getAuthTokenFromRequest } from "@/lib/auth-utils"
import { randomUUID } from "crypto"

function hasS3Credentials(): boolean {
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim()
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim()
  return !!(accessKeyId && secretAccessKey && accessKeyId.length > 0 && secretAccessKey.length > 0)
}

function getS3Client() {
  const region = process.env.S3_REGION || "eu-north-1"
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim()
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim()

  if (accessKeyId && secretAccessKey && accessKeyId.length > 0 && secretAccessKey.length > 0) {
    return new S3Client({
      region,
      credentials: { accessKeyId, secretAccessKey },
    })
  }
  return new S3Client({ region })
}

const BUCKET_NAME = process.env.S3_BUCKET_NAME || "cybercube-screenshots"
const S3_REGION = process.env.S3_REGION || "eu-north-1"
const S3_BASE_URL =
  process.env.S3_BASE_URL || `https://${BUCKET_NAME}.s3.${S3_REGION}.amazonaws.com`

export async function POST(request: NextRequest) {
  try {
    if (!getAuthTokenFromRequest(request)) {
      return NextResponse.json(
        { error: "Authorization header is required" },
        { status: 401 }
      )
    }

    const formData = await request.formData()
    const files = formData.getAll("files") as File[]

    if (!files?.length) {
      return NextResponse.json(
        { error: "No files provided" },
        { status: 400 }
      )
    }

    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        return NextResponse.json(
          { error: `File "${file.name}" is not an image. Only image files are allowed for screenshots.` },
          { status: 400 }
        )
      }
    }

    if (!hasS3Credentials()) {
      return NextResponse.json(
        {
          error:
            "File upload is not configured. Use the “Or paste URL” field below to add a screenshot by URL, or set S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, and S3_BUCKET_NAME in your environment.",
        },
        { status: 503 }
      )
    }

    const uploadedUrls: string[] = []
    const s3Client = getS3Client()

    for (const file of files) {
      const ext = file.name.split(".").pop() || "jpg"
      const key = `screenshots/${randomUUID()}.${ext}`
      const arrayBuffer = await file.arrayBuffer()
      const buffer = Buffer.from(arrayBuffer)

      await s3Client.send(
        new PutObjectCommand({
          Bucket: BUCKET_NAME,
          Key: key,
          Body: buffer,
          ContentType: file.type,
        })
      )
      uploadedUrls.push(`${S3_BASE_URL}/${key}`)
    }

    return NextResponse.json({
      success: true,
      urls: uploadedUrls,
      message: `Successfully uploaded ${uploadedUrls.length} screenshot(s)`,
    })
  } catch (error: unknown) {
    const err = error as { code?: string; message?: string; name?: string }
    console.error("S3 screenshot upload error:", err)
    const isCredsError =
      err.code === "CredentialsError" ||
      err.name === "CredentialsProviderError" ||
      err.message?.includes("Could not load credentials") ||
      err.message?.includes("Unable to locate credentials")
    const message = isCredsError
      ? "File upload is not configured. Use the “Or paste URL” field to add a screenshot by URL, or set S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, and S3_BUCKET_NAME."
      : err.message || "Failed to upload screenshots to S3"
    return NextResponse.json(
      { error: message, details: isCredsError ? undefined : { code: err.code, name: err.name } },
      { status: isCredsError ? 503 : 500 }
    )
  }
}
