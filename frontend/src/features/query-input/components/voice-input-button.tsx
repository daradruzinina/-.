import React from "react";
import {
  isLikelyTouchPrimaryDevice,
  isSpeechRecognitionAvailable,
  transcribeVoice,
  VoiceInputError,
  VOICE_INPUT_UNSUPPORTED_MESSAGE,
} from "../services/voice-to-text";

type VoiceInputButtonProps = {
  onListening: () => void;
  onTranscribing: () => void;
  onReady: (text: string) => void;
  onError: (message: string) => void;
};

export function VoiceInputButton({
  onListening,
  onTranscribing,
  onReady,
  onError,
}: VoiceInputButtonProps) {
  const handleClick = async () => {
    if (!isSpeechRecognitionAvailable()) {
      onError(VOICE_INPUT_UNSUPPORTED_MESSAGE);
      return;
    }

    try {
      onListening();
      onTranscribing();
      const text = await transcribeVoice();
      onReady(text);
    } catch (error) {
      if (error instanceof VoiceInputError) {
        if (error.code === "permission_denied") {
          onError(error.message);
          return;
        }
        if (error.code === "empty_result" && isLikelyTouchPrimaryDevice()) {
          onError(VOICE_INPUT_UNSUPPORTED_MESSAGE);
          return;
        }
        onError(error.message);
        return;
      }

      onError(VOICE_INPUT_UNSUPPORTED_MESSAGE);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      style={{
        height: "44px",
        padding: "0 16px",
        borderRadius: "10px",
        border: "1px solid #d0d5dd",
        backgroundColor: "#ffffff",
        color: "#101828",
        fontSize: "15px",
        fontWeight: 500,
        cursor: "pointer",
      }}
    >
      Голосовой ввод
    </button>
  );
}
