"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/** Last-resort screen when the root layout itself fails. Reports the error to Sentry. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="vi">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#FAF8FE", color: "#1E1B3A", margin: 0 }}>
        <main style={{ maxWidth: 480, margin: "15vh auto", padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 22, marginBottom: 8 }}>Stayly gặp lỗi</h1>
          <p style={{ color: "#5E587A", lineHeight: 1.5 }}>
            Lỗi đã được ghi lại để Stayly xử lý. Bạn thử tải lại trang; nếu vẫn lỗi, quay lại sau ít phút.
          </p>
          {error.digest ? <p style={{ color: "#8A83A8", fontSize: 12 }}>Mã lỗi: {error.digest}</p> : null}
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 16, padding: "10px 18px", borderRadius: 12, border: 0, background: "#2B244D", color: "white", cursor: "pointer" }}
          >
            Thử lại
          </button>
        </main>
      </body>
    </html>
  );
}
