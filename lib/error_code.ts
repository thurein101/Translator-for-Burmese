/**
 * Normalized, user-safe error codes and Burmese messages.
 * Internal stack traces and provider credentials are never returned to clients.
 */
export const ErrorCodes = {
  VALIDATION_ERROR: {
    code: "VALIDATION_ERROR",
    message: "ထည့်သွင်းထားသော အချက်အလက်များ မမှန်ကန်ပါ။ ပြန်လည်စစ်ဆေးပါ။",
  },
  EMPTY_INPUT: {
    code: "EMPTY_INPUT",
    message: "ဘာသာပြန်ရန် စာသားကို ထည့်ပါ။",
  },
  INPUT_TOO_LONG: {
    code: "INPUT_TOO_LONG",
    message: "စာသား အလွန်ရှည်လွန်းပါသည်။ တိုတိုလေး ခွဲ၍ ထည့်ပါ။",
  },
  SAME_LANGUAGE: {
    code: "SAME_LANGUAGE",
    message: "မူရင်းဘာသာစကားနှင့် ပစ်မှတ်ဘာသာစကား မတူညီရပါ။",
  },
  UNSUPPORTED_LANGUAGE: {
    code: "UNSUPPORTED_LANGUAGE",
    message: "ဤဘာသာစကားကို မပံ့ပိုးနိုင်သေးပါ။",
  },
  PROVIDER_NOT_CONFIGURED: {
    code: "PROVIDER_NOT_CONFIGURED",
    message: "ဘာသာပြန်ဝန်ဆောင်မှုကို စနစ်တပ်ဆင်ရန် လိုအပ်ပါသည်။",
  },
  PROVIDER_AUTH: {
    code: "PROVIDER_AUTH",
    message: "ဘာသာပြန်ဝန်ဆောင်မှု အထောက်အထား မမှန်ကန်ပါ။ စနစ်စီမံချက်ကို စစ်ဆေးပါ။",
  },
  PROVIDER_UNAVAILABLE: {
    code: "PROVIDER_UNAVAILABLE",
    message: "ဘာသာပြန်ဝန်ဆောင်မှု ယာယီမရနိုင်ပါ။ နည်းနည်းစောင့်၍ ထပ်ကြိုးစားပါ။",
  },
  PROVIDER_TIMEOUT: {
    code: "PROVIDER_TIMEOUT",
    message: "တောင်းဆိုမှု အချိန်ပိုကြာသွားပါသည်။ ထပ်ကြိုးစားပါ။",
  },
  RATE_LIMITED: {
    code: "RATE_LIMITED",
    message: "အသုံးပြုမှု အကန့်အသတ်ပြည့်သွားပါသည်။ နည်းနည်းစောင့်၍ ထပ်ကြိုးစားပါ။",
  },
  REQUEST_TOO_LARGE: {
    code: "REQUEST_TOO_LARGE",
    message: "တောင်းဆိုမှု အရွယ်အစား အလွန်ကြီးလွန်းပါသည်။",
  },
  UNAUTHENTICATED: {
    code: "UNAUTHENTICATED",
    message: "ဤအချက်အလက်ကို ကြည့်ရန် အကောင့်ဝင်ရန် လိုအပ်ပါသည်။",
  },
  FORBIDDEN: {
    code: "FORBIDDEN",
    message: "ဤတောင်းဆိုမှုကို ခွင့်ပြုမထားပါ။",
  },
  AUTH_FAILED: {
    code: "AUTH_FAILED",
    message: "အကောင့်ဝင်ရန် မအောင်မြင်ပါ။ အီးမေးလ်နှင့် စကားဝှက်ကို ပြန်စစ်ပါ။",
  },
  NOT_FOUND: {
    code: "NOT_FOUND",
    message: "တောင်းဆိုထားသော အချက်အလက် မတွေ့ပါ။",
  },
  DATABASE_ERROR: {
    code: "DATABASE_ERROR",
    message: "ဒေတာသိမ်းဆည်းရန် ယာယီပြဿနာ ဖြစ်ပွားနေပါသည်။ ထပ်ကြိုးစားပါ။",
  },
  MICROPHONE_DENIED: {
    code: "MICROPHONE_DENIED",
    message: "မိုက်ခရိုဖုန်း အသုံးပြုခွင့် မရရှိပါ။ ဘရောင်ဇာ ခွင့်ပြုချက်ကို စစ်ဆေးပါ။",
  },
  MICROPHONE_NOT_FOUND: {
    code: "MICROPHONE_NOT_FOUND",
    message: "မိုက်ခရိုဖုန်း မတွေ့ပါ။ စက်ပစ္စည်း၏ မိုက်ခရိုဖုန်းကို စစ်ဆေးပါ။",
  },
  MICROPHONE_RECORDING_FAILED: {
    code: "MICROPHONE_RECORDING_FAILED",
    message: "မိုက်ခရိုဖုန်းဖြင့် အသံမှတ်သားရန် မအောင်မြင်ပါ။ ထပ်ကြိုးစားပါ။",
  },
  SPEECH_UNSUPPORTED: {
    code: "SPEECH_UNSUPPORTED",
    message: "ဤဘရောင်ဇာတွင် အသံဖမ်းခြင်းကို မပံ့ပိုးပါ။",
  },
  SPEECH_LANGUAGE_UNSUPPORTED: {
    code: "SPEECH_LANGUAGE_UNSUPPORTED",
    message: "ဤဘာသာစကားအတွက် အသံမှတ်သားခြင်း မရနိုင်သေးပါ။",
  },
  SPEECH_FAILED: {
    code: "SPEECH_FAILED",
    message: "အသံကို စာသားအဖြစ် ပြောင်းလဲရန် မအောင်မြင်ပါ။ ထပ်ကြိုးစားပါ။",
  },
  SPEECH_RETRY_WITH_SERVER: {
    code: "SPEECH_RETRY_WITH_SERVER",
    message:
      "အသံမှတ်သားရန် မအောင်မြင်ပါ။ ဆာဗာဖြင့် ထပ်မံကြိုးစားရန် မိုက်ခရိုဖုန်းကို ထပ်နှိပ်ပါ။",
  },
  TTS_UNSUPPORTED: {
    code: "TTS_UNSUPPORTED",
    message: "ဤဘာသာစကားအတွက် အသံထွက်ဖတ်ပြခြင်း မရနိုင်သေးပါ။",
  },
  INTERNAL_ERROR: {
    code: "INTERNAL_ERROR",
    message: "မမျှော်လင့်ထားသော အမှား ဖြစ်ပွားနေပါသည်။ နည်းနည်းစောင့်၍ ထပ်ကြိုးစားပါ။",
  },
} as const;

export type ErrorCodeKey = keyof typeof ErrorCodes;

export class AppError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly fieldErrors?: Record<string, string[] | undefined>;

  constructor(
    key: ErrorCodeKey,
    status = 400,
    fieldErrors?: Record<string, string[] | undefined>,
  ) {
    super(ErrorCodes[key].message);
    this.name = "AppError";
    this.code = ErrorCodes[key].code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}
