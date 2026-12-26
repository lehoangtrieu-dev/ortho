interface Props {
  status: "unanswered" | "correct" | "incorrect";
  ready?: boolean;
  onClick: React.MouseEventHandler<HTMLButtonElement>;
}

const buttonConfig = {
  unanswered: {
    text: "Enter ↵",
    styles:
      "w-fit px-8 bg-transparent border border-dashed border-blue-950/20 text-blue-950/40 hover:border-blue-950/40 hover:text-blue-950/60",
    readyStyles:
      "w-fit px-8 bg-blue-950/5 border border-blue-950 text-blue-950 hover:bg-blue-950/10",
  },
  correct: {
    text: "Continue",
    styles:
      "w-full sm:max-w-5xl mt-16 bg-emerald-50/50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100",
  },
  incorrect: {
    text: "Continue",
    styles:
      "w-full sm:max-w-5xl mt-16 bg-rose-50/50 border border-rose-200 text-rose-700 hover:bg-rose-100",
  },
};

export const Button = ({ status, ready = false, onClick }: Props) => {
  const currentConfig = buttonConfig[status];
  const styles =
    status === "unanswered" && ready
      ? buttonConfig.unanswered.readyStyles
      : currentConfig.styles;

  return (
    <button
      type="button"
      className={`py-3 rounded-md text-sm whitespace-nowrap tracking-widest uppercase transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-950 ${styles}`}
      onClick={onClick}
    >
      {currentConfig.text}
    </button>
  );
};
