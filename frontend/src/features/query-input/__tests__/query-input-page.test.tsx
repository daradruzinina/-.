import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as queryUnderstanding from "../../query-understanding/parse-query";
import { parseQueryRemote } from "../../query-understanding/parse-query-remote";
import { QueryInputPage } from "../query-input-page";
import { submitQuery } from "../services/query-submit";
import { transcribeVoice } from "../services/voice-to-text";

vi.mock("../../query-understanding/parse-query-remote", () => ({
  parseQueryRemote: vi.fn(),
}));

vi.mock("../services/query-submit", () => ({
  submitQuery: vi.fn(),
}));

vi.mock("../services/voice-to-text", () => ({
  transcribeVoice: vi.fn(),
  VoiceInputError: class VoiceInputError extends Error {
    constructor(
      public code: string,
      message: string,
    ) {
      super(message);
    }
  },
  isSpeechRecognitionAvailable: vi.fn(() => true),
  isLikelyTouchPrimaryDevice: vi.fn(() => false),
  VOICE_INPUT_UNSUPPORTED_MESSAGE:
    "Голосовой ввод может не поддерживаться в этом браузере. Используйте текстовый ввод.",
}));

describe("QueryInputPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(parseQueryRemote).mockResolvedValue(null);
  });

  afterEach(() => {
    cleanup();
  });

  it("пользователь может ввести текст", () => {
    render(<QueryInputPage />);

    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "тихая кофейня для работы" } });

    expect((input as HTMLTextAreaElement).value).toBe("тихая кофейня для работы");
  });

  it("кнопка отправки активна только при валидном тексте", () => {
    render(<QueryInputPage />);

    const input = screen.getByRole("textbox");
    const submitButton = screen.getByRole("button", { name: "Найти" });

    expect((submitButton as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(input, { target: { value: "   " } });
    expect((submitButton as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(input, { target: { value: "место с видом" } });
    expect((submitButton as HTMLButtonElement).disabled).toBe(false);
  });

  it("пользователь может использовать голосовой ввод", async () => {
    vi.mocked(transcribeVoice).mockResolvedValue("уютное место для свидания");
    render(<QueryInputPage />);

    const voiceButton = screen.getByRole("button", { name: "Голосовой ввод" });
    fireEvent.click(voiceButton);

    await waitFor(() => {
      const input = screen.getByRole("textbox") as HTMLTextAreaElement;
      expect(input.value).toBe("уютное место для свидания");
    });
  });

  it("при ошибке voice пользователь остаётся на экране", async () => {
    vi.mocked(transcribeVoice).mockRejectedValue(new Error("voice failed"));
    render(<QueryInputPage />);

    fireEvent.click(screen.getByRole("button", { name: "Голосовой ввод" }));

    await waitFor(() => {
      expect(screen.getByText("Поиск мест")).toBeTruthy();
      expect(screen.getByRole("textbox")).toBeTruthy();
      expect(
        screen.getByText(
          /Голосовой ввод может не поддерживаться в этом браузере\. Используйте текстовый ввод\./,
        ),
      ).toBeTruthy();
    });
  });

  it("запрос отправляется в систему", async () => {
    render(<QueryInputPage />);

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "  тихая кофейня  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Найти" }));

    await waitFor(() => {
      expect(submitQuery).toHaveBeenCalledWith("тихая кофейня");
      expect(submitQuery).toHaveBeenCalledTimes(1);
    });
  });

  it("при submit вызывается parseQuery и в консоль пишутся текст и объект", async () => {
    const parseSpy = vi.spyOn(queryUnderstanding, "parseQuery");
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    render(<QueryInputPage />);

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "  тихая кофейня в центре  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Найти" }));

    await waitFor(() => {
      expect(parseSpy).toHaveBeenCalledTimes(1);
      expect(parseSpy).toHaveBeenCalledWith("тихая кофейня в центре");
    });

    expect(logSpy).toHaveBeenCalledWith("Исходный текст:", "тихая кофейня в центре");
    expect(logSpy).toHaveBeenCalledWith("Распарсенный объект:", {
      originalQuery: "тихая кофейня в центре",
      normalizedQuery: "тихая кофейня в центре",
      parserSource: "fallback",
      intents: [],
      placeTypes: ["cafe", "restaurant", "coffee"],
      atmosphere: ["cozy"],
      districts: ["center"],
      noiseLevel: "quiet",
      timeOfDay: null,
      budget: null,
      companion: null,
      features: [],
    });
  });
});
