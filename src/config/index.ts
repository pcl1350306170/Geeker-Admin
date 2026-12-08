// ? 全局默认配置项

// 首页地址（默认）
export const HOME_URL: string = "/home/index";

// 登录页地址（默认）
export const LOGIN_URL: string = "/login";

// 默认主题颜色
export const DEFAULT_PRIMARY: string = "#009688";

// 路由白名单地址（本地存在的路由 staticRouter.ts 中）
export const ROUTER_WHITE_LIST: string[] = ["/500", "/public/assets"];

// 高德地图 key
export const AMAP_MAP_KEY: string = "";

// 百度地图 key
export const BAIDU_MAP_KEY: string = "";

// ===== 免登录（自动登录） =====
// 开启后跳过登录页，用内置账号静默登录后直接进入主页（开关见 .env 的 VITE_AUTO_LOGIN）
// 注意：import.meta.env 注入的是字符串，需要转成布尔判断
export const AUTO_LOGIN_ENABLED: boolean = String(import.meta.env.VITE_AUTO_LOGIN) === "true";

// 免登录使用的账号（密码为明文，登录时自动 md5）
export const AUTO_LOGIN_USERNAME: string = import.meta.env.VITE_AUTO_LOGIN_USERNAME || "admin";
export const AUTO_LOGIN_PASSWORD: string = import.meta.env.VITE_AUTO_LOGIN_PASSWORD || "123456";

// 可选固定 token：留空则按需向后端换取新的 JWT（后端 token 默认 24 小时过期）
export const AUTO_LOGIN_TOKEN: string = import.meta.env.VITE_AUTO_LOGIN_TOKEN || "";
