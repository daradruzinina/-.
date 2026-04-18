type SubmitQueryButtonProps = {
  disabled: boolean;
  onClick: () => void;
};

export function SubmitQueryButton({
  disabled,
  onClick,
}: SubmitQueryButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      style={{
        height: "44px",
        padding: "0 18px",
        borderRadius: "10px",
        border: "1px solid #084fc7",
        backgroundColor: disabled ? "#cbd5e1" : "#0f62fe",
        color: "#ffffff",
        fontSize: "15px",
        fontWeight: 600,
        cursor: disabled ? "not-allowed" : "pointer",
      }}
    >
      Найти
    </button>
  );
}
