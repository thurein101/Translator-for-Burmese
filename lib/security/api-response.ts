import { NextResponse } from "next/server";
import { AppError, ErrorCodes } from "@/lib/error_code";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json(
    { success: true, data },
    { status, headers: NO_STORE_HEADERS },
  );
}

export function apiError(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        success: false,
        code: error.code,
        error: error.message,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
      },
      { status: error.status, headers: NO_STORE_HEADERS },
    );
  }

  console.error("[api] unexpected error", {
    name: error instanceof Error ? error.name : "UnknownError",
  });

  return NextResponse.json(
    {
      success: false,
      code: ErrorCodes.INTERNAL_ERROR.code,
      error: ErrorCodes.INTERNAL_ERROR.message,
    },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}
