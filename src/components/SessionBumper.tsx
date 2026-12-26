import { useState, useEffect } from "react";
import {
  motion,
  cubicBezier,
  AnimatePresence,
  useReducedMotion,
} from "framer-motion";
import type { CEFRLevel } from "../types";

interface Props {
  topicTitle: string;
  levels: CEFRLevel[];
  onDone?: () => void;
}

export const SessionBumper = ({ topicTitle, levels, onDone }: Props) => {
  const [isVisible, setIsVisible] = useState(true);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const timer = setTimeout(
      () => setIsVisible(false),
      prefersReducedMotion ? 450 : 850,
    );
    return () => clearTimeout(timer);
  }, [prefersReducedMotion]);

  return (
    <AnimatePresence onExitComplete={onDone}>
      {isVisible && (
        <motion.div
          key="bumper"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={
            prefersReducedMotion
              ? { opacity: 0, transition: { duration: 0.2 } }
              : {
                  clipPath: "inset(0 0 100% 0)",
                  transition: { duration: 0.5, ease: cubicBezier(1, 0, 0, 1) },
                }
          }
          transition={{ duration: 0.08 }}
          onClick={() => setIsVisible(false)}
          className="fixed inset-0 z-50 flex flex-col justify-between p-8 md:p-14 bg-blue-950 text-zinc-50 select-none cursor-pointer"
        >
          <div className="flex justify-between items-baseline text-xs tracking-wider text-blue-300/60">
            <span>ortho.</span>
            <span>[{levels.join(", ")}]</span>
          </div>

          <div className="my-auto">
            <p className="font-sans font-black text-5xl sm:text-8xl md:text-9xl tracking-tight uppercase leading-[0.88] text-white">
              {topicTitle}
            </p>
          </div>

          <div className="flex justify-between items-baseline text-[10px] tracking-widest text-blue-300/60 uppercase">
            <span>PRESS ANYWHERE TO SKIP</span>
            <span>READY</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
