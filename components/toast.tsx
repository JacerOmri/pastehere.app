"use client";

import { motion, AnimatePresence } from "framer-motion";

interface ToastProps {
  message: string;
  icon?: string;
  visible: boolean;
}

export function Toast({ message, icon, visible }: ToastProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed bottom-6 left-1/2 z-50 flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-bg shadow-lg"
          style={{ translateX: "-50%" }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        >
          {icon && <span className="text-sm">{icon}</span>}
          <span className="text-sm font-medium">{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
