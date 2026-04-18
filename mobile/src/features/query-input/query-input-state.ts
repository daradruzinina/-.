import { useCallback, useState } from "react";
import type { ParsedQuery } from "../query-understanding/types";
import { submitQuery } from "./services/query-submit";

export type QueryInputController = {
  query: string;
  setQuery: (value: string) => void;
  isSubmitting: boolean;
  error: string | null;
  result: ParsedQuery | null;
  submit: () => Promise<void>;
};

/**
 * Состояние экрана ввода: текст, загрузка, ошибка, последний результат parse.
 */
export function useQueryInput(): QueryInputController {
  const [query, setQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ParsedQuery | null>(null);

  const submit = useCallback(async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      const parsed = await submitQuery(query);
      setResult(parsed);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Не удалось обработать запрос";
      setError(message);
      setResult(null);
    } finally {
      setIsSubmitting(false);
    }
  }, [query]);

  return {
    query,
    setQuery,
    isSubmitting,
    error,
    result,
    submit,
  };
}
