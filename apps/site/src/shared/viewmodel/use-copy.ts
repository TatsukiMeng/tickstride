import { useState, useEffect } from "react";
export function useCopy(text?: string) {
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => setMessage(""), 2000);
    return () => clearTimeout(timeout);
  }, [message]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text ?? location.href);
      setMessage("已复制");
    } catch {
      setMessage("请手动复制");
    }
  }
  return { copy, message };
}
