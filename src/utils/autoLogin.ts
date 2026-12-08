import md5 from "md5";

import { loginApi } from "@/api/modules/login";
import { AUTO_LOGIN_ENABLED, AUTO_LOGIN_PASSWORD, AUTO_LOGIN_TOKEN, AUTO_LOGIN_USERNAME } from "@/config";
import { useUserStore } from "@/stores/modules/user";

// 正在进行的登录请求，避免多处同时触发重复登录
let loginPromise: Promise<string> | null = null;

/**
 * @description 判断 token 是否仍可用（仅解析 JWT 的 exp，提前 5 分钟视为过期）
 * 非 JWT 或解析失败时返回 true，交由后端判定，避免误清有效 token
 */
export const isTokenValid = (token: string): boolean => {
  if (!token) return false;
  const payload = token.split(".")[1];
  if (!payload) return true;
  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const matched = /"exp"\s*:\s*(\d+)/.exec(window.atob(base64));
    if (!matched) return true;
    return Number(matched[1]) * 1000 - Date.now() > 5 * 60 * 1000;
  } catch {
    return true;
  }
};

/**
 * @description 请求后端登录接口换取 token（配置了固定 token 且仍有效时优先使用固定 token）
 */
const requestToken = async (): Promise<string> => {
  if (AUTO_LOGIN_TOKEN && isTokenValid(AUTO_LOGIN_TOKEN)) return AUTO_LOGIN_TOKEN;

  const userStore = useUserStore();
  const { data } = await loginApi({ username: AUTO_LOGIN_USERNAME, password: md5(AUTO_LOGIN_PASSWORD) });
  userStore.setToken(data.access_token);
  return data.access_token;
};

/**
 * @description 免登录模式下确保拿到可用 token
 * @param force 为 true 时忽略本地已有 token，强制重新登录（用于 token 被后端判定失效后自愈）
 */
export const ensureAutoLoginToken = async (force = false): Promise<string> => {
  const userStore = useUserStore();
  if (!force && userStore.token && isTokenValid(userStore.token)) return userStore.token;

  if (!loginPromise) {
    loginPromise = requestToken().finally(() => {
      loginPromise = null;
    });
  }
  return loginPromise;
};

/**
 * @description 路由守卫等处使用的安全版本：免登录失败（如后端未启动）时返回空字符串，不抛出异常
 */
export const tryAutoLogin = async (force = false): Promise<string> => {
  if (!AUTO_LOGIN_ENABLED) return "";
  try {
    return await ensureAutoLoginToken(force);
  } catch {
    return "";
  }
};
