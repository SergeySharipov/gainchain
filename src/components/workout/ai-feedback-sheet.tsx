"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Brain, RefreshCw } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api-client";
import ReactMarkdown from "react-markdown";

type FeedbackData = { message: string; createdAt: string };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function AiFeedbackSheet({ open, onOpenChange }: Props) {
  const [data, setData] = useState<FeedbackData | null>(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryIn, setRetryIn] = useState<number | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load last saved feedback
  const loadLast = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiFetch<FeedbackData | null>("/api/ai-feedback");
      setData(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load feedback");
    } finally {
      setLoading(false);
    }
  }, []);

  const startCountdown = useCallback((seconds: number) => {
    if (countdownRef.current) clearInterval(countdownRef.current);
    setRetryIn(seconds);
    countdownRef.current = setInterval(() => {
      setRetryIn((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(countdownRef.current!);
          countdownRef.current = null;
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  // Generate new feedback
  const generate = useCallback(async () => {
    if (retryIn !== null) return;
    setGenerating(true);
    setError(null);
    try {
      const result = await apiFetch<FeedbackData>("/api/ai-feedback", {
        method: "POST",
      });
      setData(result);
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) {
        const secs = (e.data?.retrySeconds as number) ?? 60;
        setError("quota_exceeded");
        startCountdown(secs);
      } else if (e instanceof ApiError && e.data?.error === "all_models_unavailable") {
        setError("all_models_unavailable");
      } else {
        setError(e instanceof Error ? e.message : "Something went wrong");
      }
    } finally {
      setGenerating(false);
    }
  }, [retryIn, startCountdown]);

  // Auto-retry when countdown reaches 0
  useEffect(() => {
    if (retryIn === null && error === "quota_exceeded") {
      setError(null);
      generate();
    }
  }, [retryIn, error, generate]);

  // Clear countdown when sheet closes
  useEffect(() => {
    if (!open && countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
      setRetryIn(null);
    }
  }, [open]);

  // Load last feedback when sheet opens
  useEffect(() => {
    if (open) {
      loadLast();
    }
  }, [open, loadLast]);

  const isBusy = loading || generating || retryIn !== null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="bg-navy-light border-glass-border rounded-t-2xl pb-safe max-h-[85vh] flex flex-col overflow-hidden"
      >
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Brain className="h-4 w-4 text-cyan" />
            AI Feedback
          </SheetTitle>
        </SheetHeader>

        <div className="overflow-y-auto flex-1 px-4">
          {/* Loading last saved */}
          {loading && !data && (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <div className="h-6 w-6 border-2 border-cyan/30 border-t-cyan rounded-full animate-spin" />
              <p className="text-xs text-muted-foreground">Loading...</p>
            </div>
          )}

          {/* Empty state — no feedback yet */}
          {!loading && !data && !error && (
            <div className="flex flex-col items-center justify-center py-12 gap-4 text-center">
              <Brain className="h-10 w-10 text-muted-foreground/40" />
              <div>
                <p className="text-sm font-medium">No feedback yet</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Analyse your workouts and body measurements
                </p>
              </div>
              <Button onClick={generate} disabled={isBusy} className="gap-2">
                <Brain className="h-4 w-4" />
                Generate Feedback
              </Button>
            </div>
          )}

          {/* Generating spinner */}
          {generating && (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <div className="h-8 w-8 border-2 border-cyan/30 border-t-cyan rounded-full animate-spin" />
              <p className="text-sm text-muted-foreground">
                Analysing workouts &amp; measurements...
              </p>
              <p className="text-xs text-muted-foreground/60">
                Trying available AI models
              </p>
            </div>
          )}

          {/* Error */}
          {error && !generating && (
            <div className="py-6 text-center space-y-3">
              {error === "quota_exceeded" ? (
                <>
                  <p className="text-sm text-muted-foreground">API rate limit reached.</p>
                  <p className="text-2xl font-mono font-bold text-cyan tabular-nums">
                    {retryIn !== null ? `${retryIn}s` : "..."}
                  </p>
                  <p className="text-xs text-muted-foreground">Auto-retrying when ready</p>
                </>
              ) : error === "all_models_unavailable" ? (
                <>
                  <p className="text-sm text-amber-400">All AI models are currently overloaded.</p>
                  <p className="text-xs text-muted-foreground">Google&apos;s servers are under high demand — try again in a minute.</p>
                  <Button variant="outline" size="sm" onClick={generate} className="gap-1.5">
                    <RefreshCw className="h-3.5 w-3.5" />
                    Try again
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-sm text-red-400">{error}</p>
                  <Button variant="outline" size="sm" onClick={generate} className="gap-1.5">
                    <RefreshCw className="h-3.5 w-3.5" />
                    Try again
                  </Button>
                </>
              )}
            </div>
          )}

          {/* Feedback content */}
          {data && !generating && (
            <div className="pb-4">
              <div className="text-[11px] text-muted-foreground mb-3">
                Generated {timeAgo(data.createdAt)}
              </div>
              <div className="text-sm leading-relaxed space-y-3 [&_strong]:text-cyan [&_strong]:font-semibold [&_ul]:mt-1 [&_ul]:space-y-1 [&_li]:ml-4 [&_li]:list-disc [&_p]:leading-relaxed">
                <ReactMarkdown>{data.message}</ReactMarkdown>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {(data || error) && !generating && (
          <div className="px-4 pb-4 pt-3 border-t border-white/[0.06]">
            <Button
              variant="ghost"
              size="sm"
              onClick={generate}
              disabled={isBusy}
              className="text-muted-foreground gap-1.5 w-full"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
