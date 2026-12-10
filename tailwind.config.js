/** Tailwind build cho các trang từng dùng Play CDN (index, login, profile, review-attempt).
 *  Quét cả HTML/JS để bắt các class được sinh trong template string.
 */
module.exports = {
  content: [
    "./index.html",
    "./404.html",
    "./components/**/*.html",
    "./pages/**/*.html",
    "./scripts/**/*.js",
    "./version/**/*.js"
  ],
  theme: {
    extend: {
      /* Dùng riêng ở pages/user/profile.html (trước đây khai báo qua tailwind.config inline) */
      colors: {
        lh: {
          bg: "#f6f8ff",
          primary: "#1a73e8",
          primaryLight: "#eff6ff",
          card: "#ffffff",
          text: "#111827",
          textSub: "#6b7280",
          border: "#e5e7eb"
        }
      },
      borderRadius: {
        lh: "18px"
      }
    }
  },
  plugins: []
};
