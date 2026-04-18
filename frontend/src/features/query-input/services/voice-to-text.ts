type VoiceErrorCode = "permission_denied" | "empty_result" | "api_error";

export class VoiceInputError extends Error {
  constructor(public readonly code: VoiceErrorCode, message: string) {
    super(message);
    this.name = "VoiceInputError";
  }
}

type SpeechRecognitionErrorCode =
  | "not-allowed"
  | "service-not-allowed"
  | "aborted"
  | "audio-capture"
  | "network"
  | "no-speech"
  | string;

type SpeechRecognitionResultLike = {
  transcript?: string;
};

type SpeechRecognitionAlternativeListLike = {
  [index: number]: SpeechRecognitionResultLike | undefined;
};

type SpeechRecognitionResultListLike = {
  [index: number]: SpeechRecognitionAlternativeListLike | undefined;
};

type SpeechRecognitionEventLike = {
  results?: SpeechRecognitionResultListLike;
};

type SpeechRecognitionErrorEventLike = {
  error: SpeechRecognitionErrorCode;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type BrowserWindowWithSpeech = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

/** Сообщение, если Web Speech API нет или голос на устройстве ненадёжен (MVP). */
export const VOICE_INPUT_UNSUPPORTED_MESSAGE =
  "Голосовой ввод может не поддерживаться в этом браузере. Используйте текстовый ввод.";

export function isSpeechRecognitionAvailable(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const w = window as BrowserWindowWithSpeech;
  return Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition);
}

/** Грубая эвристика «мобильный / тач» — для подсказки при пустом результате. */
export function isLikelyTouchPrimaryDevice(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.matchMedia("(pointer: coarse)").matches;
  } catch {
    return false;
  }
}

const VOICE_LOG = "[voice]";

function logVoiceFailure(reason: string, detail?: unknown): void {
  console.error(VOICE_LOG, "voice input failed:", reason, detail !== undefined ? detail : "");
}

export async function transcribeVoice(): Promise<string> {
  const browserWindow = window as BrowserWindowWithSpeech;
  const hasStandard = Boolean(browserWindow.SpeechRecognition);
  const hasWebkit = Boolean(browserWindow.webkitSpeechRecognition);
  const RecognitionClass =
    browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition;

  console.log(VOICE_LOG, "SpeechRecognition API:", {
    SpeechRecognition: hasStandard,
    webkitSpeechRecognition: hasWebkit,
    selected: hasStandard ? "SpeechRecognition" : hasWebkit ? "webkitSpeechRecognition" : "none",
  });

  if (!RecognitionClass) {
    logVoiceFailure("no_speech_recognition_api", { hasStandard, hasWebkit });
    throw new VoiceInputError("api_error", VOICE_INPUT_UNSUPPORTED_MESSAGE);
  }

  return new Promise<string>((resolve, reject) => {
    const recognition = new RecognitionClass();
    recognition.lang = "ru-RU";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    let hasResult = false;
    let isSettled = false;

    recognition.onstart = () => {
      console.log(VOICE_LOG, "onstart: recognition session started");
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      if (isSettled) {
        return;
      }

      const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? "";
      hasResult = transcript.length > 0;
      console.log(VOICE_LOG, "onresult:", { transcript, transcriptLength: transcript.length });

      if (!hasResult) {
        isSettled = true;
        logVoiceFailure("empty_transcript_in_onresult");
        reject(
          new VoiceInputError(
            "empty_result",
            "Речь не распознана. Попробуйте ещё раз или введите текст вручную.",
          ),
        );
        return;
      }

      isSettled = true;
      console.log(VOICE_LOG, "success:", transcript);
      resolve(transcript);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (isSettled) {
        return;
      }

      console.error(VOICE_LOG, "onerror:", { code: event.error });

      const code =
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "permission_denied"
          : "api_error";

      if (code === "permission_denied") {
        isSettled = true;
        logVoiceFailure("permission_denied", event.error);
        reject(
          new VoiceInputError(
            code,
            "Нет доступа к микрофону. Разрешите доступ или введите текст вручную.",
          ),
        );
        return;
      }

      isSettled = true;
      logVoiceFailure("recognition_error", event.error);
      reject(new VoiceInputError(code, VOICE_INPUT_UNSUPPORTED_MESSAGE));
    };

    recognition.onend = () => {
      console.log(VOICE_LOG, "onend:", { hasResult, isSettled });
      if (!hasResult && !isSettled) {
        isSettled = true;
        logVoiceFailure("onend_without_result");
        reject(
          new VoiceInputError(
            "empty_result",
            "Речь не распознана. Попробуйте ещё раз или введите текст вручную.",
          ),
        );
      }
    };

    console.log(VOICE_LOG, "calling recognition.start()");
    recognition.start();
  });
}
