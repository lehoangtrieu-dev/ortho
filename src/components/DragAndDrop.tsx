import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { GripVertical } from "lucide-react";

interface Props {
  sentence: string;
  answer: string;
  options: string[];
  status: "unanswered" | "correct" | "incorrect";
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  onSubmit: () => void;
}

interface DragState {
  word: string;
  dx: number;
  dy: number;
}

interface PointerSession {
  pointerId: number;
  word: string;
  startX: number;
  startY: number;
  initialRect: DOMRect;
  didDrag: boolean;
  chipEl: HTMLButtonElement;
}

const DRAG_THRESHOLD_PX = 5;
const DROP_HIT_PADDING_PX = 24;

export const DragAndDrop = ({
  sentence,
  answer,
  options,
  status,
  input,
  setInput,
  onSubmit,
}: Props) => {
  const [beforeText, afterText] = sentence.split(/\[.*?\]/);
  const dropZoneRef = useRef<HTMLSpanElement>(null);
  const pointerSessionRef = useRef<PointerSession | null>(null);
  const suppressClickRef = useRef(false);
  const announceTimeoutRef = useRef<number | null>(null);

  const [dragState, setDragState] = useState<DragState | null>(null);
  const [isOverDropZone, setIsOverDropZone] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const announce = useCallback((message: string) => {
    if (announceTimeoutRef.current !== null) {
      window.clearTimeout(announceTimeoutRef.current);
    }
    setAnnouncement("");
    announceTimeoutRef.current = window.setTimeout(() => {
      setAnnouncement(message);
    }, 30);
  }, []);

  const endDragVisuals = useCallback(() => {
    document.documentElement.classList.remove("is-dragging-word");
    setDragState(null);
    setIsOverDropZone(false);
  }, []);

  const checkDropZoneOverlap = useCallback(
    (
      clientX: number,
      clientY: number,
      initialRect: DOMRect,
      dx: number,
      dy: number,
    ) => {
      const dropRect = dropZoneRef.current?.getBoundingClientRect();
      if (!dropRect) return false;

      const expandedLeft = dropRect.left - DROP_HIT_PADDING_PX;
      const expandedRight = dropRect.right + DROP_HIT_PADDING_PX;
      const expandedTop = dropRect.top - DROP_HIT_PADDING_PX;
      const expandedBottom = dropRect.bottom + DROP_HIT_PADDING_PX;

      const pointerInside =
        clientX >= expandedLeft &&
        clientX <= expandedRight &&
        clientY >= expandedTop &&
        clientY <= expandedBottom;

      if (pointerInside) return true;

      const chipLeft = initialRect.left + dx;
      const chipRight = initialRect.right + dx;
      const chipTop = initialRect.top + dy;
      const chipBottom = initialRect.bottom + dy;

      return !(
        chipRight < expandedLeft ||
        chipLeft > expandedRight ||
        chipBottom < expandedTop ||
        chipTop > expandedBottom
      );
    },
    [],
  );

  // Clean up global dragging cursor and timers on unmount
  useEffect(() => {
    return () => {
      document.documentElement.classList.remove("is-dragging-word");
      if (announceTimeoutRef.current !== null) {
        window.clearTimeout(announceTimeoutRef.current);
      }
    };
  }, []);

  // Keyboard shortcuts: Escape cancels active drag, Enter submits placed word, Backspace clears
  useEffect(() => {
    if (status !== "unanswered") return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const session = pointerSessionRef.current;

      if (e.key === "Escape" && session?.didDrag) {
        e.preventDefault();
        try {
          if (session.chipEl.hasPointerCapture(session.pointerId)) {
            session.chipEl.releasePointerCapture(session.pointerId);
          }
        } catch {
          // ignore if capture was already released
        }
        pointerSessionRef.current = null;
        endDragVisuals();
        announce(`Cancelled dragging "${session.word}".`);
        return;
      }

      if (session?.didDrag) return;

      const activeTag = document.activeElement?.tagName;
      const isInteractiveFocused =
        activeTag === "BUTTON" ||
        activeTag === "INPUT" ||
        activeTag === "TEXTAREA" ||
        activeTag === "SELECT" ||
        activeTag === "A";

      if (e.key === "Enter" && input.trim().length > 0 && !isInteractiveFocused) {
        e.preventDefault();
        onSubmit();
        return;
      }

      if (
        (e.key === "Backspace" || e.key === "Delete") &&
        input.trim().length > 0 &&
        activeTag !== "INPUT" &&
        activeTag !== "TEXTAREA"
      ) {
        e.preventDefault();
        const removed = input;
        setInput("");
        announce(`Removed "${removed}" from the blank.`);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [status, input, setInput, onSubmit, endDragVisuals, announce]);

  const handleChipPointerDown = (
    e: ReactPointerEvent<HTMLButtonElement>,
    word: string,
  ) => {
    if (status !== "unanswered") return;
    if (e.button !== 0) return;
    if (pointerSessionRef.current !== null) return;

    const chipEl = e.currentTarget;
    pointerSessionRef.current = {
      pointerId: e.pointerId,
      word,
      startX: e.clientX,
      startY: e.clientY,
      initialRect: chipEl.getBoundingClientRect(),
      didDrag: false,
      chipEl,
    };

    chipEl.setPointerCapture(e.pointerId);
  };

  const handleChipPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const session = pointerSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    const dx = e.clientX - session.startX;
    const dy = e.clientY - session.startY;

    if (!session.didDrag) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      session.didDrag = true;
      document.documentElement.classList.add("is-dragging-word");
    }

    setDragState({ word: session.word, dx, dy });
    setIsOverDropZone(
      checkDropZoneOverlap(e.clientX, e.clientY, session.initialRect, dx, dy),
    );
  };

  const handleChipPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const session = pointerSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    pointerSessionRef.current = null;
    try {
      if (session.chipEl.hasPointerCapture(session.pointerId)) {
        session.chipEl.releasePointerCapture(session.pointerId);
      }
    } catch {
      // ignore if capture was already released
    }

    if (session.didDrag) {
      suppressClickRef.current = true;
      window.requestAnimationFrame(() => {
        suppressClickRef.current = false;
      });

      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;
      const droppedOnBlank = checkDropZoneOverlap(
        e.clientX,
        e.clientY,
        session.initialRect,
        dx,
        dy,
      );

      endDragVisuals();

      if (droppedOnBlank) {
        setInput(session.word);
        announce(`Placed "${session.word}" in the blank.`);
      } else {
        announce(`Returned "${session.word}" to the word bank.`);
      }
    } else {
      endDragVisuals();
    }
  };

  const handleChipPointerCancel = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const session = pointerSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    pointerSessionRef.current = null;
    endDragVisuals();
  };

  const handleChipClick = (word: string) => {
    if (suppressClickRef.current || status !== "unanswered") return;
    setInput(word);
    announce(`Placed "${word}" in the blank.`);
  };

  const handleClearBlank = () => {
    if (status !== "unanswered" || !input) return;
    const removed = input;
    setInput("");
    announce(`Removed "${removed}" from the blank.`);
  };

  const isDraggingAny = dragState !== null;

  return (
    <div className="w-full text-center">
      {/* Screen reader live region for drag & selection announcements */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Sentence with inline drop zone */}
      <div className="w-full text-center leading-normal">
        <span className="wrap-break-word hyphens-auto">{beforeText}</span>

        {status === "unanswered" && (
          <span
            ref={dropZoneRef}
            className="inline-block align-baseline mx-2 my-1"
          >
            {input ? (
              <button
                type="button"
                onClick={handleClearBlank}
                aria-label={`Remove ${input} from the blank`}
                className={`inline-flex items-center justify-center leading-tight px-3 py-0.5 rounded-md border-2 font-semibold transition-all duration-200 ease-out motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-950 ${
                  isOverDropZone
                    ? "border-blue-950 bg-blue-950/10 text-blue-950 scale-[1.04] ring-2 ring-blue-950/20"
                    : "border-blue-950 bg-blue-950/5 text-blue-950 hover:bg-rose-50 hover:border-rose-400 hover:text-rose-700 hover:line-through active:scale-[0.97]"
                }`}
              >
                {input}
              </button>
            ) : (
              <span
                className={`inline-flex items-center justify-center min-w-[7ch] leading-tight px-3 py-0.5 rounded-md border-2 border-dashed transition-all duration-150 motion-reduce:transition-none ${
                  isOverDropZone
                    ? "border-blue-950 bg-blue-950/10 text-blue-950/70 scale-[1.04]"
                    : isDraggingAny
                      ? "border-blue-950/55 bg-blue-950/4 text-blue-950/40"
                      : "border-blue-950/30 bg-blue-950/2 text-blue-950/25"
                }`}
              >
                <span className="sr-only">blank</span>
                <span aria-hidden="true" className="select-none">
                  {isOverDropZone ? "drop" : "···"}
                </span>
              </span>
            )}
          </span>
        )}

        {status === "correct" && (
          <span className="inline-block leading-tight mx-2 text-emerald-800 border-b-2 border-emerald-500">
            {input}
          </span>
        )}

        {status === "incorrect" && (
          <span className="inline-block leading-tight mx-2 text-rose-500/70">
            {input && <span className="line-through">{input}</span>}
            <span className="text-rose-500 mx-1"> → </span>
            <span className="text-blue-950 font-bold border-b-2 border-rose-500">
              {answer}
            </span>
          </span>
        )}

        <span className="wrap-break-word hyphens-auto">{afterText}</span>
      </div>

      {/* Draggable / Clickable Word Bank */}
      {status === "unanswered" && options.length > 0 && (
        <div className="mt-10 mb-8 flex flex-col items-center">
          <div
            role="group"
            aria-label="Word choices"
            className="flex flex-wrap justify-center gap-2.5 sm:gap-3 max-w-2xl"
          >
            {options.map((word) => {
              const isPlaced = input === word;
              const isDraggingThis = dragState?.word === word;

              if (isPlaced) {
                return (
                  <span
                    key={word}
                    aria-hidden="true"
                    className="inline-flex items-center gap-1.5 min-h-11 px-4 py-2 rounded-md border border-dashed border-blue-950/15 bg-blue-950/2 text-base sm:text-lg font-medium select-none"
                  >
                    <GripVertical size={14} className="opacity-0" />
                    <span className="invisible">{word}</span>
                  </span>
                );
              }

              return (
                <button
                  key={word}
                  type="button"
                  onPointerDown={(e) => handleChipPointerDown(e, word)}
                  onPointerMove={handleChipPointerMove}
                  onPointerUp={handleChipPointerUp}
                  onPointerCancel={handleChipPointerCancel}
                  onLostPointerCapture={handleChipPointerCancel}
                  onClick={() => handleChipClick(word)}
                  aria-label={`Place ${word} in the blank`}
                  style={
                    isDraggingThis
                      ? {
                          transform: `translate3d(${dragState.dx}px, ${dragState.dy}px, 0) scale(1.05)`,
                        }
                      : undefined
                  }
                  className={`drag-chip inline-flex items-center gap-1.5 min-h-11 px-4 py-2 rounded-md border text-base sm:text-lg font-medium text-blue-950 bg-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-950 ${
                    isDraggingThis
                      ? "relative z-50 border-blue-950 shadow-lg cursor-grabbing transition-none"
                      : "border-blue-950/20 shadow-xs cursor-grab hover:border-blue-950/50 hover:shadow-sm hover:-translate-y-0.5 active:scale-[0.97] transition-[translate,scale,transform,box-shadow,border-color,background-color] duration-200 ease-out motion-reduce:transition-none"
                  }`}
                >
                  <GripVertical
                    size={14}
                    aria-hidden="true"
                    className="text-blue-950/30 shrink-0"
                  />
                  <span>{word}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
