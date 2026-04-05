"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, Brain } from "lucide-react";
import { useState, useEffect, useCallback } from "react";
import { apiFetch } from "@/lib/api-client";
import { TIMINGS } from "@/constants";

export function CoachCard({
  exerciseName,
  muscleGroup,
  setCount,
  repHistory,
  visible,
  onDismiss,
}: {
  exerciseName: string;
  muscleGroup: string;
  setCount: number;
  repHistory: string;
  visible: boolean;
  onDismiss: () => void;
}) {
  const [message, setMessage] = useState("");
  const [displayedText, setDisplayedText] = useState("");

  const fetchTip = useCallback(async () => {
    try {
      const res = await apiFetch<{ message: string }>("/api/ai-coach", {
        method: "POST",
        body: JSON.stringify({ exerciseName, muscleGroup, setCount, repHistory }),
      });
      setMessage(res.message);
    } catch {
      setMessage(
        "Keep pushing — every set builds your neural drive. Focus on controlled reps."
      );
    }
  }, [exerciseName, muscleGroup, setCount, repHistory]);

  useEffect(() => {
    if (visible) {
      setDisplayedText("");
      setMessage("");
      fetchTip();
    }
  }, [visible, fetchTip]);

  // Typewriter effect
  useEffect(() => {
    if (!message) return;
    let i = 0;
    const interval = setInterval(() => {
      setDisplayedText(message.slice(0, i + 1));
      i++;
      if (i >= message.length) clearInterval(interval);
    }, TIMINGS.COACH_TYPEWRITER_MS);
    return () => clearInterval(interval);
  }, [message]);

  // Auto-dismiss after 10 seconds
  useEffect(() => {
    if (visible && message) {
      const timer = setTimeout(onDismiss, TIMINGS.COACH_AUTO_DISMISS_MS);
      return () => clearTimeout(timer);
    }
  }, [visible, message, onDismiss]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="mx-4 mb-3"
        >
          <div className="glass rounded-xl p-4 border-l-4 border-violet relative overflow-hidden">
            {/* Scanning line */}
            <div className="absolute top-0 left-0 right-0 h-0.5 overflow-hidden">
              <div className="scan-line h-full w-1/3 bg-gradient-to-r from-transparent via-violet to-transparent" />
            </div>

            <div className="flex items-start gap-3">
              <Brain className="h-5 w-5 text-violet shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="text-[10px] font-bold text-violet uppercase tracking-wider mb-1">
                  HUBERMAN AI COACH
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  {displayedText || "Analyzing..."}
                </p>
              </div>
              <button
                onClick={onDismiss}
                className="text-muted-foreground hover:text-foreground shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
