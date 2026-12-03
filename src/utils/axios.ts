import { HOST_API } from '@/config-global';
import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { signRequest } from './device-key';
// config
// import { HOST_API } from 'src/config-global';

// ----------------------------------------------------------------------

const axiosInstance = axios.create({ baseURL: HOST_API });

// ----------------------------------------------------------------------

export const endpoints = {
  auth: {
    me: '/auth/me',
    login: '/admin_login',
    logout: '/auth/logout',
    refreshToken: '/token/refresh',
    confirm2FA: '/2fa/verify',
    resend2FACode: '/resend-2fa-code',
  },
};

// ----------------------------------------------------------------------
// Reactive access-token refresh. The AuthProvider registers a handler that
// swaps the expired access token for a fresh one (using the refresh-token
// cookie). When any request comes back 401, we call it once and replay the
// request with the new token, so an expired token keeps the user signed in
// instead of bouncing them to the login page. Only a *failed* refresh clears
// the session (the handler itself does that), which lets AuthGuard redirect.

type RefreshHandler = () => Promise<string | null>;

let refreshHandler: RefreshHandler | null = null;

export const registerAuthRefreshHandler = (handler: RefreshHandler | null) => {
  refreshHandler = handler;
};

// Requests to these endpoints must never trigger a refresh-and-retry loop.
const AUTH_URLS = [endpoints.auth.refreshToken, endpoints.auth.login, endpoints.auth.logout];

type RetriableConfig = AxiosRequestConfig & { _retry?: boolean };

// ----------------------------------------------------------------------
// Device binding: sign every API request with this browser's device key (see
// utils/device-key.ts), so the API recognises the device on login, registration and
// payment, binds every access/refresh token to this device (a copied token is useless
// elsewhere), and only lets trusted devices pay or approve other devices. The body is
// serialized here, before signing, so the bytes sent are exactly the bytes signed.

/**
 * Adds the device signature to every request of an axios instance. Exported so the
 * dedicated refresh client signs too: access and refresh tokens are bound to this device's
 * key, and the API refuses them on any request this device did not sign.
 */
export const attachDeviceSignature = (instance: AxiosInstance) =>
  instance.interceptors.request.use(async (config) => {
    if (typeof window === 'undefined') return config;

    const { data } = config;
    // Raw binary bodies cannot be hashed here before axios sends them: left unsigned.
    if ((typeof Blob !== 'undefined' && data instanceof Blob) || data instanceof ArrayBuffer) return config;

    let body = '';
    if (typeof FormData !== 'undefined' && data instanceof FormData) {
      // multipart/form-data: PHP never exposes the raw body (Request::getContent() is ''),
      // so uploads are signed over an empty body. The token is still bound to the device.
      body = '';
    } else if (data instanceof URLSearchParams) {
      body = data.toString();
      config.data = body;
      config.headers.set('Content-Type', 'application/x-www-form-urlencoded', false);
    } else if (typeof data === 'string') {
      body = data;
    } else if (data !== undefined && data !== null) {
      body = JSON.stringify(data);
      config.data = body;
      config.headers.set('Content-Type', 'application/json', false);
    }

    try {
      const path = new URL(instance.getUri(config), window.location.origin).pathname;
      const headers = await signRequest(config.method ?? 'get', path, body);
      if (headers) {
        Object.entries(headers).forEach(([name, value]) => config.headers.set(name, value));
      }
    } catch {
      // Unsigned request: the API decides (with device binding enforced, it refuses it).
    }

    return config;
  });

attachDeviceSignature(axiosInstance);

axiosInstance.interceptors.response.use(
  (res) => res,
  async (error) => {
    const response = error?.response;
    const original = error?.config as RetriableConfig | undefined;
    const isAuthUrl = !!original?.url && AUTH_URLS.some((url) => original.url!.includes(url));

    if (response?.status === 401 && refreshHandler && original && !original._retry && !isAuthUrl) {
      original._retry = true;
      try {
        const newToken = await refreshHandler();
        if (newToken) {
          original.headers = { ...original.headers, Authorization: `Bearer ${newToken}` };
          return axiosInstance(original);
        }
      } catch {
        // fall through to the normal rejection below
      }
    }

    return Promise.reject((response && response.data) || 'Something went wrong');
  }
);

export default axiosInstance;

// ----------------------------------------------------------------------

export const fetcher = async (args: string | [string, AxiosRequestConfig]) => {
  const [url, config] = Array.isArray(args) ? args : [args];

  const res = await axiosInstance.get(url, { ...config });

  return res.data;
};
