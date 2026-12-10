/** Giống tailwind.config.js nhưng tắt preflight:
 *  pages/user/review-attempt.html trước đây chạy Play CDN với
 *  `corePlugins: { preflight: false }` nên phải giữ nguyên hành vi đó.
 */
const base = require("./tailwind.config.js");

module.exports = {
  ...base,
  corePlugins: { preflight: false }
};
