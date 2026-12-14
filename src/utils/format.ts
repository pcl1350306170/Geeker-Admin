/**
 * @description 通用格式化工具
 */

/**
 * 格式化后端 LocalDateTime 字符串（"2026-09-17T12:00:00"）为 "2026-09-17 12:00"
 */
export const formatTime = (time?: string | null): string => {
  if (!time) return "-";
  return time.replace("T", " ").slice(0, 16);
};

/**
 * 格式化辈分：代数 + 字辈（如「第3代 · 玄字辈」），兼容 G3 / 第三代 等旧写法
 */
export const formatGeneration = (generation?: string | null, generationName?: string | null): string => {
  const digits = generation ? generation.replace(/[^\d]/g, "") : "";
  const gen = digits ? `第${digits}代` : "";
  const parts = [gen, generationName?.trim()].filter(Boolean);
  if (parts.length) return parts.join(" · ");
  // 既无代数也无字辈时回退原值，兼容历史自由文本
  return generation?.trim() || "-";
};

/**
 * 格式化后端 LocalDateTime 字符串为日期（"2026-09-17"）
 */
export const formatDate = (time?: string | null): string => {
  if (!time) return "-";
  return time.slice(0, 10);
};
