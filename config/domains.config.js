/**
 * domains.config.js — 域名锁配置
 * 游戏仅允许在 localhost 与 pipygames.com 下运行；
 * 其他域名加载完成后等待 redirectDelayMs 自动跳转至 redirectUrl。
 * （SDK.protect.guardDomain 会读取本文件；SDK 缺失时 src/sdk/pipy.js 内的
 *   本地 DomainLock fallback 也会读取同一份配置，双保险。）
 */
export const DOMAINS = {
  enabled: true,
  allowedHosts: [
    "localhost",
    "127.0.0.1",
    "pipygames.com",
    "www.pipygames.com",
  ],
  allowFileProtocol: true,          // 本地双击 file:// 调试放行；上线前可改 false
  redirectUrl: "https://pipygames.com",
  redirectDelayMs: 3000,            // 非授权域名：等待 3 秒后跳转
  countdownVisible: true,           // 显示 3 秒倒计时遮罩
};
export default DOMAINS;
