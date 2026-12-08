import axios, { AxiosError, AxiosInstance, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { ElMessage } from "element-plus";

import { ResultData } from "@/api/interface";
import { showFullScreenLoading, tryHideFullScreenLoading } from "@/components/Loading/fullScreen";
import { AUTO_LOGIN_ENABLED, LOGIN_URL } from "@/config";
import { ResultEnum } from "@/enums/httpEnum";
import router from "@/routers";
import { useUserStore } from "@/stores/modules/user";

import { AxiosCanceler } from "./helper/axiosCancel";
import { checkStatus } from "./helper/checkStatus";

export interface CustomAxiosRequestConfig extends InternalAxiosRequestConfig {
  loading?: boolean;
  cancel?: boolean;
}

const config = {
  // 默认地址请求地址，可在 .env.** 文件中修改
  baseURL: import.meta.env.VITE_API_URL as string,
  // 设置超时时间
  timeout: ResultEnum.TIMEOUT as number,
  // 跨域时候允许携带凭证
  withCredentials: true
};

const axiosCanceler = new AxiosCanceler();

// 免登录模式自动续期的防抖标记（避免 token 持续失效时无限刷新）
const RENEW_FLAG_KEY = "geeker-auto-login-renew";
let renewingToken = false;

/**
 * @description 登录失效统一处理
 * 免登录模式：清空 token 后自动静默重新登录并刷新页面；普通模式：跳转登录页
 */
const handleAuthExpired = (bizMsg?: string) => {
  const userStore = useUserStore();
  userStore.setToken("");

  if (!AUTO_LOGIN_ENABLED) {
    router.replace(LOGIN_URL);
    ElMessage.error(bizMsg || "登录失效！请您重新登录");
    return;
  }

  // 多个接口同时失效、或续期后仍然失效时，只执行一次并自动回落登录页
  const lastRenew = Number(sessionStorage.getItem(RENEW_FLAG_KEY) || 0);
  if (renewingToken || Date.now() - lastRenew < 60 * 1000) {
    router.replace(LOGIN_URL);
    ElMessage.error(bizMsg || "登录失效！请您重新登录");
    return;
  }

  renewingToken = true;
  sessionStorage.setItem(RENEW_FLAG_KEY, String(Date.now()));
  ElMessage.warning("登录已过期，正在自动重新登录…");
  // 动态导入避免与 autoLogin 模块产生循环依赖
  import("@/utils/autoLogin")
    .then(({ ensureAutoLoginToken }) => ensureAutoLoginToken(true))
    .then(() => window.location.reload())
    .catch(() => router.replace(LOGIN_URL))
    .finally(() => {
      renewingToken = false;
    });
};

class RequestHttp {
  service: AxiosInstance;
  public constructor(config: AxiosRequestConfig) {
    // instantiation
    this.service = axios.create(config);

    /**
     * @description 请求拦截器
     * 客户端发送请求 -> [请求拦截器] -> 服务器
     * token校验(JWT) : 接受服务器返回的 token,存储到 vuex/pinia/本地储存当中
     */
    this.service.interceptors.request.use(
      (config: CustomAxiosRequestConfig) => {
        const userStore = useUserStore();
        // 重复请求不需要取消，在 api 服务中通过指定的第三个参数: { cancel: false } 来控制
        config.cancel ??= true;
        if (config.cancel) axiosCanceler.addPending(config);
        // 当前请求不需要显示 loading，在 api 服务中通过指定的第三个参数: { loading: false } 来控制
        config.loading ??= true;
        if (config.loading) showFullScreenLoading();
        if (config.headers && typeof config.headers.set === "function") {
          config.headers.set("x-access-token", userStore.token);
        }
        return config;
      },
      (error: AxiosError) => {
        return Promise.reject(error);
      }
    );

    /**
     * @description 响应拦截器
     *  服务器换返回信息 -> [拦截统一处理] -> 客户端JS获取到信息
     */
    this.service.interceptors.response.use(
      (response: AxiosResponse & { config: CustomAxiosRequestConfig }) => {
        const { data, config } = response;

        axiosCanceler.removePending(config);
        if (config.loading) tryHideFullScreenLoading();
        // 登录失效
        if (data.code == ResultEnum.OVERDUE) {
          handleAuthExpired(data.msg);
          return Promise.reject(data);
        }
        // 全局错误信息拦截（防止下载文件的时候返回数据流，没有 code 直接报错）
        if (data.code && data.code !== ResultEnum.SUCCESS) {
          ElMessage.error(data.msg);
          return Promise.reject(data);
        }
        // 成功请求（在页面上除非特殊情况，否则不用处理失败逻辑）
        return data;
      },
      async (error: AxiosError) => {
        const { response } = error;
        tryHideFullScreenLoading();
        // 请求超时 && 网络错误单独判断，没有 response
        if (error.message.indexOf("timeout") !== -1) ElMessage.error("请求超时！请您稍后重试");
        if (error.message.indexOf("Network Error") !== -1) ElMessage.error("网络错误！请您稍后重试");
        // 优先展示后端返回的具体业务提示(body.msg)，否则回退到按状态码的通用文案
        if (response) {
          const bizMsg = (response.data as ResultData)?.msg;
          if (response.status === ResultEnum.OVERDUE) {
            // 登录失效 / 无 token：免登录模式自动续期，普通模式跳转登录页
            handleAuthExpired(bizMsg);
          } else if (bizMsg) {
            ElMessage.error(bizMsg);
          } else {
            checkStatus(response.status);
          }
        }
        // 服务器结果都没有返回(可能服务器错误可能客户端断网)，断网处理:可以跳转到断网页面
        if (!window.navigator.onLine) router.replace("/500");
        return Promise.reject(error);
      }
    );
  }

  /**
   * @description 常用请求方法封装
   */
  get<T>(url: string, params?: object, _object = {}): Promise<ResultData<T>> {
    return this.service.get(url, { params, ..._object });
  }
  post<T>(url: string, params?: object | string, _object = {}): Promise<ResultData<T>> {
    return this.service.post(url, params, _object);
  }
  put<T>(url: string, params?: object, _object = {}): Promise<ResultData<T>> {
    return this.service.put(url, params, _object);
  }
  delete<T>(url: string, params?: any, _object = {}): Promise<ResultData<T>> {
    return this.service.delete(url, { params, ..._object });
  }
  download(url: string, params?: object, _object = {}): Promise<BlobPart> {
    return this.service.post(url, params, { ..._object, responseType: "blob" });
  }
}

export default new RequestHttp(config);
