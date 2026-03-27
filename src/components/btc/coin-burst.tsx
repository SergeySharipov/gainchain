"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";

type Reward = {
  id: number;
  amount: number;
  multiplier: number;
};

let rewardCounter = 0;

export function useBTCReward() {
  const [reward, setReward] = useState<Reward | null>(null);

  const triggerReward = (amount: number, multiplier: number) => {
    rewardCounter++;
    setReward({ id: rewardCounter, amount, multiplier });
  };

  const clearReward = () => setReward(null);

  return { reward, triggerReward, clearReward };
}

export function CoinBurst({
  reward,
  onComplete,
}: {
  reward: Reward | null;
  onComplete: () => void;
}) {
  useEffect(() => {
    if (reward) {
      const timer = setTimeout(onComplete, 2000);
      return () => clearTimeout(timer);
    }
  }, [reward, onComplete]);

  return (
    <AnimatePresence>
      {reward && (
        <motion.div
          key={reward.id}
          className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* Coin particles */}
          {Array.from({ length: 12 }).map((_, i) => {
            const angle = (i / 12) * Math.PI * 2;
            const distance = 60 + Math.random() * 60;
            return (
              <motion.div
                key={i}
                className="absolute w-3 h-3 rounded-full bg-amber"
                initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                animate={{
                  x: Math.cos(angle) * distance,
                  y: Math.sin(angle) * distance,
                  scale: [0, 1.2, 0],
                  opacity: [1, 1, 0],
                }}
                transition={{
                  duration: 0.8,
                  delay: i * 0.03,
                  ease: "easeOut",
                }}
              />
            );
          })}

          {/* BTC amount */}
          <motion.div
            className="text-center"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [0, 1.3, 1], opacity: [0, 1, 1] }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="font-mono text-4xl font-bold text-amber drop-shadow-lg">
              +{reward.amount}
            </div>
            <div className="font-mono text-sm text-amber/70 mt-1">
              GAINCHAIN BTC
            </div>
            {reward.multiplier > 1 && (
              <div className="font-mono text-xs text-cyan mt-1">
                {reward.multiplier}x streak bonus
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
