// Server-side configuration helpers. Import only from Server Components,
// Server Actions, or Route Handlers.

export type GoogleCloudConfig = {
  projectId: string;
  location: string;
  credentialsPath?: string;
};

export type MyMemoryConfig = {
  email?: string;
};

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Google Cloud config is used by Speech-to-Text (voice fallback).
 * Missing config returns null so the app boots and speech reports a clear error.
 */
export function getGoogleCloudConfig(): GoogleCloudConfig | null {
  const projectId = clean(process.env.GOOGLE_CLOUD_PROJECT_ID);
  if (!projectId) return null;

  return {
    projectId,
    // asia-southeast1 supports my-MM, en-US, th-TH, vi-VN, ko-KR, ja-JP (chirp_2)
    location: clean(process.env.GOOGLE_CLOUD_LOCATION) ?? "asia-southeast1",
    credentialsPath: clean(process.env.GOOGLE_APPLICATION_CREDENTIALS),
  };
}

/**
 * Optional MyMemory contact email for higher free quota (up to 50k chars/day).
 * Translation works without it (5k chars/day anonymous limit).
 */
export function getMyMemoryConfig(): MyMemoryConfig | null {
  const email = clean(process.env.MYMEMORY_EMAIL);
  return email ? { email } : null;
}

export function getGoogleOAuthConfig():
  | { clientId: string; clientSecret: string }
  | null {
  const clientId = clean(process.env.GOOGLE_CLIENT_ID);
  const clientSecret = clean(process.env.GOOGLE_CLIENT_SECRET);
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function getAuthBaseUrl(): string {
  return clean(process.env.BETTER_AUTH_URL) ?? "http://localhost:3000";
}

export function hasDatabaseUrl(): boolean {
  return Boolean(clean(process.env.DATABASE_URL));
}
