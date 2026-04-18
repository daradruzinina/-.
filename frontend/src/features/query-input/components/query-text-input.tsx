import React from "react";

type QueryTextInputProps = {
  value: string;
  onChange: (value: string) => void;
};

export function QueryTextInput({ value, onChange }: QueryTextInputProps) {
  return (
    <textarea
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={"Например:\n- уютное место для свидания\n- тихая кофейня для работы\n- место с видом и не шумное"}
      rows={6}
      style={{
        width: "100%",
        minWidth: "100%",
        maxWidth: "100%",
        borderRadius: "10px",
        border: "1px solid #d0d5dd",
        padding: "12px 14px",
        fontSize: "16px",
        lineHeight: "1.4",
        boxSizing: "border-box",
        fontFamily: "inherit",
      }}
    />
  );
}
